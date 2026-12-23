# supabase/tests/sql/

One SQL file per topic, run in filename order by `../run.sh`.

## Files
- `01_visitor_read.sql`: anon sees only live products, categories, photos, fitments. `02_visitor_write.sql`: anon cannot write or call admin functions. `03_taps.sql`: tap insert rules. `04_nonadmin.sql`: logged-in non-admin has visitor rights only. `05_admin.sql`: admin capabilities, `product_edits`.
- `06_categories.sql` (two levels, slugs, protected deletes), `07_fitments.sql`, `08_search.sql` (`search_products`), `09_duplicate_trash.sql` (duplicate, trash, restore), `11_enquiry_stats.sql`, `12_purge.sql` (weekly purge, service role), `13_photos.sql` (limit, reorder), `14_admin_list.sql` (`admin_product_list`, storage use), `15_storage_policies.sql`, `16_grants.sql`, `18_constraints.sql`, `19_review_fixes.sql` (backend review fixes, weekly-job functions).
- `20_enquiries.sql`, `21_leads.sql`, `30_admin_overlay.sql` (shop_* tables, `site_overlay`, version), `31_lead_gate.sql` (`submit_enquiry`, suspect flag), `32_lead_flood_split.sql`, `33_tap_flood_guard.sql`, `34_site_theme.sql` (`shop_settings.site_theme`, its version bump, `site_overlay().siteTheme`; re-runs the migration with `\ir` to prove it is idempotent), `35_review_counts.sql` (the review count columns, their date stamp, limits, `site_overlay().reviewCounts`, run twice).

## Gotchas and rules
- Tests change data only inside `begin; ... rollback;`. Fixture ids are readable (see `../lib/fixtures.sql`).
