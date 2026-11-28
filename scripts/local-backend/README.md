# Local backend

A local, Supabase-shaped backend so the site and admin can run real supabase-js
code against the real migrated and seeded database under real RLS, with no
Supabase project. **Local only**: everything binds to 127.0.0.1.

```
supabase-js / browser
        |  http://127.0.0.1:54321   (scripts/local-backend/proxy.mjs, node:http only)
        |-- /rest/v1/*     -> PostgREST v12.2.3 on 127.0.0.1:54322 -> Postgres 16 on 127.0.0.1:54330 (db raghavmotors)
        |-- /auth/v1/*     -> STUB (two fixed users, HS256 tokens)
        '-- /storage/v1/*  -> minimal on-disk implementation (.local-backend/storage/)
```

## Commands

```
scripts/local-backend.sh start    # first run: generates secrets, downloads PostgREST, loads stand-in + migrations + supabase/seed.sql
scripts/local-backend.sh env      # prints the env values (site env + curl test tokens)
scripts/local-backend.sh smoke    # runs scripts/local-backend/smoke.mjs with the repo's @supabase/supabase-js
scripts/local-backend.sh status
scripts/local-backend.sh reset    # reload migrations + seed, delete uploaded files
scripts/local-backend.sh stop     # stops gateway, PostgREST and the Postgres cluster
scripts/local-backend.sh logs
```

`start` keeps existing data between runs; `reset` wipes it. `start` and `reset` stop
with an error if `supabase/seed.sql` is missing (there is no fallback data).

**Shared instance.** Several people may be using the instance on 54321 at once:
`reset` and `stop` affect all of them. For your own experiments run a second,
private instance next to it:

```
export LB_DIR=/some/scratch/dir LB_PG_ROOT=/tmp/my-lb-pg LB_PG_PORT=54340 LB_API_PORT=54341 LB_REST_PORT=54342
mkdir -p "$LB_DIR/bin" && cp .local-backend/bin/postgrest "$LB_DIR/bin/"   # optional: skips the download
scripts/local-backend.sh start && scripts/local-backend.sh smoke && scripts/local-backend.sh stop
```

## Env values the site needs

```
PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
PUBLIC_SUPABASE_ANON_KEY=<printed by `env`>
PUBLIC_SITE_URL=http://localhost:4321
```

e.g. `eval "$(scripts/local-backend.sh env | grep -E '^PUBLIC_' | sed 's/^/export /')"; npm run dev`.
The anon key is an HS256 JWT `{"role":"anon","iss":"supabase-local"}` signed with a
random secret in `.local-backend/secrets.json` (gitignored, generated at first start,
not a real secret). Local test logins for the admin UI: `admin@local.test` (admin) and
`visitor@local.test` (logged in, not an admin); the passwords are random per machine and
printed by `env` as `LOCAL_ADMIN_PASSWORD` / `LOCAL_VISITOR_PASSWORD`.

## What is real

- Postgres 16 with the real migrations, seed, RLS policies, grants, triggers and RPCs.
- PostgREST (the same server Supabase uses) with `db-schemas=public`, `db-anon-role=anon`,
  `jwt-role-claim-key=.role`, so `/rest/v1` behaves like Supabase for embeds, RPC,
  `Prefer` headers, `Range`/count, and error codes (42501, 23514, ...).
- The proxy answers CORS preflights for any `localhost` / `127.0.0.1` origin (any port) only.
  A bare `apikey` header is promoted to the bearer token, as Supabase's gateway does.

## What is stubbed (not real)

**Auth (`/auth/v1`) is not GoTrue.** Implemented: `POST /token?grant_type=password`,
`POST /token?grant_type=refresh_token`, `GET /user`, `POST /logout` (204, tokens are not
revoked), `GET /settings`. Everything else returns 501 `not_implemented_locally`:
sign-up, invite, password recovery, OTP, OAuth, MFA, email confirmation, admin API.
Only the two fixed users exist (`auth.users` is the stand-in table, rows inserted by
`local-users.sql`; the admin is in `admin_users`). Passwords are checked by the Node
stub, not stored in Postgres. Access tokens last 1 hour; refresh tokens are stateless
signed tokens valid 30 days. `onAuthStateChange`, `getSession` and auto refresh work
because supabase-js only needs the response shape.

**Storage (`/storage/v1`) is a minimal on-disk implementation**, files under
`.local-backend/storage/<bucket>/<path>`:
- `GET /object/public/<bucket>/<path>` serves the uploaded file if one exists, otherwise a
  generated square placeholder **SVG** (not WebP; content-type `image/svg+xml`, header
  `x-local-placeholder: 1`) for any path in `product-images` / `site-images`. So sample
  photos in the seed show up as grey discs labelled SAMPLE PHOTO. An `<img>` renders it;
  anything that decodes it as WebP (canvas, `createImageBitmap` on the bytes) will not.
- `POST|PUT /object/<bucket>/<path>` upload (raw body or multipart as supabase-js sends),
  `POST /object/list/<bucket>` (folders come back with `id: null`, as in Supabase),
  `DELETE /object/<bucket>` with `{prefixes}`. These are **admin or service role only**: the
  gateway checks the caller's JWT against `admin_users` through PostgREST (real RLS), and
  lets a `service_role` token through, as real Storage does for the secret key; 403 otherwise.
- Enforces the migration's limits: product-images 400000 bytes, webp/jpeg; site-images
  600000 bytes, webp/jpeg/svg/png (413 / 415 otherwise).
- **Private bucket `enquiry-photos`** (customer photos, migration 6) works differently: every
  upload, list, download, signed-URL request and delete is decided by the **real
  `storage.objects` policies**, run in Postgres as the caller (role and JWT claims set like
  PostgREST does), so a visitor's upload passes only under `<enquiry id>/<1-5>.webp|jpg`
  for a fresh enquiry, and only admins can list, read, sign and delete. The row is written
  first and the file only after the policy allowed it. Answers follow Supabase's shape:
  `409` duplicate, `403` policy refused, `413`/`415` limits, `400 not_found` for the public
  URL of a private bucket. Signed URLs (`createSignedUrl`, `createSignedUrls`) are HS256
  tokens over `<bucket>/<path>` with the given expiry, served at `GET /object/sign/...`.
- Not implemented (501): move, copy, resumable/TUS, image transforms (`/render/image`),
  bucket management, signed URLs for the public buckets.
- Uploads and deletes are **mirrored into the stand-in `storage.objects` table** (bucket,
  name, size, mimetype, created/updated times) through `psql`, so `find_orphan_files()` and
  the weekly Worker see what real Supabase would show. The gateway itself writes those rows
  as `postgres` for the two public buckets, so their `storage.objects` policies are not
  exercised here (the SQL suite covers them); for `enquiry-photos` they are (above).

**Other**: no Realtime, no Edge Functions, no `/graphql`. The `service_role` token is printed
for curl tests and works against `/rest/v1` (BYPASSRLS) and storage deletes; the smoke test
uses it to run the real weekly Worker against this backend. Postgres uses trust auth on 127.0.0.1 (the
`authenticator` role also has a random password, which PostgREST uses). Not verified here:
real GoTrue behaviour, real Storage API behaviour, real Supabase grant defaults.

## Smoke test

`scripts/local-backend.sh smoke` runs 61 checks and prints `N passed, M failed`; exit code is
non-zero on failure. Covered: anon reads (home, product page embeds, search with embed,
part-number search), the tap insert both through supabase-js and as a **raw PostgREST POST
with only the `apikey` header, `Prefer: return=minimal` and `keepalive: true`** (what public
pages send without supabase-js: 201, empty body, CORS header), no admin ids in public rows,
hidden-parent subcategory not readable, refused reads and writes, admin sign-in, admin
list/update (product_edits)/duplicate/trash/restore/stats, storage upload and limits,
non-admin refusals, and the **real weekly Worker (`workers/weekly-job/src/index.ts`, imported
by Node 22) run end to end** with the service token: a product deleted 40 days ago is purged
with its 2 files, an old orphan is deleted, a young one kept, within the subrequest budget.
**Enquiries and customer photos** (data contract section 13): insert through supabase-js and
raw `fetch`, no read-back, admin fields refused, bad phone (`23514`, constraint name), a
reused id (`409`), the flood guard (`429` on the sixth from one number), photo uploads
allowed and refused (name, number, size, type, overwrite, unknown enquiry), no list,
download, sign or public URL for visitors and non-admins, the admin list with photo counts,
signed URLs that serve the file, status update, delete (photos, then row), search, and the
real Worker deleting photos of an enquiry over 90 days old while keeping the row.
Each run leaves two rows in `enquiry_taps` (anon cannot delete; `reset` clears them); the
smoke enquiries are deleted at the end.

## Files

`../local-backend.sh` (control script), `proxy.mjs` (gateway + auth stub + storage),
`jwt.mjs` (HS256 helper, also a CLI), `smoke.mjs`, `local-users.sql`.
Runtime dir `.local-backend/` (gitignored, or `$LB_DIR`): `secrets.json`, `bin/postgrest`, `postgrest.conf`,
logs, pids, `storage/`. The Postgres data directory is `/tmp/raghavmotors-localbackend-pg/localbackend`
(override with `LB_PG_ROOT`), so it is lost on reboot; `start` recreates it. PostgREST is
v12.2.3 static Linux x64 from the GitHub release, sha256 checked
(tarball `9f71269e...d5527c`, binary `870a77f4...c297c617`).
