/**
 * POST /api/lead : the one way a lead reaches the database from the public site.
 *
 * JSON body: the enquiry fields (same names as the enquiries table) + `token` (Cloudflare Turnstile,
 * optional) + `hp` (honeypot, must be empty).
 *
 *   wrong content type / over 8 KB   415 / 413
 *   Origin of another site           403 (a browser on another site cannot post here)
 *   same IP over 12 in 10 minutes    429 (per Worker instance, best effort: the database flood guard
 *                                    is the real limit; this only takes the edge off a single-IP flood)
 *   hp filled                        204, dropped
 *   Turnstile configured:
 *     token rejected by Cloudflare   204, dropped (one log line)
 *     no token / service error       saved with suspect = true
 *   saved through public.submit_enquiry(payload, LEAD_GATE_SECRET); with no gate secret configured
 *   (local dev, preview before setup) it falls back to a plain visitor insert, as before.
 *
 * Answers are bare: 204 saved or dropped (a bot cannot tell), 400 {"message": "<constraint>"} for a
 * field rule, 429 flood guard, 502 database trouble. The browser ignores all of them for WhatsApp.
 * See docs/spam-protection.md.
 */
import type { APIRoute } from 'astro';
import { SUPABASE_URL, SAMPLE_MODE, supabaseKeyHeaders } from '../../lib/config';
import { readGateEnv, verifyTurnstile } from '../../lib/lead-gate';

export const prerender = false;

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const empty = (status: number) => new Response(null, { status, headers: NO_STORE });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...NO_STORE, 'Content-Type': 'application/json; charset=utf-8' } });

const MAX_BYTES = 8 * 1024;
const IP_WINDOW_MS = 10 * 60_000;
const IP_MAX = 12;
const IP_TRACKED_MAX = 5000;
/** ip -> times of its recent posts, in this Worker instance only (no KV, no paid rate limiter). */
const recent = new Map<string, number[]>();

function overIpLimit(ip: string | null, now = Date.now()): boolean {
  if (!ip) return false;
  const since = now - IP_WINDOW_MS;
  const times = (recent.get(ip) ?? []).filter((t) => t > since);
  if (times.length >= IP_MAX) {
    recent.set(ip, times);
    return true;
  }
  times.push(now);
  recent.delete(ip); // re-insert: Map order = least recently seen first
  recent.set(ip, times);
  if (recent.size > IP_TRACKED_MAX) {
    for (const k of recent.keys()) {
      recent.delete(k);
      if (recent.size <= IP_TRACKED_MAX * 0.8) break;
    }
  }
  return false;
}

/** The body as text, refusing (null) once it passes `max` bytes, without buffering a huge upload first. */
async function readCapped(request: Request, max: number): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.byteLength; }
  return new TextDecoder().decode(all);
}

/** A browser always sends Origin on a POST; when it names another site, refuse. No Origin (curl, old browsers): allowed. */
function foreignOrigin(request: Request): boolean {
  // Browsers that send Fetch Metadata say outright when a page on another site made the request.
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') return true;
  const origin = request.headers.get('Origin');
  if (!origin || origin === 'null') return origin === 'null';
  try {
    return new URL(origin).host !== new URL(request.url).host;
  } catch {
    return true;
  }
}
const TEXT_FIELDS = [
  'name', 'phone', 'email', 'message', 'car_make', 'car_model', 'car_year', 'product_id',
  'location_url', 'location_text', 'battery_details', 'page_path', 'source', 'product_ref', 'product_name',
] as const;
const TYPES = new Set(['part_request', 'jump_start', 'workshop', 'product', 'other']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const POST: APIRoute = async ({ request, locals }) => {
  if (foreignOrigin(request)) return empty(403);
  if (!(request.headers.get('content-type') || '').toLowerCase().includes('application/json')) return empty(415);
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MAX_BYTES) return empty(413);
  if (overIpLimit(request.headers.get('CF-Connecting-IP'))) return empty(429);
  let raw: string | null;
  try {
    raw = await readCapped(request, MAX_BYTES);
  } catch {
    return empty(400);
  }
  if (raw === null) return empty(413);
  let body: Record<string, unknown>;
  try {
    const j = JSON.parse(raw);
    if (!j || typeof j !== 'object' || Array.isArray(j)) return empty(400);
    body = j as Record<string, unknown>;
  } catch {
    return empty(400);
  }

  // Honeypot: a real visitor never sees this field.
  if (typeof body.hp === 'string' ? body.hp.trim() !== '' : body.hp != null && body.hp !== false) return empty(204);

  if (typeof body.type !== 'string' || !TYPES.has(body.type)) return empty(400);
  const payload: Record<string, unknown> = { type: body.type };
  if (typeof body.id === 'string' && UUID.test(body.id)) payload.id = body.id;
  for (const k of TEXT_FIELDS) {
    const v = body[k];
    if (v == null) continue;
    if (typeof v !== 'string' || v.length > 1100) return empty(400);
    payload[k] = v;
  }
  if (typeof body.offers_ok === 'boolean') payload.offers_ok = body.offers_ok;

  if (SAMPLE_MODE) return empty(204);

  const { turnstileSecret, leadGateSecret, verifyUrl } = readGateEnv(locals);
  const token = typeof body.token === 'string' && body.token ? body.token : null;
  let suspect = false;
  if (turnstileSecret) {
    const ip = request.headers.get('CF-Connecting-IP');
    const verdict = await verifyTurnstile(turnstileSecret, token, ip, verifyUrl);
    if (verdict === 'drop') {
      console.warn('[lead] dropped: Turnstile rejected the token');
      return empty(204);
    }
    suspect = verdict === 'suspect';
    if (suspect) console.warn(`[lead] kept as suspect: ${token ? 'token could not be verified' : 'no token'}`);
  }

  try {
    const base = { ...supabaseKeyHeaders(), 'Content-Type': 'application/json' };
    const res = leadGateSecret
      ? await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_enquiry`, {
          method: 'POST',
          headers: base,
          body: JSON.stringify({ payload: { ...payload, suspect }, gate: leadGateSecret }),
          signal: AbortSignal.timeout(6000),
        })
      : await fetch(`${SUPABASE_URL}/rest/v1/enquiries`, {
          method: 'POST',
          headers: { ...base, Prefer: 'return=minimal' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(6000),
        });
    if (res.ok || res.status === 409) return empty(204); // 409: the same id again (double tap)
    if (res.status === 429) return empty(429);
    if (res.status === 400) {
      let message = '';
      try {
        message = ((await res.json()) as { message?: string }).message ?? '';
      } catch { /* ignore */ }
      return json(400, { message: /enquiry_[a-z_]+/.exec(message)?.[0] ?? 'rejected' });
    }
    console.warn(`[lead] database answered ${res.status}`);
    return empty(502);
  } catch (e) {
    console.warn('[lead] database not reachable', (e as Error).name);
    return empty(502);
  }
};

export const ALL: APIRoute = () => new Response(null, { status: 405, headers: { ...NO_STORE, Allow: 'POST' } });
