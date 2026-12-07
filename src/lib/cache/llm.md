# src/lib/cache

Defines the "site version", the value every cache (Cloudflare edge copy, browser ETag, the car list in localStorage) is keyed on, and a small per-location shared store so Worker isolates do not each ask Supabase.

## Files
- `version.ts`: exports `BUILD_ID` (from the build-time define `__BUILD_ID__`, else `'dev'`), `catalogueVersion(defer?)` and `siteVersion(defer?, origin?)` (origin is passed on to `setSharedOrigin`), type `Defer`. `siteVersion()` returns `<build id>` or `<build id>.<catalogue version>`. The catalogue version is the result of the Supabase RPC `get_site_version()`, raised by a DB trigger on every admin save. Used by: `middleware.ts` (cache keys, ETag), `lib/data/overlay-fetch.ts` (`catalogueVersion`).
- `shared.ts`: tiny shared store over the Cloudflare Cache API (`caches.default`) for values every isolate in one location needs. `setSharedOrigin(origin)` (called once per request through `siteVersion`), `sharedGet(name)` (string or null), `sharedPut(name, body, ttlSeconds)` (returns a promise so callers can `waitUntil` it). Keys are `<origin>/__rm-cache/<name>`. Used by `version.ts` (key `site-version`, 20 s) and `lib/data/overlay-fetch.ts` (key `overlay-<version>`, 24 h). On `*.workers.dev` and `astro dev` the Cache API is a no-op, so every read misses and callers fall back to Supabase. Never throws.

- `swr.ts`: pure, no I/O. `decide(stored, currentVersion, now)` returns `fresh | newer | stale | miss` for the edge copy found for a URL (see docs/caching.md "Stale-while-revalidate"); `buildOf(version)`, `staleType(contentType)`, `MAX_STALE_MS` (24 h), class `RefreshGuard` (one background re-render per URL per isolate, 30 s back-off after a failed one). Used by `middleware.ts`; tested by `scripts/test-swr.mjs`.

## How it fits together
The version is checked at most every 30 s per Worker isolate (`FRESH_MS`). A stale check first reads the copy another isolate in the same Cloudflare location stored in the last 20 s (`shared.ts`) and only calls the RPC (1.5 s timeout) when there is none, then stores the answer for others, and only while requests arrive (an idle site makes no calls). Once a good value exists, a stale check answers with the old value and refreshes through the request's `waitUntil` (`defer`). With no good value yet, it waits once; if that fails it uses a one-minute bucket `t<minute>` so cached pages live about a minute at most. Without Supabase config the version is the build id alone.

## Gotchas and rules
- No promise is shared between requests on purpose: workerd cancels continuations of a finished request, so each request that finds the value stale does its own small fetch.
- A version starting with `t` means "RPC not answered yet"; `overlay-fetch.ts` relies on that to keep its current overlay.
- Version format matters to `swr.ts`: build ids contain no dot, the catalogue part comes after the first dot. Do not put a dot into `BUILD_ID`.
- An admin save is visible after at most about 50 s plus one request (20 s shared copy plus 30 s in the isolate).
