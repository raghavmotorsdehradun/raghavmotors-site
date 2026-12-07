# workers/weekly-job/

Cloudflare cron Worker `raghavmotors-weekly-job`. Keeps the free Supabase project from pausing, purges old deleted data and orphan photos, deletes customer photos after 90 days and checks storage size. Plain `fetch` to Supabase REST and Storage, no supabase-js. Not deployed yet (see README "Deploy later").

## Files
- `src/index.ts`: everything. Exports `runJob(env, deps, only)` (runs the steps, isolates failures, logs one JSON summary line), the default `scheduled` and `fetch` handlers (fetch always answers 404), `Env` type, constants (`BUCKET`, `PREFIX`, `DELETE_BATCH`, `MAX_*`, `MAX_SUBREQUESTS` = 25, `SUBREQUEST_GUARD` = 45, `KEEP_ALIVE_CRON`), `emailEnabled`. Internal: `makeClient` (adds `apikey`, plus `Authorization: Bearer` only for JWT keys; counts calls; 25 s timeout), `keepAlive`, `purge` (RPC `purge_old_data` then deletes returned files under `products/`), `orphans` (RPC `find_orphan_files`), `enquiryPhotos` (RPC `find_expired_enquiry_photos`, private bucket `enquiry-photos`, only names shaped `<uuid>/<file>`), `storage` (RPC `storage_used_bytes`, warns above `STORAGE_WARN_MB`, optional email), `deleteObjects` (batches of 100).
- `src/cloudflare-email.d.ts`: type shim for the `cloudflare:email` module.
- `test/job.test.ts`: vitest with mocked fetch: happy path, key headers, subrequest budget (worst case 25), each step's caps and failure handling, failure isolation, storage thresholds, email off by default.
- `wrangler.toml`: name, `workers_dev = false`, crons `30 21 * * 6` (Sunday 03:00 IST full job) and `30 21 * * 2` (Wednesday keep-alive only), vars `SUPABASE_URL` (empty placeholder), `STORAGE_WARN_MB` (800), `ALERT_EMAIL_ENABLED` ("false").
- `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`: scripts `test`, `typecheck`, `dev`, `build:check`, `secret:set`, `deploy`.
- `README.md`: steps, subrequest table, deploy checklist, email option, key formats.

## How it fits together
Cron triggers `scheduled`: second cron means keep-alive only, otherwise all steps in order keepAlive, purge, orphans, enquiryPhotos, storage. Each step is independent; if any fails the run throws at the end so Cloudflare marks it failed. Database functions it calls are in `supabase/migrations` (`purge_old_data`, `find_orphan_files`, `find_expired_enquiry_photos`, `storage_used_bytes`). Env: `SUPABASE_URL`, secret `SUPABASE_SERVICE_ROLE_KEY` (legacy JWT or `sb_secret_...`, never in the repo), `STORAGE_WARN_MB`, optional `ALERT_EMAIL_ENABLED`, `ALERT_EMAIL`, `ALERT_FROM`, binding `SEND_EMAIL`.

## Gotchas and rules
- Free plan limit is 50 subrequests per run; keep step call counts fixed (nothing may list or page the catalogue). The test enforces 25.
- Always use the npm scripts or `-c wrangler.toml`: the repo root has another `wrangler.jsonc` that wrangler may pick up.
- `npm run dev` then `/__scheduled` uses the real key and really deletes.
- Never delete outside `products/` (product bucket) or non-uuid names (enquiry bucket).
- 1 MB = 1,000,000 bytes everywhere.

## Subfolders
- `src/`, `test/`: described above (see src/llm.md, test/llm.md).
