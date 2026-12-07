# supabase/setup/

Paste-in SQL for the Supabase SQL Editor, generated from migrations and seed.

## Files
- `build.sh`: `bash supabase/setup/build.sh` regenerates both SQL files; `--check` exits 1 if they are stale. Splits `seed.sql` at the line `-- SAMPLE DATA: placeholders only` (that marker must exist).
- `1-setup.sql`: GENERATED. All migrations in order plus seed PART 1 (real shop facts), in one transaction. Run once on a new empty project.
- `2-sample-catalogue.sql`: GENERATED. Seed PART 2 (SAMPLE catalogue) for a preview; run after 1; wipe statement at its end.

## Gotchas and rules
- Never edit the two `.sql` files by hand; edit `migrations/` or `seed.sql` and rebuild.
- The SQL editor warns about destructive REVOKE lines; expected.
