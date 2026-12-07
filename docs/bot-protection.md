# Bot protection (keeping bots from using up the free tiers)

Rule above all: customers on phones, Google, Bing and the AI crawlers that robots.txt invites are never blocked. Everything here is free-plan only.

Three layers, cheapest first. A request stopped by an earlier layer costs nothing in the later ones.

## 1. Cloudflare zone (raghavmotors.in), before the Worker runs

Only works once the site is served on raghavmotors.in. On the workers.dev preview, layers 2 and 3 still apply.

| Setting | Value | Why |
|---|---|---|
| Bot Fight Mode | On | Challenges traffic Cloudflare is sure is automated. Verified bots (Googlebot, Bingbot, GPTBot, ClaudeBot, PerplexityBot, WhatsApp/Facebook previews) pass. |
| Browser Integrity Check | On (default) | Drops requests with forged or missing browser headers. |
| Security level | Medium (default) | |
| AI crawler blocking, managed robots.txt | Off (keep) | The shop wants to be named in AI answers (SEO plan). |
| WAF custom rule "Block scanners and scraper tools" | Block | Same lists as the Worker shield below, so these never even reach the Worker. Expression below. |
| Rate limiting rule "Search and API flood" | 40 requests / 10 s per IP on `/api/*` and `/search`, block 10 s, verified bots excluded | Free plan allows one rule, 10 s period. |

Custom rule expression:

```
(not cf.client.bot and http.request.uri.path ne "/robots.txt" and (
  http.user_agent eq ""
  or lower(http.user_agent) contains "python-requests" or lower(http.user_agent) contains "python-urllib"
  or lower(http.user_agent) contains "scrapy" or lower(http.user_agent) contains "go-http-client"
  or lower(http.user_agent) contains "aiohttp" or lower(http.user_agent) contains "libwww-perl"
  or lower(http.user_agent) contains "ahrefsbot" or lower(http.user_agent) contains "semrushbot"
  or lower(http.user_agent) contains "mj12bot" or lower(http.user_agent) contains "dotbot"
  or lower(http.user_agent) contains "petalbot" or lower(http.user_agent) contains "bytespider"
  or lower(http.user_agent) contains "nikto" or lower(http.user_agent) contains "sqlmap"
))
or starts_with(lower(http.request.uri.path), "/wp-")
or ends_with(lower(http.request.uri.path), ".php")
or starts_with(http.request.uri.path, "/.env")
or starts_with(http.request.uri.path, "/.git")
or starts_with(lower(http.request.uri.path), "/xmlrpc")
or starts_with(lower(http.request.uri.path), "/phpmyadmin")
```

At launch, also consider turning off the workers.dev address (wrangler.jsonc `"workers_dev": false`) so bots cannot go around layer 1. Layers 2 and 3 protect it either way.

## 2. Worker bot shield (src/lib/security/shield.ts, called first in src/worker.ts)

Runs before Astro, the edge page cache and Supabase. Static files (photos, fonts, /_astro) never reach the Worker and are free.

- Scanner paths (`/wp-admin`, `/.env`, `*.php` ...): tiny 404, nothing rendered.
- No User-Agent, scraping libraries, heavy SEO crawlers (Ahrefs, Semrush, MJ12, DotBot, Petal, Bytespider): 403. robots.txt stays readable. curl and wget are allowed (the team uses them) but counted.
- Rate limits per visitor (IPv4 address, or the IPv6 /64), with the free Workers rate-limit bindings in wrangler.jsonc:

| Binding | Covers | Limit |
|---|---|---|
| RL_LEAD | POST /api/lead | 10 a minute |
| RL_SEARCH | /api/search, /search | 120 a minute |
| RL_PAGE | everything else the Worker answers | 240 a minute |
| RL_CRAWL | the same, for a search/AI crawler User-Agent | 900 a minute |

Over the limit: 429 with Retry-After: 60. Counts are per Cloudflare location and approximate (fine for stopping floods). A missing or failing binding lets requests through, so the shield can never take the site down.

Checked locally with `npm run preview` (7 Dec 2026): phone and desktop pages and type-ahead normal; Googlebot, WhatsApp and Facebook previews and curl get 200; python-requests, AhrefsBot and an empty User-Agent get 403; `/wp-login.php` and `/.env` get 404; the 121st search in a minute, the 241st page and the 11th lead post from one address get 429; rotating IPv6 addresses inside one /64 is counted as one visitor; another address is unaffected.

## 3. Supabase (database side)

The anon key is public, so the database protects itself:

- Leads: lead gate (only /api/lead can save once `require_gate` is on), Turnstile, and the flood guard (5 per number or email, 60 real + 30 suspect per 10 minutes). See docs/spam-protection.md.
- Customer photos: 5 per enquiry, 100 an hour from everyone, bucket stops at 300 MB.
- WhatsApp/Call tap counts: at most 120 kept a minute from everyone (migration 20261207000100_tap_flood_guard.sql). Before this, a bot could fill the 500 MB database.
- Catalogue reads: the public site reads the bundled catalogue, not Supabase, so a page flood costs Supabase nothing.

## Status (7 Dec 2026, switched on with garv's OK)

- Worker shield live on the preview: python-requests gets 403, /wp-login.php 404, Googlebot 200; from one browser the 121st search in a minute got 429.
- Database: tap flood guard applied (trigger enquiry_taps_flood_guard, recorded in schema_migrations).
- raghavmotors.in: Bot Fight Mode on, custom rule "Block scanners and scraper tools" and rate limiting rule "Search and API flood" deployed. AI crawler blocking stays off. These act once the domain serves the site.
- Still at launch: `set_lead_gate(..., true)`; consider `"workers_dev": false`.
