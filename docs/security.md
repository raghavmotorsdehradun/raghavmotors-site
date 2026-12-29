# Security review (pre-launch, 7 Dec 2026)

Scope: every Worker route, the lead path, uploads, the admin (admin.raghavmotors.in + Supabase Auth),
RLS and grants on the live database, headers/CSP, secrets, dependencies and the bot shield
(docs/bot-protection.md). Database checks were read-only; nothing live was changed by this review.

## What was checked and found sound
- **Supabase Auth**: sign-ups are disabled (`/auth/v1/settings` says `disable_signup: true`), only email
  login, no anonymous users. Admin rights come from `admin_users` via `is_admin()`.
- **RLS**: on for every table. Anon can read only public catalogue tables and `shop_settings` (shop name,
  phone, address, labels: all public). Leads (`enquiries`, `admin_leads`, `admin_enquiry_list`), stock and
  private prices (`shop_stock`), history, replies: admin only. The three admin views are
  `security_invoker`, so RLS applies through them. `site_overlay()` never reads `shop_stock`, so cost and
  sell prices cannot reach the public site.
- **Storage**: `product-images` / `site-images` public, admin-only writes, 400/600 KB limits, image types
  only. `enquiry-photos` private; visitors may upload only `<enquiry id>/<1-5>.webp|jpg` for an enquiry
  made in the last hour, max 5 per enquiry, 100 an hour, 300 MB total.
- **/img proxy**: two buckets only, path whitelist, no `..`, image content types only, SVG served with a
  sandbox CSP.
- **/api/lead**: JSON only, 8 KB cap read without buffering, foreign Origin refused (now also
  `Sec-Fetch-Site: cross-site`), honeypot, Turnstile (bad token dropped, missing token kept as suspect),
  field whitelist and length limits, DB flood guard per phone/email/global.
- **Admin XSS surface**: leads render through Preact (escaped); map links go through `safeMapUrl`; CSV
  export neutralises formula cells. No `set:html` / `innerHTML` with visitor or shop data on public pages
  (JSON-LD escapes `<`).
- **Headers**: CSP, HSTS, nosniff, DENY framing, COOP, Permissions-Policy on Worker responses and the
  same set in `public/_headers` for static files (admin included). One difference: Cloudflare's visitor
  counter script is allowed on Worker pages only (garv, 28 Dec 2026), never in the admin; PostHog's event hosts likewise (`docs/analytics.md`). Admin is `no-store` + noindex.
- **Secrets**: only public values in `.env.production` (site URL, Turnstile site key, Supabase URL and
  publishable key). Turnstile secret and lead-gate secret are Worker secrets. No keys in the repo.
- **Dev routes**: `/dev/*` answer 404 in every build.

## Changed on this branch
1. **Bot shield**: the higher crawler rate limit (900/min) is now given only when a crawler User-Agent
   comes from that company's own network (`request.cf.asn`: Google, Microsoft, Apple, Yandex, Meta, X,
   LinkedIn, Telegram). Anyone can type "Googlebot"; a fake one now gets the normal visitor limit
   (240/min). Real crawlers are never blocked either way.
2. **/api/lead**: refuses requests a browser marks `Sec-Fetch-Site: cross-site`.
3. **/api/admin/base.json**: `X-Robots-Tag: noindex`.
4. **Migration `20261207000200_security_hardening.sql`** (NOT applied; needs garv's OK):
   lead gate ON (only if a gate hash is stored) and EXECUTE revoked on trigger functions.

## Open items, in order of value
1. **Lead gate is OFF on the live DB** (`require_gate = false`). Anyone with the public key can insert
   leads straight into `enquiries` (bypassing Turnstile and the Worker), marked as clean, and can fill
   the 10-minute flood cap so real leads are refused. Fix: send one test lead through the site,
   confirm it arrives, delete it, then apply the migration above.
2. **Dependencies**: `npm audit --omit=dev` lists Astro 5.x advisories (fixed only in Astro 7) and
   wrangler/miniflare/sharp ones (build tools, not in the Worker). Checked against this site: no
   `define:vars` with visitor data, no server islands, no view transitions, image service is
   passthrough, 404 is server-rendered. Practical exposure is low, but plan an Astro 7 + adapter 14
   upgrade soon after launch as its own task (breaking changes, full re-test).
3. **Admin accounts**: turn on Supabase TOTP two-factor for the two admin logins (free); keep strong
   passwords (Leaked-password protection needs the Pro plan). Check Auth > minimum password length
   is at least 10.
4. **At launch on raghavmotors.in**: add `includeSubDomains` to HSTS once every DNS record is proxied
   over HTTPS; consider `workers_dev: false` so the preview copy is not a second public door.
5. **CSP `script-src 'unsafe-inline'`**: needed for Astro's inline scripts on cached pages. Hash-based
   CSP (Astro's CSP feature) would remove it; worth doing with the Astro upgrade.
6. `/api/admin/base.json` returns the whole public catalogue in one 3.4 MB response. Public data,
   rate-limited per visitor; could be limited to the admin host if catalogue scraping becomes a worry.
