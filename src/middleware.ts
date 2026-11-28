/**
 * Response headers for every server-rendered route.
 *  - public HTML: short edge cache so admin edits show within about a minute (CLAUDE.md)
 *  - /admin: never cached, never indexed
 *  - /img: sets its own year-long cache
 */
import { defineMiddleware } from 'astro:middleware';

const PUBLIC_HTML = 'public, max-age=0, s-maxage=60, stale-while-revalidate=600';

export const onRequest = defineMiddleware(async (ctx, next) => {
  const res = await next();
  const path = ctx.url.pathname;
  if (path.startsWith('/img/')) return res;
  const h = res.headers;
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (path === '/admin' || path.startsWith('/admin/')) {
    h.set('Cache-Control', 'no-store');
    h.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  }
  if (!h.has('Cache-Control') && res.status === 200 && (h.get('Content-Type') || '').includes('text/html')) {
    h.set('Cache-Control', PUBLIC_HTML);
  }
  return res;
});
