/**
 * Reads the shop's changes (the overlay) from Supabase for the public site.
 *
 * Every 30 s per isolate the site asks the cheap get_site_version(); only when it differs from the
 * version of the overlay held in memory does it call site_overlay() (the whole overlay, one request).
 * Any error or a 1.5 s timeout keeps the last good overlay (or the empty one) and logs once; nothing
 * here ever throws into a page. Without Supabase env it returns the empty overlay and makes no request.
 */
import { DB_ENABLED, SUPABASE_URL, supabaseKeyHeaders } from '../config';
import { EMPTY_OVERLAY, type Overlay } from './overlay-types';

const CHECK_EVERY_MS = 30_000;
const RETRY_AFTER_ERROR_MS = 10_000;
const TIMEOUT_MS = 1500;

let current: Overlay = EMPTY_OVERLAY;
let checkedAt = 0;
let inflight: Promise<Overlay> | null = null;
let lastLogged = '';

async function rpc<T>(name: string): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { ...supabaseKeyHeaders(), 'content-type': 'application/json' },
      body: '{}',
      signal: ctl.signal,
    });
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** The overlay version now. One line to swap for the shared cached siteVersion() later. */
export async function currentVersion(): Promise<string> {
  return String(await rpc<string | number>('get_site_version'));
}

async function refresh(): Promise<Overlay> {
  try {
    const v = await currentVersion();
    if (v !== current.version) {
      const ov = await rpc<Overlay>('site_overlay');
      if (ov && Array.isArray(ov.products)) current = ov;
    }
    checkedAt = Date.now();
  } catch (e) {
    // keep serving what we have, and look again soon
    checkedAt = Date.now() - (CHECK_EVERY_MS - RETRY_AFTER_ERROR_MS);
    const msg = e instanceof Error ? e.message : String(e);
    if (msg !== lastLogged) {
      lastLogged = msg; // log a failure once, not on every retry
      console.warn('[overlay] could not read the shop changes, using the last good copy:', msg);
    }
  }
  return current;
}

export function getOverlay(): Promise<Overlay> {
  if (!DB_ENABLED) return Promise.resolve(EMPTY_OVERLAY);
  if (Date.now() - checkedAt < CHECK_EVERY_MS) return Promise.resolve(current);
  inflight ??= refresh().finally(() => { inflight = null; });
  return inflight;
}
