/** Public runtime configuration. PUBLIC_* values are inlined at build time. */
export const SUPABASE_URL = (import.meta.env.PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
export const SUPABASE_ANON_KEY = import.meta.env.PUBLIC_SUPABASE_ANON_KEY || '';
export const SITE_URL = (import.meta.env.PUBLIC_SITE_URL || 'http://localhost:4321').replace(/\/+$/, '');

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
