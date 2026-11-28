# Database tests

Plain SQL tests for the migrations in `supabase/migrations/`, run against a throwaway local Postgres 16.

## Run

```bash
bash supabase/tests/run.sh            # everything, about 5 seconds
bash supabase/tests/run.sh -v         # also print every passing assertion
bash supabase/tests/run.sh 08_        # only files whose name contains "08_" (or "seed")
```

It starts its own cluster (first free port from 54332, data under `/tmp/raghavmotors-pg/tests-<pid>`, deleted on exit), builds a fresh database, runs every file in `sql/`, prints `N passed, M failed` and exits 1 on any failure (or if a file produced no results at all). Needs the Postgres 16 binaries at `/usr/lib/postgresql/16/bin` (override with `RM_PG_BIN`). `RM_TEST_PORT` forces a port.

## Layout

| Path | What |
|---|---|
| `run.sh` | the runner |
| `lib/pgcluster.sh` | cluster helper (shared with the local backend) |
| `lib/helpers.sql` | the `tests` schema: `tests.ok`, `tests.eq`, `tests.throws(sql, sqlstate, name)`, `tests.lives`, `tests.scalar`, `tests.rows`, and `tests.as_anon() / as_user() / as_admin() / as_service() / reset()` |
| `lib/fixtures.sql` | fixed catalogue (ids are readable: `c0..` categories, `90..` products); an admin user and a non-admin user |
| `standin/supabase_standin.sql` | local imitation of Supabase roles, `auth`, `storage`, default grants |
| `sql/NN_*.sql` | test files, one per topic, each test in `begin; ... rollback;` |
| `seed/` | checks used by the runner for `supabase/seed.sql`: loads twice, wipe statement, re-seed. A missing `seed.sql` is a **failure** |

## How a test works

Assertions raise a `NOTICE` (`TEST|ok|name` or `TEST|not ok|name (detail)`), which survives `ROLLBACK`; the runner counts them. `tests.as_anon()` etc. do what PostgREST does: `set local role` plus `request.jwt.claims`. Any unexpected SQL error in a file is reported as a failure too.

## The stand-in, and what this does NOT verify

`standin/supabase_standin.sql` creates the roles `anon`, `authenticated`, `service_role`, a minimal `auth.users` with `auth.uid()` reading the PostgREST claims GUC, a trimmed `storage.buckets` / `storage.objects` with RLS on, and the default grants Supabase gives new `public` tables.

Not verified until a real Supabase project exists:

- GoTrue: real sign-in, invites, JWT contents, disabled sign-ups.
- The Storage API server: bucket size and MIME limits (only the bucket row is checked), its own owner/path checks, upload behaviour, public URLs. Only the SQL policies on `storage.objects` and `find_orphan_files()` are tested, on a trimmed stand-in table (real `storage.objects` has more columns; the function only uses `bucket_id`, `name`, `created_at`, `updated_at`).
- The real Supabase default grants and the exact schema/owner of `storage.*` and `auth.*`.
- PostgREST behaviour (headers, `Prefer: return=`, embeds, error codes as HTTP statuses). `scripts/local-backend.sh smoke` covers PostgREST locally.
- Supabase-specific extensions of roles (for example `supabase_admin`, `authenticator` role switching), realtime, and the dashboard.
- Performance beyond a few thousand rows.
