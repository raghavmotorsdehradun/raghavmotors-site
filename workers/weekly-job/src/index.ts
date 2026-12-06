/**
 * Raghav Motors weekly job (Cloudflare Worker, cron trigger).
 *
 * 1. keep-alive ping so the free Supabase project is not paused
 * 2. purge_old_data() and delete the returned photo files
 * 3. find_orphan_files() and delete those files (old, no product_images row)
 * 4. find_expired_enquiry_photos() and delete those customer photos (enquiry
 *    older than 90 days, or deleted); the enquiry rows themselves are kept
 * 5. storage size check via storage_used_bytes() (log; email only if enabled)
 *
 * Plain fetch only, no supabase-js. Each step is independent; if any step
 * fails the others still run and the handler throws at the end so
 * Cloudflare shows the run as failed.
 *
 * SUBREQUEST BUDGET. Cloudflare's free plan allows 50 subrequests per
 * invocation. Every step is a fixed number of calls, whatever the catalogue
 * size (nothing is listed or paged):
 *   keep-alive 1 + purge RPC 1 + purge deletes <= 10 + orphan RPC 1
 *   + orphan deletes <= 5 + enquiry-photo RPC 1 + enquiry-photo deletes <= 5
 *   + storage RPC 1  =  at most 25 (MAX_SUBREQUESTS).
 * The client refuses to go past SUBREQUEST_GUARD as a second line of defence.
 */

export interface Env {
  SUPABASE_URL: string;
  /** Secret. Legacy service_role JWT or a new `sb_secret_...` key. */
  SUPABASE_SERVICE_ROLE_KEY: string;
  /** Megabytes, 1 MB = 1,000,000 bytes. Default 800. */
  STORAGE_WARN_MB?: string;
  /** Email alert is OFF unless this is exactly "true" AND the three below are set. */
  ALERT_EMAIL_ENABLED?: string;
  ALERT_EMAIL?: string;
  ALERT_FROM?: string;
  /** Optional Cloudflare `send_email` binding. */
  SEND_EMAIL?: { send(message: unknown): Promise<void> };
}

export const BUCKET = 'product-images';
export const PREFIX = 'products/';
export const DELETE_BATCH = 100;
/** Files deleted by the purge step per run. Paths beyond this lose their row
 *  anyway, so next week's orphan step picks them up. */
export const MAX_PURGE_DELETES = 1000;
/** Files deleted by the orphan step per run (also the p_limit of find_orphan_files). */
export const MAX_ORPHAN_DELETES = 500;
/** Private bucket of customer photos (Request a part form). */
export const ENQUIRY_BUCKET = 'enquiry-photos';
/** Only ever delete names shaped like <enquiry uuid>/<file>. */
export const ENQUIRY_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[^/]+$/;
/** Customer photos deleted per run (also the p_limit of find_expired_enquiry_photos). */
export const MAX_ENQUIRY_PHOTO_DELETES = 500;
export const MAX_SUBREQUESTS =
  1 + 1 + MAX_PURGE_DELETES / DELETE_BATCH + 1 + MAX_ORPHAN_DELETES / DELETE_BATCH
  + 1 + MAX_ENQUIRY_PHOTO_DELETES / DELETE_BATCH + 1; // 25
export const SUBREQUEST_GUARD = 45;
/** 1 MB = 1,000,000 bytes everywhere (Worker, admin meter, docs). */
export const BYTES_PER_MB = 1_000_000;

type Fetch = typeof fetch;
export interface Deps {
  fetch?: Fetch;
  now?: () => number;
  /** Builds and sends the alert email; replaceable in tests. */
  sendEmail?: (env: Env, subject: string, body: string) => Promise<void>;
}

export interface StepResult {
  step: string;
  ok: boolean;
  error?: string;
  [k: string]: unknown;
}

interface Client {
  call(path: string, init?: RequestInit): Promise<Response>;
  json<T>(path: string, init?: RequestInit): Promise<T>;
  rpc<T>(name: string, args?: Record<string, unknown>): Promise<T>;
  count(): number;
}

function makeClient(env: Env, f: Fetch): Client {
  const url = (env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const key = (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!url) throw new Error('SUPABASE_URL is not set (wrangler.toml [vars] or dashboard)');
  try {
    new URL(url);
  } catch {
    throw new Error('SUPABASE_URL is not a valid URL');
  }
  if (!key) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY secret is not set (run: npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY)');
  }
  // Legacy keys are JWTs (two dots) and go in both headers. New sb_secret_ keys
  // are not JWTs and must only be sent as `apikey`.
  const isJwt = key.split('.').length === 3;
  const headers: Record<string, string> = { apikey: key };
  if (isJwt) headers.Authorization = `Bearer ${key}`;

  let n = 0;
  const call = async (path: string, init: RequestInit = {}) => {
    if (n >= SUBREQUEST_GUARD) throw new Error(`subrequest guard: refusing call ${n + 1} (limit ${SUBREQUEST_GUARD})`);
    n++;
    const h = new Headers(headers);
    for (const [k, v] of Object.entries((init.headers as Record<string, string>) ?? {})) h.set(k, v);
    const res = await f(url + path, { ...init, headers: h, signal: AbortSignal.timeout(25_000) });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      // Never echo headers or the key; body only, truncated.
      throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]} -> HTTP ${res.status} ${text.slice(0, 200)}`);
    }
    return res;
  };
  const json = async <T>(path: string, init?: RequestInit) => (await call(path, init)).json() as Promise<T>;
  return {
    call,
    json,
    rpc: <T>(name: string, args: Record<string, unknown> = {}) =>
      json<T>(`/rest/v1/rpc/${name}`, { method: 'POST', headers: jsonHeaders, body: JSON.stringify(args) }),
    count: () => n,
  };
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const jsonHeaders = { 'Content-Type': 'application/json' };

/** Paths from a `returns table (storage_path text)` RPC. Anything odd is an error, never a guess. */
function pathsFrom(rows: unknown, what: string): string[] {
  if (!Array.isArray(rows)) throw new Error(`${what}: unexpected response (not an array)`);
  const out = new Set<string>();
  for (const r of rows) {
    const p = (r as { storage_path?: unknown })?.storage_path;
    if (typeof p !== 'string' || !p) throw new Error(`${what}: unexpected row ${JSON.stringify(r).slice(0, 80)}`);
    out.add(p);
  }
  return [...out];
}

/** Delete storage objects in batches. A failed batch does not stop the others. */
async function deleteObjects(c: Client, paths: string[], bucket: string = BUCKET) {
  let deleted = 0;
  let failed = 0;
  const errors: string[] = [];
  for (let i = 0; i < paths.length; i += DELETE_BATCH) {
    const batch = paths.slice(i, i + DELETE_BATCH);
    try {
      await c.call(`/storage/v1/object/${bucket}`, {
        method: 'DELETE',
        headers: jsonHeaders,
        body: JSON.stringify({ prefixes: batch }),
      });
      deleted += batch.length;
    } catch (e) {
      failed += batch.length;
      errors.push(errMsg(e));
    }
  }
  return { deleted, failed, errors };
}

async function keepAlive(c: Client): Promise<StepResult> {
  await c.call('/rest/v1/shop_settings?select=id&limit=1');
  return { step: 'keepAlive', ok: true };
}

async function purge(c: Client): Promise<StepResult> {
  const paths = pathsFrom(await c.rpc('purge_old_data'), 'purge_old_data');
  const mine = paths.filter((p) => p.startsWith(PREFIX)).slice(0, MAX_PURGE_DELETES);
  const r = await deleteObjects(c, mine);
  const out: StepResult = {
    step: 'purge',
    ok: r.failed === 0,
    files: paths.length,
    deleted: r.deleted,
    failed: r.failed,
    // Rows are gone already; these files become orphans and go next week.
    deferred: paths.length - mine.length,
  };
  if (r.failed) out.error = `${r.failed} file(s) not deleted (left for the orphan step): ${r.errors.join(' | ')}`;
  return out;
}

async function orphans(c: Client): Promise<StepResult> {
  // One call. The database decides (bucket, products/ prefix, older than 24 h,
  // no product_images row). If the lookup fails, nothing is deleted.
  const found = pathsFrom(await c.rpc('find_orphan_files', { p_limit: MAX_ORPHAN_DELETES }), 'find_orphan_files');
  // Defence in depth: only ever delete under products/.
  const toDelete = found.filter((p) => p.startsWith(PREFIX)).slice(0, MAX_ORPHAN_DELETES);
  const r = await deleteObjects(c, toDelete);
  const out: StepResult = {
    step: 'orphans',
    ok: r.failed === 0,
    found: found.length,
    skipped_outside_prefix: found.length - toDelete.length,
    deleted: r.deleted,
    failed: r.failed,
    capped: found.length >= MAX_ORPHAN_DELETES,
  };
  if (r.failed) out.error = `${r.failed} file(s) not deleted: ${r.errors.join(' | ')}`;
  return out;
}

async function enquiryPhotos(c: Client): Promise<StepResult> {
  // One call: the database decides (bucket enquiry-photos, enquiry over 90
  // days old or gone, file over an hour old). If the lookup fails, nothing is deleted.
  const found = pathsFrom(
    await c.rpc('find_expired_enquiry_photos', { p_limit: MAX_ENQUIRY_PHOTO_DELETES }),
    'find_expired_enquiry_photos',
  );
  const toDelete = found.filter((p) => ENQUIRY_PATH.test(p)).slice(0, MAX_ENQUIRY_PHOTO_DELETES);
  const r = await deleteObjects(c, toDelete, ENQUIRY_BUCKET);
  const out: StepResult = {
    step: 'enquiryPhotos',
    ok: r.failed === 0,
    found: found.length,
    skipped_bad_path: found.length - toDelete.length,
    deleted: r.deleted,
    failed: r.failed,
    capped: found.length >= MAX_ENQUIRY_PHOTO_DELETES,
  };
  if (r.failed) out.error = `${r.failed} file(s) not deleted (tried again next week): ${r.errors.join(' | ')}`;
  return out;
}

async function defaultSendEmail(env: Env, subject: string, body: string) {
  const { EmailMessage } = await import('cloudflare:email');
  const raw = [
    `From: ${env.ALERT_FROM}`,
    `To: ${env.ALERT_EMAIL}`,
    `Subject: ${subject}`,
    `Message-ID: <${crypto.randomUUID()}@raghavmotors-weekly-job>`,
    'Content-Type: text/plain; charset=utf-8',
    '',
    body,
  ].join('\r\n');
  await env.SEND_EMAIL!.send(new EmailMessage(env.ALERT_FROM!, env.ALERT_EMAIL!, raw));
}

export const emailEnabled = (env: Env) =>
  env.ALERT_EMAIL_ENABLED === 'true' && !!env.SEND_EMAIL && !!env.ALERT_EMAIL && !!env.ALERT_FROM;

async function storage(c: Client, env: Env, deps: Deps): Promise<StepResult> {
  const raw = await c.rpc<unknown>('storage_used_bytes');
  const bytes = Number(raw);
  if (!Number.isFinite(bytes) || bytes < 0) throw new Error(`storage_used_bytes: unexpected response ${JSON.stringify(raw).slice(0, 40)}`);
  const mb = Math.round((bytes / BYTES_PER_MB) * 10) / 10;
  const limit = Number(env.STORAGE_WARN_MB ?? '800');
  const warnMb = Number.isFinite(limit) && limit > 0 ? limit : 800;
  const out: StepResult = { step: 'storage', ok: true, bytes, mb, warn_mb: warnMb, warning: false, emailed: false };
  if (mb > warnMb) {
    out.warning = true;
    console.warn(`STORAGE WARNING: photos use ${mb} MB, above ${warnMb} MB (free limit is 1,000 MB; 1 MB = 1,000,000 bytes)`);
    if (emailEnabled(env)) {
      try {
        await (deps.sendEmail ?? defaultSendEmail)(
          env,
          'Raghav Motors website: photo storage is getting full',
          `Photos (products and customer enquiries) use ${mb} MB. The free limit is 1,000 MB. Consider fewer photos per product.`,
        );
        out.emailed = true;
      } catch (e) {
        out.ok = false;
        out.error = `email failed: ${errMsg(e)}`;
      }
    }
  }
  return out;
}

/** Runs all steps. Exported for tests. Throws only for config errors; step failures are in the result. */
export async function runJob(env: Env, deps: Deps = {}, only: 'all' | 'keepAlive' = 'all') {
  const f = deps.fetch ?? fetch;
  const now = (deps.now ?? Date.now)();
  const c = makeClient(env, f);
  const all: Array<[string, () => Promise<StepResult>]> = [
    ['keepAlive', () => keepAlive(c)],
    ['purge', () => purge(c)],
    ['orphans', () => orphans(c)],
    ['enquiryPhotos', () => enquiryPhotos(c)],
    ['storage', () => storage(c, env, deps)],
  ];
  const steps = only === 'keepAlive' ? all.slice(0, 1) : all;
  const results: StepResult[] = [];
  for (const [name, fn] of steps) {
    try {
      results.push(await fn());
    } catch (e) {
      results.push({ step: name, ok: false, error: errMsg(e) });
    }
  }
  const ok = results.every((r) => r.ok);
  const summary = { job: 'raghavmotors-weekly-job', ok, at: new Date(now).toISOString(), subrequests: c.count(), steps: results };
  (ok ? console.log : console.error)(JSON.stringify(summary));
  return summary;
}

/** Keep-alive only run; must match the second cron in wrangler.toml. */
export const KEEP_ALIVE_CRON = '30 21 * * 2';

export default {
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    // Two crons (wrangler.toml): the full job on Saturday, and a keep-alive ping alone on Tuesday, so
    // Supabase never goes more than 4 days without a request (free projects pause after 7 idle days).
    const only = controller.cron === KEEP_ALIVE_CRON ? 'keepAlive' : 'all';
    const work = (async () => {
      const summary = await runJob(env, {}, only);
      if (!summary.ok) {
        const failed = summary.steps.filter((s) => !s.ok).map((s) => s.step);
        throw new Error(`weekly job failed in: ${failed.join(', ')}`);
      }
    })();
    ctx.waitUntil(work.catch(() => {})); // keep the worker alive; the awaited promise below carries the failure
    await work;
  },

  // No public trigger.
  async fetch(): Promise<Response> {
    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
