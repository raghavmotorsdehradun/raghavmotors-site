# Weekly job (Cloudflare Worker, cron)

Runs every Sunday 03:00 IST (`30 21 * * 6` UTC); a keep-alive ping alone also runs every Wednesday 03:00 IST (`30 21 * * 2` UTC), so Supabase never sits idle long enough to pause. Plain `fetch` against Supabase, no supabase-js. Spec: `database/storage.md`, "Weekly job".

Steps (each independent; if one fails the rest still run and the run is marked failed):

1. **Keep-alive**: reads one `shop_settings` row so the free project is not paused.
2. **Purge**: calls `purge_old_data()` (products deleted over 30 days ago, taps over 400 days) and deletes the returned photo files from `product-images`, 100 per request, at most 1,000 files per run. Rows are already gone, so any file left over (cap reached, or a failed delete) is picked up by step 3 next week.
3. **Orphans**: one call to `find_orphan_files(500)`. The database returns files in `product-images` under `products/` whose created and updated times are both known and older than 24 hours, and which no `product_images` row names (`path_full` or `path_thumb`). The Worker deletes them (at most 500 per run) and never deletes a path outside `products/`. If the lookup fails or answers with anything that is not a list of paths, nothing is deleted.
4. **Customer photos (90-day retention)**: one call to `find_expired_enquiry_photos(500)`. The database returns files in the private `enquiry-photos` bucket whose enquiry is over 90 days old or has been deleted (file over an hour old). The Worker deletes them (at most 500 per run, 100 per call) and never deletes a name that is not `<enquiry uuid>/<file>`. Enquiry rows are kept. If the lookup fails, nothing is deleted.
5. **Storage check**: calls `storage_used_bytes()` (sum of `product_images.bytes` plus enquiry photo file sizes). Above `STORAGE_WARN_MB` (default 800; **1 MB = 1,000,000 bytes**, same as the admin meter) it logs a warning. **Log only by default**; see "Optional email".

### Subrequest budget

Cloudflare's free plan allows 50 subrequests per run. Nothing is listed or paged, so the count does not grow with the catalogue:

| Step | Calls |
|---|---|
| Keep-alive | 1 |
| Purge RPC + deletes (1,000 files max, 100 per call) | 1 + 10 |
| Orphan RPC + deletes (500 files max) | 1 + 5 |
| Enquiry-photo RPC + deletes (500 files max) | 1 + 5 |
| Storage RPC | 1 |
| **Worst case** | **25** |

The "worst case" test checks this (12,000 purge paths, 3,000 orphans and 4,000 expired customer photos give 25 calls). Customer photos beyond 500 in a week wait for the next run. A guard in the client refuses a 46th call anyway.

One JSON summary line is logged per run. `fetch()` always answers 404: there is no public trigger.

## Develop

```
cd workers/weekly-job
npm install
npm test             # vitest, mocked fetch, no network (which files count as orphans or expired is tested in supabase/tests/sql/19_review_fixes.sql and 20_enquiries.sql)
npx tsc --noEmit
npm run build:check  # wrangler dry-run bundle, uploads nothing
```

**Always go through the npm scripts (or pass `-c wrangler.toml`).** The repo root has the site's `wrangler.jsonc` (the website Worker), and wrangler 4.169 picked that one up even from inside this folder. A bare `npx wrangler deploy` or `npx wrangler secret put` here can act on the wrong project.

## Deploy later (not done yet)

1. Set `SUPABASE_URL` in `wrangler.toml` (`https://<project-ref>.supabase.co`).
2. `npx wrangler login`
3. `npm run secret:set` (paste the Supabase **secret** key when asked; it never goes in the repo).
4. `npm run deploy`
5. Test: `npm run dev`, then open `http://localhost:8787/__scheduled`. Careful: that run uses the real key and really deletes.

## Optional email (off)

Off by default and not configured: the warning is only logged (Workers > the Worker > Logs). To switch it on later, all four are needed: a `send_email` binding named `SEND_EMAIL` in `wrangler.toml` (needs Cloudflare Email Routing on a domain you own), `ALERT_EMAIL` (a verified destination address), `ALERT_FROM` (a sender on that domain) and `ALERT_EMAIL_ENABLED = "true"`.

## Keys

Accepts either the legacy `service_role` JWT or a new `sb_secret_...` key. The key is always sent as `apikey`; `Authorization: Bearer` is added only when it is a JWT (two dots). Supabase's API keys doc says to send secret keys in `apikey`, not as Bearer.
