# Caching and free-tier budget

How the site stays fast and inside the free plans (Cloudflare Workers + static assets, Supabase).
Last reviewed 7 Dec 2026.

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
2. **Edge page cache** (`src/middleware.ts`, Cache API, custom domain only): public GET pages,
   `/api/search` and `/api/cars` are stored per Cloudflare location for a day, keyed by URL + site
   version. Tracking parameters (utm_*, fbclid, gclid...) are dropped from the key. A deploy or an
   admin save changes the version, so old copies are never served again; no purge needed.
3. **Browser**:
   - HTML: `max-age=0, must-revalidate` + `ETag = site version`. A return visit sends the ETag and
     gets a body-less 304 without rendering. Pages are never served stale, so the shop's edits show
     at once.
   - `/api/search`: 5 minutes; `/api/cars`: 1 hour (and localStorage per site version). Typing the
     same search again, or the filter sheet on the next page, makes no request.
   - No cookies are set on public pages (cookies would make pages uncacheable).
4. **Site version** (`src/lib/cache/version.ts`): `<build id>.<catalogue version>`. The catalogue
   version is a one-row Supabase RPC, kept 30 s per isolate and shared per Cloudflare location for
   20 s through the Cache API (`src/lib/cache/shared.ts`), so new isolates do not each call Supabase.
5. **Admin overlay** (`src/lib/data/overlay-fetch.ts`): fetched only when the version changes, and
   shared per location by version through the same Cache API store.

## On workers.dev

The Cache API does nothing on `*.workers.dev`: every page view renders (CPU) and new isolates call
Supabase. That is fine for a preview. The real domain gets every layer above.

## Rules for new work

- Never set a cookie on a public page; never add `no-store` to a public route.
- New folder in `public/`: add a Cache-Control rule to `public/_headers` (name files by content if
  they are cached `immutable`).
- New public route that reads Supabase per request: read through the site version (as the overlay
  does) instead of calling Supabase on every view.
- Do not turn on Cloudflare zone features that rewrite HTML (Email Obfuscation, Automatic HTTPS
  Rewrites): they strip the ETag.
