/**
 * Response headers for every server-rendered route.
 *  - public HTML: short edge cache so admin edits show within about a minute (CLAUDE.md)
 *  - /admin: never cached, never indexed
 *  - /img: sets its own year-long cache
 */
import { defineMiddleware } from 'astro:middleware';
import { INDEXABLE_FLAG, SITE_HOST, isIndexable } from './lib/config';

const PUBLIC_HTML = 'public, max-age=0, s-maxage=60, stale-while-revalidate=600';

export const onRequest = defineMiddleware(async (ctx, next) => {
  // Real domain only: www. goes to the bare domain in one 301, so search engines see one address.
  if (INDEXABLE_FLAG && SITE_HOST && ctx.url.hostname.toLowerCase() === `www.${SITE_HOST}`) {
    const to = new URL(ctx.url);
    to.hostname = SITE_HOST;
    return Response.redirect(to.toString(), 301);
  }
  const res = await next();
  const path = ctx.url.pathname;
  // Any host that is not the indexable real domain (the workers.dev preview, localhost) is hidden
  // from search engines on every response, HTML or not (photos, sitemap, llms.txt).
  if (!isIndexable(ctx.url)) {
    try { res.headers.set('X-Robots-Tag', 'noindex, nofollow'); } catch { /* immutable response: leave it */ }
  }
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
