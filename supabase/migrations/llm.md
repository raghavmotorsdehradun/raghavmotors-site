# supabase/migrations/

SQL migrations in application order (filename timestamp). They create the tables, triggers, functions, RLS policies, grants and storage buckets. Applied by `setup/1-setup.sql` (generated) or the Supabase CLI. Each is covered by tests in `tests/sql/`.

## Files (in order)
1. `20261128000100_schema.sql`: enums (`stock_status`, `enquiry_channel`), extension `pg_trgm`, tables `admin_users`, `categories` (two levels), `brands`, `car_makes`, `car_models`, `products`, `product_edits`, `product_images`, `product_fitments`, `shop_settings` (single row, id 1), `enquiry_taps`, plus indexes incl. trigram search.
2. `20261128000200_functions.sql`: `is_admin()`, `touch_row` and `stamp_product_edit` triggers, `slugify`/`fill_slug`, `check_category_depth`, `check_image_limit`, `norm_part`, search refresh triggers, and RPCs `search_products`, `duplicate_product`, `reorder_product_images`, `set_product_fitments`, `trash_product`, `restore_product`, `enquiry_stats`, `purge_old_data` (30-day Recently deleted), `find_orphan_files`.
3. `20261128000300_rls.sql`: RLS on every table. Visitors see only live products (visible, not deleted, has a photo, visible category). Admins (logged in and in `admin_users`) read and write all. Anyone may insert a tap. View `admin_product_list`.
4. `20261128000400_storage.sql`: public buckets `product-images` (400 KB cap) and `site-images` (600 KB), admin-only write policies.
5. `20261128000500_grants.sql`: explicit table, column and function grants for `anon`, `authenticated`, `service_role` (RLS picks rows, grants pick actions; no TRUNCATE for browser roles).
6. `20261128000600_enquiries.sql`: `enquiries` table (personal data, admin read only, anon insert only), `enquiry_before_insert` trigger (validation and flood limits), private `enquiry-photos` bucket with `enquiry_photo_upload_ok`, view `admin_enquiry_list`, `find_expired_enquiry_photos` (90-day purge), `storage_used_bytes`.
7. `20261201000100_product_specs.sql`: `products.specs` jsonb flat object; sets WhatsApp template default.
8. `20261201000200_price_message.sql`: default WhatsApp template asks for the price ("Get price on WhatsApp"); updates only rows still on an old default.
9. `20261202000100_admin_overlay.sql`: the shop's overlay tables `shop_products`, `shop_categories`, `shop_brands`, `shop_featured`, `shop_history`, `shop_meta` with RLS (admins only), `shop_bump_version`, and RPCs `site_overlay()` (public, one call, shape in `src/lib/data/overlay-types.ts`), `get_site_version()`, `purge_deleted_shop_products`, `set_shop_featured`.
10. `20261202000200_leads.sql`: enquiries name/phone optional but one of phone or email required, junk-number filter, product pop-up leads, view `admin_leads`.
11. `20261202000300_lead_gate.sql`: spam gate. `submit_enquiry(payload, gate)` called by `/api/lead` after Cloudflare Turnstile; `enquiries.suspect` flag; private `lead_gate_settings` (only a SHA-256 of the secret) with `set_lead_gate`; `enquiry_gate_check` trigger.
12. `20261203000100_shop_stock.sql`: private `shop_stock` (shelf, qty, low_at, cost_price, sell_price), admin only, not in `site_overlay()`.
13. `20261203000200_lead_followups.sql`: `enquiries.follow_up_at`, saved WhatsApp replies `shop_replies`, RPC `admin_most_asked(since)`, views gain follow-up columns.
14. `20261203000300_lead_flood_split.sql`: replaces `enquiry_before_insert` so suspect and real leads are rate-limited and de-duplicated separately (a bot cannot lock out real customers).
15. `20261207000100_tap_flood_guard.sql`: `enquiry_tap_before_insert` trigger keeps at most 120 taps per minute overall, extras skipped silently.
16. `20261207000200_security_hardening.sql`: from the pre-launch security review (`docs/security.md`). Turns `lead_gate_settings.require_gate` on, only when a gate secret hash is stored, so anonymous direct inserts into `enquiries` are refused and only `/api/lead` (`submit_enquiry`) can add leads; then revokes EXECUTE on trigger functions (`products_search_trigger`, `fitments_search_trigger`, `rename_search_trigger`, `touch_row`, `fill_slug`, `check_category_depth`, `check_image_limit`, `shop_stock_stamp`) from public, anon and authenticated (triggers keep working). Safe to run twice. Send one test lead through the live site first.
17. `20261208000100_site_theme.sql`: website look. `shop_settings.site_theme` text, `'dark' | 'light'` (check `shop_settings_site_theme`), default `'dark'`; trigger `bump_upd` on `shop_settings` (any settings update bumps the site version via `shop_bump_version`, so edge-cached pages refresh); `site_overlay()` re-created with one extra key `siteTheme` (`'dark'` when the row is missing). Writes use the existing "admins update settings" policy. Additive, safe to run twice. Tests: `tests/sql/34_site_theme.sql`.
18. `20261223000100_review_counts.sql`: review counts typed in the admin. `shop_settings.google_review_count` and `justdial_rating_count` (nullable, 1 to 100000) with their `_date` columns, stamped in India time by trigger `stamp_review_dates` when that count changes; `site_overlay()` re-created with one extra key `reviewCounts`. Needs 17 first. Additive, safe to run twice. Tests: `tests/sql/35_review_counts.sql`.

## Gotchas and rules
- Functions are `security definer set search_path = ''`; always schema-qualify objects inside them.
- Admin check is `is_admin()`, never trust a client flag.
- Every UPDATE and DELETE needs a WHERE, also inside functions and triggers: Supabase's Data API refuses it otherwise (pg_safeupdate, 21000) and the whole save is undone. Test 36 checks this.
- After adding a migration run `bash supabase/setup/build.sh` and add tests.
- Header comments in early files mention "Migration N of 6"; ignore the numbering, filename order rules.
