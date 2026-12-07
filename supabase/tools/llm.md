# supabase/tools/

## Files
- `export-sample-data.sh`: `bash supabase/tools/export-sample-data.sh [output-file]` starts a throwaway Postgres 16 cluster (`sample-export`, port `RM_EXPORT_PORT` default 54331) using `tests/lib/pgcluster.sh`, applies stand-in, migrations and `seed.sql`, then writes the table contents as JSON (default `supabase/sample-data.json`, rows in catalogue order so the file is stable).

## Gotchas and rules
- Needs Postgres 16 binaries at `/usr/lib/postgresql/16/bin` (or `RM_PG_BIN`).
- Rerun after any change to seed PART 2 or schema columns.
