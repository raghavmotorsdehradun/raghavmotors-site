# src

All runtime source of the Raghav Motors site: an Astro 5 app (`output: 'server'`) that runs as a Cloudflare Worker with static assets, plus the Preact admin app that is built into static pages under `/admin`. Top-level files here are the Worker entry, the request middleware, env typings and the articles content collection.

## Files
- `worker.ts`: Cloudflare Worker entry (set as `workerEntryPoint` in `astro.config.mjs`). Exports `createExports(manifest)`. Builds `new App(manifest, false)` (streaming off, so each page renders to one string), runs `shield(request, env)` from `lib/security/shield.ts` first, then hands to `handle` from `@astrojs/cloudflare/handler`. It also imports `CATALOGUE_SIZE` from `lib/data/catalogue` and stores it on `globalThis.__rmCatalogueSize`, only so the 2.4 MB catalogue is parsed at Worker start-up (startup limit about 1 s) and not inside the first request (free plan 10 ms CPU per request). Do not remove that assignment: a bare import is tree-shaken.
- `middleware.ts`: Astro middleware, `export const onRequest`. See "How it fits together".
- `env.d.ts`: types `import.meta.env` for `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_SITE_URL`, `PUBLIC_ARTICLES_URL`, `PUBLIC_SHOW_DRAFTS`. Other flags are read elsewhere without being declared here (`PUBLIC_INDEXABLE`, `PUBLIC_CATALOGUE_SOURCE`, `PUBLIC_TURNSTILE_SITE_KEY`); they work because `import.meta.env` is loosely typed for unknown keys.
- `content.config.ts`: defines the `articles` content collection (glob loader over `src/content/articles/*.md`) with a strict zod schema: title max 90, description 70 to 160 chars, `topic` from `lib/article-topics.ts`, `quickAnswer` 80 to 600 chars, a `hero` image (path must match `/articles/img/<slug>-1200.webp`, with alt, credit, license, sourceUrl), 3 to 6 `faq` items, at least 3 `sources`, optional `shopCategories`, `shopLink`, `related`, `draft`, `featured`. A bad article fails the build. Re-exports `ARTICLE_TOPICS`. Never import this file from Worker code (it pulls in the Node-only glob loader); pages use `lib/article-topics.ts` and `lib/articles.ts`.

## How it fits together
Request path on the Worker: `worker.ts` shield (bot and rate limits) -> Astro app -> `middleware.ts` -> page or API route.

`middleware.ts` has two layers:
1. `onRequest` (outer, exported): admin host handling (`admin.<domain>` serves the prerendered `/admin/` page at `/`, via the `ASSETS` binding, and redirects other public paths to the main site); `www.` to bare domain 301 when `PUBLIC_INDEXABLE=true`; trailing-slash 301 (`/cars/kia/` to `/cars/kia`, except `/admin` and `/api`; leading slashes collapsed to prevent open redirects); then calls `handle`; finally adds `X-Robots-Tag: noindex, nofollow` on any host that is not the indexable real domain (`isIndexable` in `lib/config.ts`).
2. `handle` (inner): rewrites `articles.<domain>` paths onto `/articles/...`; `/img/*` passes straight through (it sets its own cache); `/admin*` gets security headers, `Cache-Control: no-store` and noindex; non-GET/HEAD or non-cacheable routes just get security headers. Cacheable GETs (all public pages plus `/api/search` and `/api/cars`) use the Cloudflare edge Cache API with ONE entry per host + URL (tracking params such as utm_*, gclid, fbclid dropped; key format marker `__rm=2`). The stored copy carries `X-Rm-Version` and `X-Rm-Stored-At` (stripped from responses). Order: one `cache.match`, then `decide()` from `lib/cache/swr.ts`: same version = `X-Edge-Cache: HIT` (also 304 when the browser ETag `W/"<version>"` is the current one); same build but older catalogue version, 200 HTML/XML/text, under 24 h = `STALE` (served at once with the OLD ETag, never 304 to it; `refresh()` re-renders through `next()` in `waitUntil`, once per URL per isolate, and replaces the copy); anything else (deploy = other build, 404/redirect, JSON) = render. Then 304 if ETag matches without rendering, else render, set browser `Cache-Control: public, max-age=0, must-revalidate`, ETag, `X-Edge-Cache: HIT|STALE|MISS|OFF|REVALIDATED`, and store a copy for 24 h under `Cache-Control: public, max-age=86400`. A test hook (only when the Worker has the variable `RM_CACHE_TEST=1`, set with `wrangler dev --var`, never in wrangler.jsonc) lets `scripts/test-swr-e2e.mjs` fake a version change with request headers. `/api/search` and `/api/cars` get a browser `max-age` of 300 s and 3600 s (`API_BROWSER`) instead of must-revalidate, so repeat searches on a phone make no Worker request. The middleware passes the request origin to `siteVersion()` so `lib/cache/shared.ts` keys belong to the zone being served. Only statuses 200, 301, 308, 404 without Set-Cookie/no-store are stored. On `*.workers.dev` and `astro dev` the Cache API is a no-op.

Security headers are applied by `lib/security/headers.ts`; the static twin is `public/_headers` (must be kept in sync by hand).

Env vars (names only): `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_SITE_URL`, `PUBLIC_INDEXABLE`, `PUBLIC_ARTICLES_URL`, `PUBLIC_SHOW_DRAFTS`, `PUBLIC_CATALOGUE_SOURCE`, `PUBLIC_TURNSTILE_SITE_KEY`. Worker secrets: `TURNSTILE_SECRET`, `LEAD_GATE_SECRET`. Rate-limit bindings `RL_PAGE`, `RL_SEARCH`, `RL_LEAD`, `RL_CRAWL` (wrangler.jsonc).

## Gotchas and rules
- Pages are server-rendered on purpose: prerendered pages would skip the middleware (host rewrites, edge cache, noindex on previews). Only the admin pages use `prerender = true`.
- Public pages never show prices and never say parts are sourced from vendors; stock label for non-stock parts is "Available on order". Never use the word "counter" in customer-facing text.
- `__BUILD_ID__` (used in `lib/cache/version.ts`) is defined in `astro.config.mjs`; a new build is never served stale (the stale-while-revalidate check compares the build part of the version), so a deploy renders every page cold once per location (`scripts/warm-cache.mjs` is the optional warm-up).

## Subfolders
- `admin/`: Preact admin app (login, products, categories, leads, photo pipeline), see [admin/llm.md](admin/llm.md)
- `assets/`: build-time assets (logo), see [assets/llm.md](assets/llm.md)
- `components/`: Astro components shared by pages, see [components/llm.md](components/llm.md)
- `content/`: shop facts, copy and the Markdown car guides, see [content/llm.md](content/llm.md)
- `layouts/`: page shells `Base`, `ArticlesLayout`, `Admin`, see [layouts/llm.md](layouts/llm.md)
- `lib/`: shared logic: data layer, config, routes, formatting, security, SEO, see [lib/llm.md](lib/llm.md)
- `pages/`: every route (pages and API), see [pages/_llm.md](pages/_llm.md)
- `scripts/`: small browser scripts for motion, search, forms, see [scripts/llm.md](scripts/llm.md)
- `styles/`: CSS tokens and global styles, see [styles/llm.md](styles/llm.md)
