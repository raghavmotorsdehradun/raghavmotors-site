# scripts/local-backend/

Parts of the local backend started by `scripts/local-backend.sh`: Postgres 16 (real migrations and seed) behind real PostgREST, plus a Node gateway on `127.0.0.1:54321` that fakes auth and storage. Lets the site and admin run real supabase-js code under real RLS with no Supabase project. LOCAL ONLY. Full details in `README.md`.

## Files
- `../local-backend.sh`: command `start|stop|reset|status|env|smoke|logs`. Generates secrets into gitignored `.local-backend/` (override with `LB_DIR`, `LB_PG_PORT`, `LB_REST_PORT`, `LB_API_PORT`, `LB_PG_ROOT`), downloads a checksum-verified PostgREST v12.2.3, loads the stand-in, migrations, `local-users.sql` and `supabase/seed.sql`. `env` prints `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` and local test logins.
- `proxy.mjs`: gateway (node:http only). `/rest/v1` forwards to PostgREST; `/auth/v1` is a stub (password and refresh token grants, user, logout, settings; everything else 501); `/storage/v1` is a minimal on-disk implementation (public buckets, placeholder SVG for missing files, private `enquiry-photos` decided by the real `storage.objects` policies run in Postgres as the caller's role). CORS only for localhost origins.
- `jwt.mjs`: HS256 JWT sign/verify (`sign`, `verify`, `tokenFor`, `USERS`); CLI `node jwt.mjs <secretsFile> anon|service|admin|visitor [ttl]`.
- `local-users.sql`: two fixed users, `admin@local.test` (in `admin_users`) and `visitor@local.test`. Passwords are random per machine, checked by the Node stub.
- `smoke.mjs`: end-to-end test using the repo's `@supabase/supabase-js` (taps, duplicate product, upload, enquiries with photos); cleans up after itself.
- `README.md`: commands, shared vs private instance, env values, what is real and what is stubbed.

## Gotchas and rules
- Never expose it beyond 127.0.0.1; the tokens are not real secrets but the stub auth is not GoTrue.
- `reset` and `stop` affect everyone using the shared instance; use a private instance (`LB_*` variables) for experiments.
- Needs Postgres 16 binaries (`/usr/lib/postgresql/16/bin` or `RM_PG_BIN`).
