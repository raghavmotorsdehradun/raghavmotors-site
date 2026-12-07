# supabase/tests/seed/

## Files
- `check_loaded.sql`: assertions after `seed.sql` is loaded (at least 20 sample products, categories, brands, makes, models, fitments, photos, no taps, one `shop_settings` row with real shop facts).
- `check_wiped.sql`: assertions after the wipe statement at the end of `seed.sql` (catalogue tables empty, shop settings row kept).

## Gotchas and rules
- Used by `../run.sh` for the load-twice, wipe, re-seed sequence.
