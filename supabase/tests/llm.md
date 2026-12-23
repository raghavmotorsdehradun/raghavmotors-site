# supabase/tests/

Plain SQL test suite for the migrations, run against a throwaway local Postgres 16. `bash supabase/tests/run.sh [-v] [file-filter]` prints `N passed, M failed` and exits 1 on failure. See `README.md` in this folder for the run details and what is not verified (real GoTrue, Storage API server, PostgREST behaviour).

## Files
- `run.sh`: runner. Starts a cluster on the first free port from 54332 (`RM_TEST_PORT`, `RM_PG_BIN`, `RM_SEED_FILE` override), builds a fresh db (stand-in, migrations, helpers, fixtures), runs `sql/*.sql`, runs the `setup/build.sh --check` and seed checks, then deletes the cluster.
- `README.md`: layout, how assertions work, limits.

## How it fits together
Assertions raise a NOTICE `TEST|ok|name` or `TEST|not ok|name`; notices survive ROLLBACK, so each test is `begin; ... rollback;`. `tests.as_anon()`, `as_user()`, `as_admin()`, `as_service()` imitate PostgREST by `set local role` and JWT claims.

## Gotchas and rules
- A file that produces no assertions counts as a failure. A missing `seed.sql` is a failure.
- Add one numbered file per new migration (numbers up to 35 used; 10, 17 skipped).

## Subfolders
- `sql/`: see sql/llm.md. `lib/`: see lib/llm.md. `seed/`: see seed/llm.md. `standin/`: see standin/llm.md.

## On a Mac
Homebrew's Postgres 16: `TZ=UTC LC_ALL=en_US.UTF-8 RM_PG_BIN="$(brew --prefix postgresql@16)/bin" bash supabase/tests/run.sh`. Without `TZ=UTC`, three assertions in `05_admin.sql` fail on an India-time Mac because they compare timestamps as UTC text.
