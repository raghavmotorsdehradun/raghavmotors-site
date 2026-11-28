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

/** Fixture (SAMPLE) mode whenever Supabase is not configured. */
export const SAMPLE_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY;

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
