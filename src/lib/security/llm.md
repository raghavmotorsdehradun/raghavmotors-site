# src/lib/security

Request-level protection for the Worker: a bot shield that runs before anything else, and the security response headers.

## Files
- `shield.ts`: `shield(request, env): Promise<Response | null>` (null = let through), `visitorKey(ip)` (IPv4 as is, IPv6 reduced to its /64), `bucketFor(method, path, crawler)`, `verifiedCrawler(ua, asn)`, type `RateLimiter`. Called first in `src/worker.ts`. Checks in order: scanner paths (`/wp-*`, `/.env`, `*.php` ...) get a bare 404; empty User-Agent or a blocked UA (python-requests, scrapy, go-http-client, ahrefsbot, semrushbot, bytespider and others) gets 403 (`/robots.txt` stays open; curl and wget are allowed); then Cloudflare Workers rate-limit bindings per visitor: `RL_LEAD` (POST /api/lead, 10/min), `RL_SEARCH` (/api/search and /search, 120/min), `RL_PAGE` (everything else, 240/min), `RL_CRAWL` (known search/AI crawlers, 900/min, but only when the User-Agent names a crawler AND `request.cf.asn` is in the `CRAWLER_ASN` set of that company's own networks: Google, Microsoft, Apple, Yandex, Meta, X, LinkedIn, Telegram; a crawler name from any other network gets the normal `RL_PAGE` limit, never a block). Over the limit gives 429 with `Retry-After: 60`. A missing binding (dev, tests) or any error lets the request through.
- `headers.ts`: `CONTENT_SECURITY_POLICY`, `PERMISSIONS_POLICY`, `SECURITY_HEADERS` (CSP, nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, COOP, HSTS one year without includeSubDomains) and `securityHeaders(headers)` which sets them (keeps a CSP a response already has, e.g. `/img` SVG sandbox). Used by `middleware.ts`.

## How it fits together
Static files (`/_astro`, fonts, prerendered `/admin`) never reach the Worker, so they get the same headers from `public/_headers`. Keep the `/*` block of that file equal to `SECURITY_HEADERS` by hand, except the visitor counter script (`static.cloudflareinsights.com`), and the PostHog hosts (from `PUBLIC_POSTHOG_HOST`), which only public pages allow.

## Gotchas and rules
- CSP keeps `'unsafe-inline'` for scripts because Astro inlines small scripts and pages are edge-cached (no per-request nonce). `'wasm-unsafe-eval'` is for the admin's WebP encoder and cut-out model. `connect-src` allows only self, `*.supabase.co` (plus a custom Supabase domain taken from `PUBLIC_SUPABASE_URL`) and Turnstile.
- Do not add Googlebot, Bingbot, Applebot, AI crawlers named in robots.txt, or link-preview bots to `BLOCKED_UA`.
- Rate-limit numbers also live in `wrangler.jsonc` ("ratelimits"); change both. Counts are per Cloudflare location and approximate.
