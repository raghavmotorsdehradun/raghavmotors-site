# src/lib/cache

One file that defines the "site version", the value every cache (Cloudflare edge copy, browser ETag, the car list in localStorage) is keyed on.

## Files
- `version.ts`: exports `BUILD_ID` (from the build-time define `__BUILD_ID__`, else `'dev'`), `catalogueVersion(defer?)` and `siteVersion(defer?)`, type `Defer`. `siteVersion()` returns `<build id>` or `<build id>.<catalogue version>`. The catalogue version is the result of the Supabase RPC `get_site_version()`, raised by a DB trigger on every admin save. Used by: `middleware.ts` (cache keys, ETag), `lib/data/overlay-fetch.ts` (`catalogueVersion`).

## How it fits together
The RPC is asked at most every 30 s per Worker isolate (`FRESH_MS`), with a 1.5 s timeout, and only while requests arrive (an idle site makes no calls). Once a good value exists, a stale check answers with the old value and refreshes through the request's `waitUntil` (`defer`). With no good value yet, it waits once; if that fails it uses a one-minute bucket `t<minute>` so cached pages live about a minute at most. Without Supabase config the version is the build id alone.

## Gotchas and rules
- No promise is shared between requests on purpose: workerd cancels continuations of a finished request, so each request that finds the value stale does its own small fetch.
- A version starting with `t` means "RPC not answered yet"; `overlay-fetch.ts` relies on that to keep its current overlay.
- An admin save is visible after at most about 30 s plus one request.
