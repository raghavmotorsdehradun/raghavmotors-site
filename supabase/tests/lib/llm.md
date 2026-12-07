# supabase/tests/lib/

## Files
- `helpers.sql`: creates schema `tests` with `ok`, `eq`, `throws(sql, sqlstate, name)`, `lives`, `scalar`, `rows`, and role switchers `as_anon()`, `as_user()`, `as_admin()`, `as_service()`, `reset()`.
- `fixtures.sql`: fixed catalogue (categories `c0..`, brands `d0..`, makes `e0..`, models `f0..`, products `90..`, images `80..`) plus an admin and a non-admin auth user.
- `pgcluster.sh`: source-able shell functions `pg_up <name> <port>`, `pg_fresh_db`, `pg_seed`, `pg_down`, `psql_as`. Runs Postgres as the `postgres` OS user when invoked as root. Also used by `supabase/tools/export-sample-data.sh` and `scripts/local-backend.sh`.

## Gotchas and rules
- Loaded only into throwaway test databases; never run against a real project.
