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
 */
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseKeyHeaders } from '../config';

declare const __BUILD_ID__: string;
export const BUILD_ID: string = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';

const DB = !!SUPABASE_URL && !!SUPABASE_ANON_KEY;
const FRESH_MS = 30_000;
const TIMEOUT_MS = 1_500;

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

/** The catalogue part alone ('' when Supabase is not configured). */
export async function catalogueVersion(): Promise<string> {
  if (!DB) return '';
  const now = Date.now();
  if (now - checkedAt >= FRESH_MS) {
    checkedAt = now; // other requests keep using the last value while this one asks
    const v = await fetchDbVersion();
    if (v) dbVersion = v;
  }
  return dbVersion || `t${Math.floor(now / 60_000)}`;
}

/** Full site version: `<build id>` or `<build id>.<catalogue version>`. Safe in a URL and an ETag. */
export async function siteVersion(): Promise<string> {
  const c = await catalogueVersion();
  return c ? `${BUILD_ID}.${c}` : BUILD_ID;
}
