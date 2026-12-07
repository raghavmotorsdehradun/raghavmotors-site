/**
 * Stale-while-revalidate ACROSS site versions: the pure decision (no I/O, unit tested in
 * scripts/test-swr.mjs) used by src/middleware.ts.
 *
 * Why: the site version is `<build id>.<catalogue version>`, and it used to be part of the edge cache
 * key, so an admin save (catalogue version moves) made every page cold in every location and the next
 * visitor to each page waited for a full render (up to ~2.4 s for the home page on a cold isolate).
 * Now there is ONE edge entry per URL (and host). It records the version it was rendered at
 * (`X-Rm-Version`) and when (`X-Rm-Stored-At`). On read the middleware does one cache.match, then asks
 * this function what to do with what it found:
 *  - 'fresh': same version: serve it (as before). 'newer': a later version than this isolate knows: serve it, do not refresh.
 *  - 'stale': an older version of the same BUILD, still young and a 200 page: serve it now, re-render
 *    in the background and replace it.
 *  - 'miss': anything else (other build = a deploy, too old, redirect or 404, JSON, no headers): render.
 *
 * Only the catalogue part of the version may differ for 'stale'. A different build means a deploy,
 * and a page from the previous deploy points at old hashed /_astro/* files that belong to a previous
 * Workers static-assets deployment, so it is never served.
 */

/** Never serve a copy older than this (24 h), whatever else holds. */
export const MAX_STALE_MS = 24 * 60 * 60 * 1000;

/** The build part of a site version (`<build>` or `<build>.<catalogue>`). Build ids contain no dot. */
export function buildOf(version: string): string {
  const i = version.indexOf('.');
  return i < 0 ? version : version.slice(0, i);
}

/** Body types a stale copy may be served for: HTML, XML (sitemaps) and plain text (robots.txt, llms.txt). */
export function staleType(contentType: string): boolean {
  return /\btext\/html\b|\bxml\b|\btext\/plain\b/i.test(contentType);
}

/** 'newer': the stored copy is from a LATER catalogue version than this isolate knows yet (its 30 s version check lags). */
export type Verdict = 'fresh' | 'newer' | 'stale' | 'miss';

/** The catalogue part of a version (everything after the build id); '' when there is none. */
const catalogueOf = (v: string) => { const i = v.indexOf('.'); return i < 0 ? '' : v.slice(i + 1); };

/** -1/0/1 when both catalogue parts are plain numbers (the DB version is a counter), else null (unknown order). */
function compareCatalogue(a: string, b: string): number | null {
  const x = catalogueOf(a), y = catalogueOf(b);
  if (!/^\d+$/.test(x) || !/^\d+$/.test(y)) return null;
  if (x.length !== y.length) return x.length < y.length ? -1 : 1;
  return x < y ? -1 : x > y ? 1 : 0;
}

export interface Stored {
  status: number;
  /** X-Rm-Version of the stored copy ('' when missing). */
  version: string;
  /** X-Rm-Stored-At, ms since epoch (NaN when missing). */
  storedAt: number;
  contentType: string;
}

export function decide(stored: Stored, currentVersion: string, now: number): Verdict {
  if (!stored.version) return 'miss'; // not written by this scheme (or damaged)
  if (stored.version === currentVersion) return 'fresh';
  if (buildOf(stored.version) !== buildOf(currentVersion)) return 'miss'; // a deploy happened
  const age = now - stored.storedAt;
  if (!Number.isFinite(age) || age < 0 || age > MAX_STALE_MS) return 'miss';
  if (compareCatalogue(stored.version, currentVersion) === 1) return 'newer'; // never overwrite a newer copy with an older render
  if (stored.status !== 200) return 'miss'; // redirects and 404s keep the old behaviour: only the exact version
  if (!staleType(stored.contentType)) return 'miss';
  return 'stale';
}

/**
 * Per-isolate guard so a burst of requests for one stale URL starts one re-render, not N.
 * `begin` returns false when a refresh for this key is already running (entries older than `ttlMs`
 * are treated as dead, in case a refresh was cancelled and never reached its `finally`).
 */
export class RefreshGuard {
  private running = new Map<string, number>();
  private ttlMs: number;
  constructor(ttlMs = 30_000) { this.ttlMs = ttlMs; }
  begin(key: string, now: number): boolean {
    const t = this.running.get(key);
    if (t !== undefined && now - t < this.ttlMs) return false;
    this.running.set(key, now);
    if (this.running.size > 500) { // a few hundred distinct URLs at most: keep the map small
      for (const [k, v] of this.running) if (now - v >= this.ttlMs) this.running.delete(k);
    }
    return true;
  }
  /** ok = the refresh stored a new copy. A failed refresh keeps its entry, so that URL is not re-rendered on every request for `ttlMs`. */
  end(key: string, ok = true): void { if (ok) this.running.delete(key); }
  get size(): number { return this.running.size; }
}
