# Shop changes (the overlay)

The bundled catalogue (`src/lib/data/catalogue.gen.json`) is the base. What the shop changes in the admin lives in Supabase and is applied over the base on the public site.

## Database (migration `20261202000100_admin_overlay.sql`)

| Table | Holds |
|---|---|
| `shop_products` | one row per product the shop touched or made: `status` (published / hidden / discontinued), `doc` (only the edited fields; the full doc for a new product), `deleted_at` (soft delete, purged after 30 days) |
| `shop_categories` | renamed / reordered / hidden catalogue categories, and the shop's own |
| `shop_brands` | brand names the shop added |
| `shop_featured` | the home page Featured row (`position`) |
| `shop_history` | append-only log, `by_name` filled from `admin_users` |
| `shop_meta` | one row, `version`, bumped by every write to the tables above (not history) |

Only admins (`is_admin()`) can read or write the tables. Visitors call two functions: `site_overlay()` (everything, as the `Overlay` JSON of `overlay-types.ts`) and `get_site_version()` (text, one-row read). `purge_deleted_shop_products()` is for the weekly job (service_role).

Apply it like the other migrations (SQL Editor, or `supabase/setup/1-setup.sql` rebuilt with `bash supabase/setup/build.sh`). Tests: `bash supabase/tests/run.sh 30_`.

## Site

- `overlay-fetch.ts`: every 30 s per isolate asks `get_site_version()` (`currentVersion()`), and calls `site_overlay()` only when the version changed. 1.5 s timeout; on any error the last good overlay (or none) is kept and the error is logged once. No Supabase env: no request, empty overlay.
- `catalogue.ts`: indexes are built once from the bundle. `applyOverlay()` patches them: only the changed products are rebuilt, hidden and discontinued ones are skipped by listings, search, related, featured and car counts, new products are appended, category renames/order/hidden apply. About 5 ms for 36 changed products (dev). Hidden products and products in hidden categories 404; discontinued ones keep their page (with "No longer available. Ask us for an alternative.") and stay in the sitemap.
- `PUBLIC_CATALOGUE_SOURCE=supabase` switches the public catalogue to the older all-in-Supabase source (`supabase.ts`); otherwise it is always bundle + overlay.
- `overlay-merge.ts` (pure, shared with the admin): `decodeBase`, `mergeProducts`, `mergeCategories`, `diffDoc`, `buildRawProduct`, `applyOverlayToRaw`. Test: `node --experimental-strip-types scripts/test-overlay.mjs`.
- `GET /api/admin/base.json`: the bundle as is, ETag + 5 min cache.

## Admin panel (src/admin)

- One prerendered page, `/admin/` (Preact, hash routes: `#/products`, `#/products/<id>`, `#/featured`, `#/leads`, `#/more` and the More screens). `/admin/enquiries/?id=<uuid>` (the link in the WhatsApp lead message) opens `#/leads/<id>`.
- Store: `src/admin/store/` (`supabase.ts`, or `demo.ts` in memory when `PUBLIC_SUPABASE_URL` is not set, with the "Demo data, nothing is saved" banner). Leads: `src/admin/data/enquiries-*.ts`.
- Unsaved work: `src/admin/leave-guard.ts`. A screen with a draft (product editor, Featured order, lead status and note) calls `useLeaveGuard(() => dirty)`; browser Back, the iPhone swipe back and the tab bar then ask "Leave without saving?" (the hash router holds the change back until the answer). Reload or closing the tab gets the browser's own warning.
- Product photos: `screens/product/Photos.tsx` runs `photos/pipeline.ts` (cut-out, square framing) one photo at a time. On Save, photos that are ready but were not added with "Use this" are added automatically; Save waits while a photo is still being prepared. A new product with photos is saved hidden until its photos are uploaded, then takes the chosen status.
- Try it in demo mode: `npm run build && npx wrangler dev`, open `/admin/`, any email and password.
