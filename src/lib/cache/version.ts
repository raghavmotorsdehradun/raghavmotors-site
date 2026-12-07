/**
 * The site version: what every cached copy of a page is keyed on (edge cache, browser ETag, the
 * car list kept in localStorage). It is `<build id>.<catalogue version>`:
 *  - build id: changes on every deploy (set in astro.config.mjs), so code and design changes show at once;
 *  - catalogue version: Supabase RPC get_site_version(), raised by a trigger on every admin save
 *    (admin thread's migration). Asked at most once every 30 s per Worker isolate, and only while
 *    requests come in, so an idle site makes no calls.
 * If Supabase is not configured the version is the build id alone. If the RPC fails or is slow
 * (1.5 s), the last good value is kept; with no good value yet, a one-minute time bucket is used,
 * so cached pages then live at most about a minute.
 *
 * No promise is shared between requests on purpose: workerd cancels continuations that belong to
 * another (finished) request, so each request that finds the value stale does its own small fetch.
 *
 * Shared per location (lib/cache/shared.ts): a fresh isolate first reads the version another isolate in
 * the same Cloudflare location stored in the Cache API in the last 20 s, and only asks Supabase when
 * there is none. So a quiet site makes about one version call per location per 20 s of traffic instead
 * of one per new isolate, and a first visit no longer waits on Supabase. Worst case an admin save shows
 * after ~50 s (20 s shared + 30 s in the isolate), inside the admin's "within a minute".
 *
 * Stale-while-revalidate: once a good value is known, a request that finds it stale does not wait
 * for Supabase. It answers with the value it has and hands the refresh to its own waitUntil (the
 * `defer` argument; the middleware passes it), so no page view and no edge-cache hit ever waits on
 * the RPC after the first one in an isolate. An admin save therefore shows at most ~30 s plus one
 * request later, as before give or take that one request.
 */
import { DB_ENABLED, SUPABASE_URL, supabaseKeyHeaders } from '../config';
import { setSharedOrigin, sharedGet, sharedPut } from './shared';

declare const __BUILD_ID__: string;
export const BUILD_ID: string = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';

const DB = DB_ENABLED;
const FRESH_MS = 30_000;
const TIMEOUT_MS = 1_500;
const SHARED_TTL_S = 20;
const SHARED_KEY = 'site-version';

let dbVersion = '';
let checkedAt = 0;

async function fetchDbVersion(): Promise<string | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_site_version`, {
      method: 'POST',
      headers: { ...supabaseKeyHeaders(), 'Content-Type': 'application/json', Accept: 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const v: unknown = await res.json();
    return v === null || v === undefined ? null : String(v).replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 64) || null;
  } catch {
    return null;
  }
}

/** The location's shared copy if another isolate stored one recently, else Supabase (then shared). */
async function refreshVersion(defer?: Defer): Promise<void> {
  const shared = await sharedGet(SHARED_KEY);
  if (shared) { dbVersion = shared; return; }
  const v = await fetchDbVersion();
  if (!v) return;
  dbVersion = v;
  const put = sharedPut(SHARED_KEY, v, SHARED_TTL_S);
  if (defer) defer(put);
  else await put;
}

/** Keeps a promise running after the response is sent (the request's ctx.waitUntil). */
export type Defer = (p: Promise<unknown>) => void;

/** The catalogue part alone ('' when Supabase is not configured). */
export async function catalogueVersion(defer?: Defer): Promise<string> {
  if (!DB) return '';
  const now = Date.now();
  if (now - checkedAt >= FRESH_MS) {
    checkedAt = now; // other requests keep using the last value while this one asks
    const refresh = refreshVersion(defer);
    if (dbVersion && defer) defer(refresh); // answer now with the last good value
    else await refresh; // nothing good yet (cold isolate) or no waitUntil: wait for it
  }
  return dbVersion || `t${Math.floor(now / 60_000)}`;
}

/** Full site version: `<build id>` or `<build id>.<catalogue version>`. Safe in a URL and an ETag. */
export async function siteVersion(defer?: Defer, origin?: string): Promise<string> {
  if (origin) setSharedOrigin(origin);
  const c = await catalogueVersion(defer);
  return c ? `${BUILD_ID}.${c}` : BUILD_ID;
}
