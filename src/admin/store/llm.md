# src/admin/store

The admin's data store. One interface (`AdminStore`) with two implementations that share all business rules: an in-memory demo and the Supabase store. Rules live in `core.ts`; the two stores differ only in where rows are kept.

## Files
- `types.ts`: `AdminStore` (auth, load, products, inventory, categories, brands, featured, history, photos), view models `AdminProduct`, `AdminCategory`, `AdminMake`, `AdminCatalogue`, `ProductForEdit`, `HistoryRow`, `Inventory`, and `isLow(p)`. Re-exports `ProductDoc`, `ProductChange`, `CategoryChange`, `ProductPhoto`, `ShopStatus`.
- `index.ts`: `IS_DEMO = !DB_ENABLED` and `getStore()` (cached promise; dynamic import of `demo` or `supabase` so supabase-js loads only when configured).
- `client.ts`: `getClient()` creates the one supabase-js client (lazy import, session persisted under storage key `rm-admin-auth`), type `Client` (untyped, because shop tables are not in `database.types.ts`).
- `core.ts`: pure rules over `State { base, rows, memo }`. `decode`, `mergedProducts`, `catalogueOf` (builds the lists from base plus overlay), `productForEdit`, `validateDoc`, `cleanDoc`, `cleanInv`, `planSave`, `planStatus`, `planDocPatch`, `planCategoryCreate/Update/Remove`, `planReorder`, `binOf` (recently deleted, `BIN_DAYS = 30`), `overlayOf`, `slugify`, `newProductId` (`shop-<8 hex>`), `codeOf` (`RM1001 + index`, or `New`). The `plan*` functions return what to write; they do not write.
- `make.ts`: `makeStore({ mode, auth, photos, persist })` assembles an `AdminStore` from a `Persist` object (loadRows, putProducts, deleteProduct, putCategories, deleteCategory, addBrand, setFeatured, putStock, addHistory, listHistory). Fetches the base catalogue (`fetchBase`) by importing the bundled JSON as a hashed `/_astro` chunk, falling back to `/api/admin/base.json`; refreshes about every 20 s (`REFRESH_MS`); writes a history row per action; `HISTORY_PAGE = 50`.
- `supabase.ts`: `createSupabaseStore()`: Supabase auth (login, reset, recovery session, admin check against `admin_users`) and `Persist` over tables `shop_products(id, is_new, status, doc jsonb, slug, deleted_at, updated_at)`, `shop_categories`, `shop_brands`, `shop_featured`, `shop_history`, `shop_stock` (private), pages reads in 1000-row chunks, and checks writes actually changed rows (a non-admin write changes 0 rows without an error). Loading is incremental (`incrementalLoader`): the first load reads every table in full; later loads read the small tables and changed `shop_products` rows only when RPC `get_site_version()` moved, and `shop_stock` rows only when newer than the newest held (`updated_at` deltas, products with a 5 min skew window); a head-only row count per table catches deletions and then reads that table in full; everything is re-read in full every 10 min (`FULL_EVERY_MS`). `forget()` drops rows this admin deleted from the held copy. This keeps Supabase egress low on the free plan. Photos go through `photos/storage.ts`.
- `demo.ts`: `createDemoStore()`: in-memory rows seeded with sample changes (hidden, discontinued, edited, shop-made, deleted); any email and password logs in; reload resets.

## How it fits together
Screens -> `useAdmin().store` -> `makeStore` methods -> `core.plan*` (decide) -> `persist.*` (write) plus a history row. A product the shop did not create stores only the fields that differ from the base (`diffDoc`); "revert" deletes that change. Shop-made products can be trashed (30 days, then gone via the weekly job) and restored.

## Gotchas and rules
- Never write the public tables from here; only `shop_*` tables. The public site sees changes through the `site_overlay()` RPC and the version trigger.
- Prices (`costPrice`, `sellPrice`) and shelf/qty are admin-only.
- Keep demo and Supabase behaviour identical: put new rules in `core.ts`, not in one store.
