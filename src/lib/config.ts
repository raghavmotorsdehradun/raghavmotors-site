/** Public runtime configuration. PUBLIC_* values are inlined at build time. */
export const SUPABASE_URL = (import.meta.env.PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
export const SUPABASE_ANON_KEY = import.meta.env.PUBLIC_SUPABASE_ANON_KEY || '';
export const SITE_URL = (import.meta.env.PUBLIC_SITE_URL || 'http://localhost:4321').replace(/\/+$/, '');

/**
 * Headers for raw fetch() calls to Supabase REST/Storage. Legacy anon keys are JWTs (3 dot-parts)
 * and are also sent as Bearer; new `sb_publishable_...` keys go as apikey only (a Bearer with a
 * non-JWT key is rejected). supabase-js handles this itself.
 */
export function supabaseKeyHeaders(): Record<string, string> {
  const h: Record<string, string> = { apikey: SUPABASE_ANON_KEY };
  if (SUPABASE_ANON_KEY.split('.').length === 3) h.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  return h;
}

/**
 * Search indexing switch (SEO plan, 2 Dec 2026). Pages may be indexed only when BOTH hold:
 *  - PUBLIC_INDEXABLE is "true" at build time (set it on the real domain's deploy only), and
 *  - the request's host is the host of PUBLIC_SITE_URL and is not a preview host
 *    (*.workers.dev, *.pages.dev, localhost).
 * So the workers.dev preview stays hidden even if the flag is switched on by mistake.
 */
export const INDEXABLE_FLAG = import.meta.env.PUBLIC_INDEXABLE === 'true';
export const SITE_HOST = (() => {
  try { return new URL(SITE_URL).hostname.toLowerCase(); } catch { return ''; }
})();
const PREVIEW_HOST = /(^|\.)(workers\.dev|pages\.dev)$|^localhost$|^127\.|^\[?::1\]?$/;
export function isPreviewHost(host: string): boolean {
  return PREVIEW_HOST.test(host.toLowerCase());
}
export function isIndexable(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return INDEXABLE_FLAG && !!SITE_HOST && (host === SITE_HOST || host === ARTICLES_HOST) && !isPreviewHost(host);
}

/**
 * Car guides sub-site (docs/articles/brief.md). Optional PUBLIC_ARTICLES_URL, e.g. https://articles.example.in.
 * Unset: the guides live at /articles on the main host. Set: guide links are absolute to that address, and a
 * request to that host (or to articles.<main host>, see src/middleware.ts) is served from /articles.
 * The guides host is indexable in the same cases as the main host.
 */
export const ARTICLES_URL = (import.meta.env.PUBLIC_ARTICLES_URL || '').replace(/\/+$/, '');
export const ARTICLES_HOST = (() => {
  try { if (ARTICLES_URL) return new URL(ARTICLES_URL).hostname.toLowerCase(); } catch { /* fall through */ }
  return SITE_HOST && !isPreviewHost(SITE_HOST) ? `articles.${SITE_HOST}` : '';
})();

/** Fixture (SAMPLE) mode whenever Supabase is not configured. */
export const SAMPLE_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY;

/** Supabase is configured: the shop's changes (overlay) are read, enquiries are saved. */
export const DB_ENABLED = !!SUPABASE_URL && !!SUPABASE_ANON_KEY;

/**
 * Where the public catalogue comes from. Always the bundled catalogue plus the shop's overlay
 * (when DB_ENABLED), unless PUBLIC_CATALOGUE_SOURCE=supabase (the older all-in-Supabase source).
 */
export const CATALOGUE_FROM_SUPABASE = DB_ENABLED && import.meta.env.PUBLIC_CATALOGUE_SOURCE === 'supabase';

export type Bucket = 'product-images' | 'site-images';

/**
 * URL for a stored photo. Supabase paths go through the /img proxy (cached a year at Cloudflare).
 * Paths starting with "sample/" are the SAMPLE placeholder drawings in public/sample/.
 */
export function imageUrl(path: string, bucket: Bucket = 'product-images'): string {
  if (path.startsWith('sample/')) return '/' + path;
  return `/img/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export const absoluteUrl = (path: string) => SITE_URL + (path.startsWith('/') ? path : '/' + path);
