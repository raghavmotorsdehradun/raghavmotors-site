# Spam protection (Cloudflare Turnstile + lead gate)

Rule above all: it never stops or delays WhatsApp, and visitors never see a puzzle in normal use.

## How a lead travels
1. The first time anything on a form page (or the lead sheet) gets focus, `src/lib/turnstile.ts` loads Cloudflare's script and runs ONE invisible check (`appearance: interaction-only`). Nothing loads on page load.
2. `saveEnquiry()` takes the finished token (single use; a fresh check starts at once) and posts the lead plus `token` and an empty `hp` honeypot to `POST /api/lead` (`src/pages/api/lead.ts`).
3. The route (Worker): rejects bodies over 8 KB or not JSON; drops a filled honeypot (204); verifies the token with Cloudflare (2 s limit); then saves through the database function `submit_enquiry(payload, gate)` with `LEAD_GATE_SECRET`.
4. Outcomes with Turnstile configured:

| Situation | Result |
|---|---|
| Token verified | saved normally |
| Cloudflare says the token is invalid | dropped (204, one log line) |
| No token (script blocked), token used/expired, Cloudflare down or slow | saved with `suspect = true` |
| Honeypot filled | dropped (204) |

Without `TURNSTILE_SECRET` leads are saved normally (suspect stays false). Without `LEAD_GATE_SECRET` the route falls back to a plain visitor insert, as before this change. A blocked script gives `null` within milliseconds, so WhatsApp opens at once either way.

## Turning it on (the project lead, once)
1. Cloudflare dashboard > Turnstile > add a widget for the site's domain (and the workers.dev preview host). Mode: Managed. Copy the site key and secret key.
2. `PUBLIC_TURNSTILE_SITE_KEY=<site key>` in `.env.production` (public). Rebuild.
3. Worker secrets (never in the repo): `wrangler secret put TURNSTILE_SECRET`, and `wrangler secret put LEAD_GATE_SECRET` (any random string of 16+ characters, e.g. `openssl rand -base64 32`).
4. Database, SQL editor, after migration `20261202000300_lead_gate.sql` has run and the secrets are live:
   `select public.set_lead_gate('<same LEAD_GATE_SECRET>', true);`
   From then on a direct insert from a browser is refused; only `/api/lead` can save. To switch off again: `select public.set_lead_gate('<secret>', false);`
5. Cloudflare's documented test values (always pass / always fail) work for trials: site key `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA` (pass) or `2x0000000000000000000000000000000AA` (fail).

Do step 4 last: with it on and the Worker secrets missing, no lead can be saved (WhatsApp still opens).

## Admin
`enquiries.suspect` and the `suspect` column of `admin_enquiry_list` / `admin_leads` (a person is suspect only if all their enquiries are). The admin shows and counts every lead, marked or not (garv, 23 Dec 2026: hiding them hid real leads). Only "Most asked" (`admin_most_asked` in the database) still leaves marked ones out.

## Local testing
`TURNSTILE_VERIFY_URL` (server env only) points the route at a stand-in for Cloudflare's siteverify; leave it unset in production.
