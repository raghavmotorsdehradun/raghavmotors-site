/**
 * Response headers and the edge page cache for every server-rendered route.
 *
 * Edge cache (Cloudflare Cache API, caches.default): Cloudflare does not cache a Worker's own
 * responses from their Cache-Control header, so without this every page view would run the Worker
 * (CPU, free plan 10 ms) and, from go-live, read Supabase. Public GET pages, /api/search, /api/cars,
 * sitemap and robots are stored at the edge, ONE entry per URL (and host), for up to a day. The entry
 * records the site version it was rendered at (lib/cache/version.ts, header X-Rm-Version). Same
 * version: served as is. An older version of the SAME build (an admin save moved the catalogue
 * version): the old copy is served at once (X-Edge-Cache: STALE) and the page is re-rendered in the
 * background (waitUntil) to replace it, so nobody waits for a cold render after a save
 * (lib/cache/swr.ts holds the rules). A different build (a deploy), a copy older than 24 h, a
 * redirect, a 404 or JSON is never served stale: it renders as before. Tracking parameters
 * (utm_*, fbclid, gclid...) are left out of the key. Works on a real domain; on *.workers.dev and in
 * `astro dev` the Cache API is a no-op and pages render as before.
 *
 * Browser: pages carry ETag = site version; a returning browser that sends it back gets a 304 with
 * no body and no render. HTML is revalidated on every view (max-age=0), so an admin edit is never
 * hidden by a browser copy. A stale page carries the ETag of the OLD version it was rendered at, and
 * is never answered with a 304 to that ETag, so the browser cannot be pinned to it.
 *
 * /admin: never cached, never indexed. /img: sets its own year-long cache.
 */
import { defineMiddleware } from 'astro:middleware';
import { RefreshGuard, buildOf, decide } from './lib/cache/swr';
import { siteVersion } from './lib/cache/version';
import { ARTICLES_HOST, INDEXABLE_FLAG, SITE_HOST, isIndexable, isPreviewHost } from './lib/config';
import { securityHeaders } from './lib/security/headers';

const HTML_BROWSER = 'public, max-age=0, must-revalidate';
/**
 * Browser copies of the two JSON APIs. Their answers only change with a deploy or an admin save, and a
 * few minutes' lag there is harmless (the pages themselves still revalidate every view), so a phone that
 * types "brake pad" again, or opens the filter sheet on the next page, asks nobody: no Worker request.
 * /api/cars is also kept in localStorage per site version by scripts/cars-list.ts.
 */
const API_BROWSER: Record<string, string> = {
  '/api/search': 'public, max-age=300',
  '/api/cars': 'public, max-age=3600',
};
const EDGE_TTL = 'public, max-age=86400';
const CACHED_STATUS = new Set([200, 301, 308, 404]);
const TRACKING = /^(utm_[a-z]+|fbclid|gclid|gbraid|wbraid|msclkid|igshid|mc_[a-z]+|_ga|ref)$/i;

type WaitUntil = { waitUntil(p: Promise<unknown>): void };

function edgeCache(): Cache | undefined {
  return (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
}

/** Routes whose GET responses are the same for every visitor and may be cached at the edge. */
function cacheable(path: string): boolean {
  if (path === '/admin' || path.startsWith('/admin/') || path.startsWith('/img/') || path.startsWith('/dev/')) return false;
  if (path.startsWith('/api/')) return path === '/api/search' || path === '/api/cars';
  return true;
}

/** Version-independent key: one entry per host + path + query (tracking parameters dropped). */
function cacheKey(url: URL): Request {
  const sp = new URLSearchParams();
  [...url.searchParams].filter(([k]) => !TRACKING.test(k)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).forEach(([k, v]) => sp.append(k, v));
  sp.set('__rm', '2'); // key format 2 (format 1 had the site version here); old entries just expire
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  return new Request(`${url.origin}${path}?${sp}`, { method: 'GET' });
}

/** Browser Cache-Control for a response: HTML revalidates every time; others keep their max-age, minus edge-only parts. */
function browserCacheControl(res: Response, path: string): string {
  if (API_BROWSER[path] && res.status === 200) return API_BROWSER[path];
  const type = res.headers.get('Content-Type') || '';
  if (type.includes('text/html')) return HTML_BROWSER;
  const cc = res.headers.get('Cache-Control');
  if (!cc) return HTML_BROWSER;
  const kept = cc.split(',').map((s) => s.trim()).filter((s) => s && !/^(s-maxage|stale-while-revalidate|stale-if-error)\b/i.test(s));
  return kept.join(', ') || HTML_BROWSER;
}


function notModified(etag: string, cc: string): Response {
  const h = new Headers({ ETag: etag, 'Cache-Control': cc, 'X-Edge-Cache': 'REVALIDATED' });
  securityHeaders(h);
  return new Response(null, { status: 304, headers: h });
}

const matchesEtag = (req: Request, etag: string) =>
  (req.headers.get('If-None-Match') || '').split(',').some((t) => t.trim() === etag);

/**
 * Car guides sub-site: on articles.<domain> (PUBLIC_ARTICLES_URL's host, or any host starting "articles.")
 * "/" is served from /articles and "/x" from /articles/x. Paths already under /articles, files, the API,
 * /img, /admin and the site-wide robots/sitemap/llms files are left alone. The cache key still uses the
 * request's own URL, so the two hosts never share cached pages.
 */
const onArticlesHost = (url: URL) => {
  const h = url.hostname.toLowerCase();
  return h.startsWith('articles.') || (!!ARTICLES_HOST && h === ARTICLES_HOST);
};
function guidesPath(url: URL): string | null {
  const p = url.pathname;
  if (!onArticlesHost(url)) return null;
  if (p === '/articles' || p.startsWith('/articles/')) return null;
  if (/^\/(api|_astro|img|admin|dev|fonts|robots\.txt|sitemap|llms\.txt)/.test(p) || /\.[a-z0-9]{2,5}$/i.test(p)) return null;
  return p === '/' ? '/articles' : '/articles' + p.replace(/\/+$/, '');
}

/**
 * Admin sub-site (garv, 7 Dec 2026): admin.<domain> opens the admin at "/" (served from /admin). Its own
 * /admin/*, the API, assets and /img work as usual; any other public page goes to the main site.
 * <domain>/admin (a static file served before the Worker) and the workers.dev preview's /admin keep working.
 */
const ADMIN_PASS = /^\/(admin|api|_astro|img|fonts|cdn-cgi)(\/|$)|\.[a-z0-9]{2,12}$/i;
const onAdminHost = (url: URL) => url.hostname.toLowerCase().startsWith('admin.');

const handle = defineMiddleware(async (ctx, nextRaw) => {
  const rewriteTo = guidesPath(ctx.url);
  const next: typeof nextRaw = rewriteTo ? (() => nextRaw(rewriteTo)) as typeof nextRaw : nextRaw;
  const path = ctx.url.pathname;
  if (path.startsWith('/img/')) return next();

  if (path === '/admin' || path.startsWith('/admin/')) {
    const res = await next();
    securityHeaders(res.headers);
    res.headers.set('Cache-Control', 'no-store');
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  }

  const method = ctx.request.method;
  if ((method !== 'GET' && method !== 'HEAD') || !cacheable(path)) {
    const res = await next();
    securityHeaders(res.headers);
    return res;
  }

  const rt = (ctx.locals as unknown as { runtime?: { ctx?: WaitUntil; env?: { RM_CACHE_TEST?: string } } }).runtime;
  const waiter = rt?.ctx;
  const t0 = Date.now();
  let version = await siteVersion(waiter ? (p) => waiter.waitUntil(p) : undefined, ctx.url.origin);
  // Test hook (local `wrangler dev --var RM_CACHE_TEST:1` only: production has no such variable, so this
  // never runs there). A request header fakes a catalogue version change; scripts/test-swr-e2e.mjs uses it.
  const testHook = rt?.env?.RM_CACHE_TEST === '1';
  if (testHook) {
    const bump = ctx.request.headers.get('X-Rm-Test-Bump') || '';
    if (/^\d{1,9}$/.test(bump)) version += '.' + bump;
    const build = ctx.request.headers.get('X-Rm-Test-Build') || ''; // fakes a deploy
    if (/^[a-z0-9]{1,8}$/.test(build)) version = build + version.slice(buildOf(version).length);
  }
  const tVer = Date.now() - t0;
  const etag = `W/"${version}"`;
  const cache = edgeCache();
  const key = cacheKey(ctx.url);
  const timing = (res: Response, state: string) => {
    if (testHook) {
      res.headers.set('Server-Timing', `version;dur=${tVer}, total;dur=${Date.now() - t0}, ${state};desc="verdict"`);
      res.headers.set('X-Rm-Test-Refreshes', String(refreshStarts)); // background re-renders started in this isolate
    }
    return res;
  };

  // 1. Edge copy (one cache lookup per request, same as before the stale-while-revalidate change)
  if (cache) {
    const hit = await cache.match(key);
    if (hit) {
      const verdict = decide({
        status: hit.status,
        version: hit.headers.get('X-Rm-Version') || '',
        storedAt: Number(hit.headers.get('X-Rm-Stored-At')),
        contentType: hit.headers.get('Content-Type') || '',
      }, version, Date.now());
      if (verdict !== 'miss') {
        const cc = hit.headers.get('X-Browser-Cache') || HTML_BROWSER;
        // A browser that already holds the CURRENT version gets a 304 whatever the edge holds. A browser
        // that holds the stale copy's (older) ETag does not: it falls through to the 200 below.
        if (hit.status === 200 && matchesEtag(ctx.request, etag)) return notModified(etag, cc);
        const h = new Headers(hit.headers);
        for (const n of ['X-Browser-Cache', 'X-Rm-Version', 'X-Rm-Stored-At']) h.delete(n);
        h.set('Cache-Control', cc);
        // ETag stays what the copy was stored with: the version it was rendered at (old, when stale).
        if (verdict === 'stale') {
          h.set('X-Edge-Cache', 'STALE');
          if (method === 'GET' && waiter) refresh(next, ctx.url, key, version, etag, cache, waiter);
        } else {
          h.set('X-Edge-Cache', 'HIT');
        }
        return timing(new Response(method === 'HEAD' ? null : hit.body, { status: hit.status, headers: h }), verdict);
      }
    }
  }

  // 2. Browser already has this version: no render at all. (Only for routes that answered 200 before;
  //    a 304 to a request that would now be a redirect or 404 is harmless: the browser shows its copy.)
  if (matchesEtag(ctx.request, etag)) return notModified(etag, API_BROWSER[path] || HTML_BROWSER);

  // 3. Render
  const res = await next();
  const stored = await finish(res, path, method === 'GET', version, etag, cache, key, waiter);
  return timing(res, stored.state);
});

/** Re-renders in the background run once per URL per isolate (a burst of visitors renders once). */
const refreshing = new RefreshGuard();
let refreshStarts = 0; // counted for the local test hook only

/**
 * Headers, ETag and (when storable) the edge copy for a freshly rendered response. `res` is changed in
 * place and is what the visitor gets. Returns the cache state for the X-Edge-Cache header and whether a
 * copy was stored.
 */
async function finish(res: Response, path: string, isGet: boolean, version: string, etag: string,
  cache: Cache | undefined, key: Request, waiter: WaitUntil | undefined, background = false): Promise<{ state: string; stored: boolean }> {
  const h = res.headers;
  securityHeaders(h);
  const cc = h.get('Cache-Control') || '';
  const store = CACHED_STATUS.has(res.status) && !h.has('Set-Cookie') && !/no-store|private/i.test(cc);
  if (!store) return { state: 'none', stored: false };

  const browser = browserCacheControl(res, path);
  h.set('Cache-Control', browser);
  if (res.status === 200) h.set('ETag', etag);
  const state = cache ? 'MISS' : 'OFF';
  h.set('X-Edge-Cache', state);

  if (cache && isGet) {
    const copy = new Response(background ? res.body : res.clone().body, { status: res.status, headers: new Headers(h) });
    copy.headers.set('X-Browser-Cache', browser);
    copy.headers.set('X-Rm-Version', version);
    copy.headers.set('X-Rm-Stored-At', String(Date.now()));
    copy.headers.set('Cache-Control', EDGE_TTL);
    copy.headers.delete('X-Edge-Cache');
    const put = cache.put(key, copy).catch(() => {});
    if (background || !waiter) await put;
    else waiter.waitUntil(put);
    return { state, stored: true };
  }
  return { state, stored: false };
}

/**
 * Background re-render of a stale URL, through the same middleware chain (`next`), replacing the edge
 * copy with one at the current version. Deduplicated per URL per isolate; a refresh that could not store
 * anything (error page, no-store) blocks new attempts for 30 s so a broken page is not rendered on every view.
 */
function refresh(next: () => Promise<Response>, url: URL, key: Request, version: string, etag: string,
  cache: Cache, waiter: WaitUntil): void {
  const id = key.url;
  if (!refreshing.begin(id, Date.now())) return;
  refreshStarts++;
  waiter.waitUntil((async () => {
    let ok = false;
    try {
      const res = await next();
      ok = (await finish(res, url.pathname, true, version, etag, cache, key, waiter, true)).stored;
      if (!ok) await res.body?.cancel().catch(() => {});
    } catch (e) {
      console.warn('[cache] background refresh failed:', e instanceof Error ? e.message : String(e));
    } finally {
      refreshing.end(id, ok);
    }
  })());
}

/**
 * Search indexing (SEO plan, 2 Dec 2026). On the real domain (PUBLIC_INDEXABLE=true), www. goes to the
 * bare domain in one 301 so search engines see one address. Any host that is not the indexable real
 * domain (the workers.dev preview, localhost) gets X-Robots-Tag noindex on every response, HTML or not.
 */
export const onRequest = defineMiddleware(async (ctx, next) => {
  if (onAdminHost(ctx.url)) {
    const p = ctx.url.pathname;
    if (p === '/') {
      // /admin/ is a prerendered static file, so it is fetched from the assets binding (no Astro rewrite).
      const assets = (ctx.locals as unknown as { runtime?: { env?: { ASSETS?: { fetch(r: Request | string): Promise<Response> } } } }).runtime?.env?.ASSETS;
      const res = assets ? await assets.fetch(new URL('/admin/', ctx.url).toString()).catch(() => null) : null;
      if (!res || !res.ok) return Response.redirect(new URL('/admin/', ctx.url).toString(), 302);
      const h = new Headers(res.headers);
      securityHeaders(h);
      h.set('Cache-Control', 'no-store');
      h.set('X-Robots-Tag', 'noindex, nofollow');
      return new Response(res.body, { status: 200, headers: h });
    }
    if (!ADMIN_PASS.test(p)) {
      const main = SITE_HOST && !isPreviewHost(SITE_HOST) ? SITE_HOST : ctx.url.hostname.slice('admin.'.length);
      return Response.redirect(`https://${main}${p}${ctx.url.search}`, 302);
    }
  }
  if (INDEXABLE_FLAG && SITE_HOST && ctx.url.hostname.toLowerCase() === `www.${SITE_HOST}`) {
    const to = new URL(ctx.url);
    to.hostname = SITE_HOST;
    return Response.redirect(to.toString(), 301);
  }
  // One address per page: /cars/kia/ -> /cars/kia (301). Read the raw request URL, since Astro's
  // trailingSlash 'ignore' may hand pages a normalised path. Leading slashes are collapsed so a
  // path like //evil.com/ can never turn into an off-site redirect.
  const raw = new URL(ctx.request.url);
  const m = ctx.request.method;
  if ((m === 'GET' || m === 'HEAD') && raw.pathname.length > 1 && raw.pathname.endsWith('/')
      && !/^\/+(admin|api)(\/|$)/.test(raw.pathname)) {
    const clean = '/' + raw.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
    return new Response(null, { status: 301, headers: { Location: clean + raw.search } });
  }
  const res = (await handle(ctx, next)) as Response;
  if (!isIndexable(ctx.url)) {
    try { res.headers.set('X-Robots-Tag', 'noindex, nofollow'); } catch { /* immutable response: leave it */ }
  }
  return res;
});
