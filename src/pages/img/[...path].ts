/**
 * /img/<bucket>/<path>  ->  Supabase public storage, cached at Cloudflare for a year (storage.md).
 * File names carry a random id, so a URL never changes content: safe to mark immutable.
 * In SAMPLE mode (no Supabase) there is nothing to proxy: 404.
 */
import type { APIRoute } from 'astro';
import { SUPABASE_URL } from '../../lib/config';

export const prerender = false;

const BUCKETS = new Set(['product-images', 'site-images']);
const SAFE = /^[A-Za-z0-9._\-/]+$/;
const YEAR = 'public, max-age=31536000, immutable';

export const GET: APIRoute = async ({ params, request, locals }) => {
  const raw = params.path ?? '';
  const [bucket, ...rest] = raw.split('/');
  const path = rest.join('/');
  if (!bucket || !BUCKETS.has(bucket) || !path || !SAFE.test(path) || path.includes('..') || !SUPABASE_URL) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=60' } });
  }

  // Cloudflare edge cache (workerd exposes caches.default); absent in `astro dev`.
  const cfCaches = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
  const cache = cfCaches?.default;
  const cacheKey = new Request(new URL(request.url).toString(), { method: 'GET' });
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`, {
      headers: { Accept: 'image/webp,image/jpeg,image/*' },
    });
  } catch {
    return new Response('Upstream unavailable', { status: 502, headers: { 'Cache-Control': 'public, max-age=60' } });
  }
  if (!upstream.ok || !upstream.body) {
    return new Response('Not found', {
      status: upstream.status === 404 || upstream.status === 400 ? 404 : 502,
      headers: { 'Cache-Control': 'public, max-age=60' },
    });
  }
  const type = upstream.headers.get('Content-Type') || 'application/octet-stream';
  if (!type.startsWith('image/')) return new Response('Not found', { status: 404 });

  const headers = new Headers({
    'Content-Type': type,
    'Cache-Control': YEAR,
    'X-Content-Type-Options': 'nosniff',
  });
  // site-images allows SVG: never let an uploaded SVG run script on this origin.
  if (type.includes('svg')) headers.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  const len = upstream.headers.get('Content-Length');
  if (len) headers.set('Content-Length', len);
  const res = new Response(upstream.body, { status: 200, headers });

  if (cache) {
    const put = cache.put(cacheKey, res.clone());
    // waitUntil keeps the cache write alive after the response is sent
    const ctx = (locals as unknown as { runtime?: { ctx?: { waitUntil(p: Promise<unknown>): void } } }).runtime?.ctx;
    if (ctx) ctx.waitUntil(put);
    else await put;
  }
  return res;
};
