# Caching and free-tier budget

How the site stays fast and inside the free plans (Cloudflare Workers + static assets, Supabase).
Last reviewed 7 Dec 2026 (stale-while-revalidate added).

## Free limits that matter (Cloudflare docs, read 7 Dec 2026)

| Limit | Free plan | Where we stand (7 Dec 2026) |
|---|---|---|
| Worker requests | 100,000 / day | ~2,400 / day on the preview (mostly tests and bots) |
| Worker CPU | 10 ms per request | median 9-15 ms on workers.dev, where nothing is edge-cached; 0 "exceeded CPU" errors |
| Worker startup | 1 s | catalogue load ~160-190 ms locally (checked on every build) |
| Static asset requests | free and unlimited | photos, fonts, scripts, drawings never run the Worker |
| Static files per version | 20,000 | 6,537 (5,511 product photos) |
| Worker size | 64 MiB uncompressed | 8 MB |
| Workers Builds | 3,000 min / month, 1 at a time | ~1 min per build; busiest day 51 min |
| Supabase egress | 5 GB / month | public site: a few KB per version change per location |

`npm run build` runs `scripts/check-assets.mjs`, which fails on a hard limit and warns on startup
time, file count, and public folders with no browser cache rule.

## Layers

1. **Static files** (`dist/`, served before the Worker, free): cache rules in `public/_headers`.
   Hashed build files and product photos are cached a year (`immutable`); fonts, drawings, logos
   30 days or 7 days. Every top-level folder in `public/` needs a rule there, or phones re-check
   each file on every page view (the build warns).
2. **Edge page cache** (`src/middleware.ts`, `src/lib/cache/swr.ts`, Cache API, custom domain only):
   public GET pages, `/api/search` and `/api/cars` are stored per Cloudflare location for a day, ONE
   entry per host + URL. The entry records the site version it was rendered at. Tracking parameters
   (utm_*, fbclid, gclid...) are dropped from the key. Same version: served. Older version of the
   same build (admin save): served stale at once and re-rendered in the background. Different build
   (deploy): rendered, never served stale. No purge needed. Details in "Stale-while-revalidate" below.
3. **Browser**:
   - HTML: `max-age=0, must-revalidate` + `ETag = site version`. A return visit sends the ETag and
     gets a body-less 304 without rendering. A stale page carries the ETag of the OLD version it was
     rendered at and is never answered with a 304 to it, so a browser cannot be pinned to it.
   - `/api/search`: 5 minutes; `/api/cars`: 1 hour (and localStorage per site version). Typing the
     same search again, or the filter sheet on the next page, makes no request.
   - No cookies are set on public pages (cookies would make pages uncacheable).
4. **Site version** (`src/lib/cache/version.ts`): `<build id>.<catalogue version>`. The catalogue
   version is a one-row Supabase RPC, kept 30 s per isolate and shared per Cloudflare location for
   20 s through the Cache API (`src/lib/cache/shared.ts`), so new isolates do not each call Supabase.
5. **Admin overlay** (`src/lib/data/overlay-fetch.ts`): fetched only when the version changes, and
   shared per location by version through the same Cache API store.

## What a cold hit costs, and what we changed (7 Dec 2026)

Measured on the live site on 7 Dec 2026: a page already in the edge cache answers in 0.3-0.4 s; the
first uncached hit took 2.4 s (home), 1.3 s (/brands), 0.9 s (/cars), 0.6-0.7 s (others). The old
cache key contained the site version, so every deploy AND every save in the admin panel made every
page cold in every location. The steps of a cold hit, in order:

1. **Isolate start** (only when no warm isolate is near): load the Worker module and parse/index the
   3.4 MB catalogue. Measured locally: 145-205 ms (`check-assets` prints it on every build; a CPU
   profile: GC 48 ms, compiling the module 42 ms, building product objects 31 ms, text normalising 19 ms,
   JSON.parse itself only 16-26 ms). The request that triggers the start waits for it.
2. **Version check**: `siteVersion()` reads the location's shared copy (one cache.match) and, if none,
   calls Supabase RPC `get_site_version` (timeout 1.5 s). A warm isolate answers with its last value and
   refreshes in `waitUntil`; a cold isolate waits.
3. **Edge cache lookup**: one `cache.match`, about 1 ms warm.
4. **Overlay**: first render after a version change needs the shop's changes: shared copy by version, else
   RPC `site_overlay` (timeout 1.5 s), then `applyOverlay` rebuilds the catalogue indexes.
5. **Render** (8-25 ms of CPU locally once warm, up to ~100 ms for the very first render of a route in
   an isolate), then `cache.put`.

Honest limits of the measurement: locally (wrangler dev, no Supabase, no network) only the shape is
visible: warm hit 3-6 ms, stale answer the same, cold render 8-100 ms. The seconds seen in production come
from steps 1, 2 and 4 (cold start, two Supabase round trips from a Cloudflare data centre) which a laptop
cannot reproduce; their share in production is NOT measured, only reasoned. Real numbers need
Workers observability or `Server-Timing` on the live site.

### Stale-while-revalidate across versions

Design: ONE edge entry per host + URL (version no longer in the key). The stored copy has two internal
headers, `X-Rm-Version` (site version at render) and `X-Rm-Stored-At`. The warm path is unchanged: one
`cache.match`, then a pure decision (`decide()` in `src/lib/cache/swr.ts`):

| Stored copy | Verdict | What happens |
|---|---|---|
| same version | fresh | served, `X-Edge-Cache: HIT` |
| later version than this isolate knows (its 30 s check lags) | newer | served as HIT, never overwritten by an older render |
| same build, older catalogue version, 200, HTML/XML/plain text, at most 24 h old | stale | served at once with `X-Edge-Cache: STALE` and its own (old) ETag; one background re-render (`waitUntil`) stores the new copy |
| different build (deploy), older than 24 h, 301/308/404, JSON, no headers | miss | rendered as before, `MISS` |

Why one key with a stored version instead of "latest" + versioned keys: the Cache API cannot list keys
or match by prefix, so a second key would cost a second `cache.match` on every miss and a second `put`
on every store. With one key, a hit is one operation (as before), a store is one `put`, and a stale
answer is a hit that the version check downgrades.

Rules that keep it safe:
- **Deploys never serve stale.** A page from the previous deploy points at old hashed `/_astro/*` files
  that belong to a previous static-assets deployment. The build part of the version (before the first
  dot) must be identical.
- **Bound**: never older than 24 h (`MAX_STALE_MS`), which is also the copy's TTL.
- **Dedupe**: `RefreshGuard` allows one background render per URL per isolate; a failed refresh
  (error page, no-store) blocks retries for 30 s so a broken page is not rendered on every view. Different
  isolates may each start one render (cheap: they render, put and finish), there is no cross-isolate lock
  because every lock would cost cache operations on the warm path.
- **ETag**: a stale response keeps the old version's ETag and is answered 200 even when the browser sends
  that ETag. A browser that already has the CURRENT version still gets 304. After the refresh the old ETag
  no longer matches and the browser gets the new page.
- **Hosts**: the key contains the request's origin, so admin, articles, preview and www hosts never share
  copies; X-Robots-Tag noindex is added after the cache for every non-indexable host.
- **Browser header**: stale pages keep `max-age=0, must-revalidate`.

What the shop owner sees after an admin save: the version check runs at most every 30 s per isolate
(and a shared copy lasts 20 s), so within about 50 s the next view sees the new version. That view gets the
old page (STALE) and starts the re-render; the view after it (usually a second or two later) gets the new page. So the owner
needs up to three reloads after a save (1: version check, 2: stale plus refresh, 3: fresh), against two
before this change, in exchange for no visitor ever waiting on a cold render after a save.

Not covered: after a **deploy** the first visitor per page and location still renders cold. That is what
`scripts/warm-cache.mjs` is for.

### Warming the cache after a deploy (optional)

`node scripts/warm-cache.mjs https://raghavmotors.in` reads `/sitemap.xml` and the sitemaps it lists,
orders the URLs by importance (home, categories, cars, brands, jump start, services, delivery, then the
pages sitemap, categories, car makes then models, brands, guides, parts), and requests the first 150 at 2
requests a second with the User-Agent `raghavmotors-cache-warmer/1.0`. Options: `--n`, `--rps` (at most
3), `--dry-run`, `--include-other-hosts`. It prints status, time and the `X-Edge-Cache` state of each
request and a summary, and stops at the first 403 or 429 without retrying. 2 a second is 120 a minute,
under the bot shield's 240 page requests a minute per visitor (`RL_PAGE`); the script has no bypass.
Cloudflare's own Bot Fight Mode could still challenge a script from some networks: then it stops.

Important: the Cache API is per Cloudflare data centre. A warm-up warms only the location nearest to where the
script runs. It helps visitors in India only when run from India (for example the owner's MacBook after
a deploy). Visitors served by other locations still get a cold first view. Running it is optional.
150 requests are 150 Worker requests, a trivial part of the 100,000 a day.

### Testing

- `node --experimental-strip-types scripts/test-swr.mjs`: unit tests of the decision and the refresh guard.
- `scripts/test-swr-e2e.mjs`: end to end against a local `wrangler dev` of the built Worker (cold, warm,
  version change, stale, ETag, dedupe, deploy, 404, JSON, sitemap and robots, hosts, POST, /admin). The
  version change is simulated by a test hook that exists only when the Worker is started with
  `--var RM_CACHE_TEST:1` (request headers `X-Rm-Test-Bump`, `X-Rm-Test-Build`; extra `Server-Timing` and
  `X-Rm-Test-Refreshes` response headers). The variable is not in `wrangler.jsonc`, so production never has it.
  Build with an empty `PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY` to keep the local run off the real
  Supabase (`.env.production` is read by `npm run build`).

## On workers.dev

The Cache API does nothing on `*.workers.dev`: every page view renders (CPU) and new isolates call
Supabase. That is fine for a preview. The real domain gets every layer above.

## Rules for new work

- Never set a cookie on a public page; never add `no-store` to a public route.
- New folder in `public/`: add a Cache-Control rule to `public/_headers` (name files by content if
  they are cached `immutable`).
- New public route that reads Supabase per request: read through the site version (as the overlay
  does) instead of calling Supabase on every view.
- A new response type that must never be served stale (anything that is not HTML, XML or plain text) is
  already excluded by `staleType()`; a new stale-able route needs nothing. Never add a header to a cached
  copy without deleting it from the response in `middleware.ts` (the X-Rm-* ones are stripped).
- Do not turn on Cloudflare zone features that rewrite HTML (Email Obfuscation, Automatic HTTPS
  Rewrites): they strip the ETag.
