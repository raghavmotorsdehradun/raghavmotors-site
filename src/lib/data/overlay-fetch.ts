/**
 * Reads the shop's changes (the overlay) from Supabase for the public site.
 *
 * The version comes from src/lib/cache/version.ts; only when it differs from the version of the
 * overlay held in memory does this call site_overlay() (the whole overlay, one request).
 * Any error or a 1.5 s timeout keeps the last good overlay (or the empty one) and logs once; nothing
 * here ever throws into a page. Without Supabase env it returns the empty overlay and makes no request.
 */
import { DB_ENABLED, SUPABASE_URL, supabaseKeyHeaders } from '../config';
import { EMPTY_OVERLAY, type Overlay } from './overlay-types';
import { catalogueVersion } from '../cache/version';
import { sharedGet, sharedPut } from '../cache/shared';

const RETRY_AFTER_ERROR_MS = 10_000;
const TIMEOUT_MS = 1500;

let current: Overlay = EMPTY_OVERLAY;
let failedVersion = '';
let failedAt = 0;
let lastLogged = '';

async function rpc<T>(name: string): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { ...supabaseKeyHeaders(), 'content-type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

/**
 * The shop's changes now. The version comes from the shared, cached catalogueVersion() (one cheap RPC
 * at most every 30 s per isolate); the whole overlay is fetched only when that version moves.
 * No promise is shared between requests (workerd cancels work that belongs to a finished request).
 * A fresh isolate first reads the overlay for this version from the location's Cache API (another
 * isolate stored it; lib/cache/shared.ts), so only one isolate per location calls site_overlay().
 */
export async function getOverlay(): Promise<Overlay> {
  if (!DB_ENABLED) return EMPTY_OVERLAY;
  const v = await catalogueVersion();
  // '' = not configured; 't<n>' = the version RPC has not answered yet: keep what we have
  if (!v || v.startsWith('t') || v === current.version) return current;
  if (v === failedVersion && Date.now() - failedAt < RETRY_AFTER_ERROR_MS) return current;
  const key = `overlay-${v}`;
  try {
    const shared = await sharedGet(key);
    if (shared) {
      const ov = JSON.parse(shared) as Overlay;
      if (ov && Array.isArray(ov.products)) { current = ov; return current; }
    }
  } catch { /* bad shared copy: read Supabase */ }
  try {
    const ov = await rpc<Overlay>('site_overlay');
    if (ov && Array.isArray(ov.products)) {
      current = ov;
      // Keyed by the version that was asked for (a save in between only makes the copy newer). Awaited:
      // there is no waitUntil here, and the put is a local cache write of a few KB.
      await sharedPut(key, JSON.stringify(ov), 86_400);
    }
  } catch (e) {
    failedVersion = v;
    failedAt = Date.now();
    const msg = e instanceof Error ? e.message : String(e);
    if (msg !== lastLogged) {
      lastLogged = msg; // log a failure once, not on every retry
      console.warn('[overlay] could not read the shop changes, using the last good copy:', msg);
    }
  }
  return current;
}
