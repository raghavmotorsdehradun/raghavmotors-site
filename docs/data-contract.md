# Data contract: admin panel and public site

Status: brought up to date with the committed migrations after the backend review, 28 Nov 2026. This is what the Frontend stream builds against. It is the approved `admin-contract.md` plus every change the migrations made, checked against the SQL in `supabase/migrations/` and the types in `src/lib/database.types.ts`.

All calls use `supabase-js` v2 with the **anon key** (it is safe in the browser, because RLS does the protecting). The service-role key is used only by the weekly job and never goes to a browser.

**Where the truth lives, in order:**

1. `supabase/migrations/*.sql` (what the database really does).
2. `src/lib/database.types.ts`: the typed form of this contract. Use `createClient<Database>(...)`. It is hand-written to match the migrations. After the real project exists, regenerate and diff it (see `docs/backend-setup.md`, step 8). If this document and the types ever disagree, the SQL decides, and the lead should be told.
3. This document: why, and how to call it.

The approved design files (`01_schema.sql` to `04_storage.sql`, `storage.md`) are the starting point. The migrations differ from them only in the twelve places listed next.

---

## Changes from the approved design

Every change is marked `DEVIATION` in the SQL. There are twelve. Nothing else differs (the other lines that differ are comments and the "migration N of 5" headers). The migrations have not been applied anywhere, so they were edited in place rather than stacked as later migrations.

| # | Change | Where | What it means for the frontend |
|---|---|---|---|
| 1 | **Slugs are unique on every table**, not only products. `fill_slug()` adds `-2`, `-3` and so on to a generated slug when it is taken. Car model slugs are unique per make. | migration 2 | Two subcategories both called "Other" (allowed, names are unique per parent) now get `other` and `other-2`. Before, the second failed on the global `categories.slug` index. Only **generated** slugs are made unique: a slug you type yourself that is taken is refused with `23505`. Slugs are filled on insert and when `name` or `slug` is updated; renaming an item does **not** change an existing slug. |
| 2 | **`enquiry_taps.page_path` also refuses `?` and `#`.** The rule is now `^/[^\s?#]{0,199}$`. (Accepted by the lead.) | migration 1 | Send a bare path: `location.pathname`, never `location.href` or `pathname + search`. It must start with `/`, have no spaces, and be at most 200 characters. |
| 3 | **New function `storage_used_bytes()`**, the sum of `product_images.bytes`, for admins and the weekly job (`service_role`). | migration 2, grants in 3 and 5 | Dashboard line "Storage used: X MB of 1,000 MB" with **1 MB = 1,000,000 bytes** (the same unit the weekly job uses for its 800 MB warning). See section 2. |
| 4 | **`purge_old_data()` is explicitly granted to `service_role`.** | migration 2 | Only the weekly job can call it. Nothing in the browser may. |
| 5 | **New migration 5: explicit grants** for `anon`, `authenticated` and `service_role`. It first revokes everything from `anon` and `authenticated` on all public tables and sequences, then grants only what is listed in "Who can do what" below. (Accepted by the lead.) | migration 5 | Supabase's default grants are broader (they include TRUNCATE, which RLS does not stop). The result is now the same on any project. **A new table in a later migration needs its own grants**, or the Data API cannot see it. |
| 6 | `create schema if not exists extensions` before `create extension pg_trgm`. | migration 1 | No effect on Supabase (the schema is already there). Lets plain Postgres run the file. |
| 7 | **Admin user ids are no longer readable by visitors.** `products.created_by`, `products.updated_by` and `shop_settings.updated_by` are gone. Who added and last changed a product is kept in a new table **`product_edits`** (`product_id`, `created_by`, `updated_by`, `updated_at`), written by a trigger and readable by admins only. `admin_product_list` gains **`last_edited_by`** (the admin's `display_name`). | migrations 1, 2, 3, 5 | Public pages may use `select('*')` without shipping admin ids. Column-level grants were not used because they break `select=*` and `search_products` (which returns whole product rows). Admin: show "Last changed by Brother" from `last_edited_by`. Read `product_edits` in a separate request after a save: an embed inside the save's own response still shows the old value. |
| 8 | **A visible subcategory under a hidden parent is hidden from visitors** (new helper `category_is_public(id)` in the categories read policy). | migration 3 | The public site cannot leak it any more; no filtering needed in code. Admins still see every category. |
| 9 | **New photos go to the end by default.** `product_images.sort_order` has no default; when an insert leaves it out (or sends null) the photo-limit trigger sets it to the highest existing number + 1, so the first photo gets 0 (the cover). | migrations 1, 2 | Just leave `sort_order` out when inserting photos. An explicit number is kept. |
| 10 | **`set_product_fitments` refuses the same car and years twice with different notes**, with a readable message: "The same car and years are listed twice with different notes. Keep one row and put both notes in it." (`23505`). Exact repeats are still merged silently. | migration 2 | Before, this failed on the unique index with Postgres's raw text. The form should still stop it first (one row per make, model and years). |
| 11 | **New function `find_orphan_files(p_limit)`**, service role only: photo files in `product-images` under `products/`, created and updated more than 24 hours ago, with no `product_images` row naming them. | migration 2, grants in 2 and 5 | Not for the browser. The weekly job calls it once instead of listing the bucket folder by folder (which broke Cloudflare's 50-subrequest limit at about 30 products). |
| 12 | **Search: typo matching only for words without digits.** Part numbers and codes must match as text (dashes and spaces ignored), not "nearly". | migration 2 | Before, a part number typed without dashes also returned every product whose part number shared a few characters (24 of 31 sample products for one query). Name typos ("brak pad") still work. |

### Who can do what (the result of migrations 3 and 5)

RLS decides which **rows**; the grants decide which **actions**.

| Table or object | Visitor (anon) | Logged in, not an admin | Admin |
|---|---|---|---|
| `categories` | read public ones (visible, and parent visible) | same | read all; insert, update, delete |
| `brands`, `car_makes`, `car_models` | read all | same | read all; insert, update, delete |
| `products`, `product_images`, `product_fitments` | read **live** products and their photos and fitments | same | read all (including hidden, photo-less and deleted); insert, update, delete |
| `shop_settings` | read | read | read; **update only** (no insert or delete) |
| `enquiry_taps` | **insert** 4 columns, never read | same | insert; read (no update, no delete) |
| `admin_users` | no access (permission denied) | select, but RLS shows 0 rows | read all rows |
| `admin_product_list` (view) | no access (permission denied) | select; sees only live rows, `last_edited_by` null | all rows |
| `product_edits` | no access (permission denied) | select, but RLS shows 0 rows | read (no writes: only the trigger writes) |
| `search_products` | yes | yes | yes (and an admin also gets hidden, not deleted, products back) |
| admin functions (`duplicate_product`, `reorder_product_images`, `set_product_fitments`, `trash_product`, `restore_product`, `enquiry_stats`, `storage_used_bytes`) | no | can call, but each raises `Not allowed` (`42501`), or for `enquiry_stats` returns 0 rows | yes |
| `purge_old_data()`, `find_orphan_files()` | no | no | no (service role only) |
| TRUNCATE, REFERENCES, TRIGGER | nobody | nobody | nobody |

"Live" means: visible, not deleted, has at least one photo, and its category and its parent category are visible.

A few helper functions are also callable by anyone: `is_admin()`, `product_is_live(id)`, `category_is_public(id)`, `slugify(text)`, `norm_part(text)`. They reveal nothing private (`is_admin()` is false for visitors). `refresh_product_search(uuid)` is not callable from the browser.

Two things to remember in code:

- A logged-in admin who browses the **public** pages with their session sees hidden and photo-less products too, because their rights are the admin's. The public pages should always use the anon client (no session), so they show what visitors see.
- Public pages may select `*`: since deviation 7 no public table carries admin user ids. Named columns are still lighter.

---

## 1. Logins

- Supabase Auth, email and password. **Public sign-up is turned off** in the Supabase dashboard (Auth settings). The two admins, Raghav and his brother, are invited from the dashboard. Each is then added to `admin_users` with one SQL line at setup:
  `insert into admin_users (user_id, display_name) select id, 'Brother' from auth.users where email = '…';`
  (`display_name` is required, 1 to 40 characters.) Nobody can add an admin from the app: there is no insert grant on `admin_users`.
- Admin pages call `supabase.auth.getSession()`. With no session, show the login page.
- After login, check admin rights: `supabase.from('admin_users').select('user_id', { count: 'exact', head: true })`. A count of 0 means logged in but not an admin: show "This account has no admin access" and sign out. (A non-admin gets 0 rows, not an error. Only a visitor with no session gets `42501`.)
- Sessions last about a week on the phone (the refresh token is kept in localStorage). "Forgot password" uses Supabase's reset email, which arrives at the admin's own email address.
- The invite and reset emails open a link on the site: **`/admin/reset-password`** (decided by the lead; the frontend builds it). That page receives the session from the link and calls `supabase.auth.updateUser({ password })`. It must be listed in Supabase's Redirect URLs (`docs/backend-setup.md`, step 4).
- Keep the admin panel out of search results: `noindex` and `Disallow: /admin` in robots.txt.

## 2. Product list screen

```js
supabase.from('admin_product_list')
  .select('id, code, name, part_number, stock, is_visible, is_featured, category_name, parent_category_name, brand_name, photo_count, cover_thumb, not_live_reason, updated_at, last_edited_by')
  .is('deleted_at', null)                       // "Recently deleted" tab: .not('deleted_at', 'is', null)
  .ilike('search_text', `%${q.toLowerCase()}%`) // only when the search box has text
  .eq('category_id', id)                        // filter, optional
  .eq('is_visible', true | false)               // "Shown" or "Hidden" filter, optional
  .order('updated_at', { ascending: false })
  .range(from, from + 29)                       // 30 per page
```

- The view also has `slug`, `deleted_at`, `category_id`, `parent_category_id`, `brand_id` and `search_text`. It is `security_invoker`, so the caller's RLS applies.
- `not_live_reason` drives the badge: `null` shows "Live", `deleted` shows "Deleted" (only seen on the Recently deleted tab), `hidden` shows "Hidden", `needs_photo` shows "Add a photo to show it", `category_hidden` shows "Category is hidden". The order of the checks is deleted, hidden, needs photo, category hidden: the first that applies is the one shown.
- `photo_count` is a number. `cover_thumb` is the thumbnail of the photo with the lowest `sort_order` (ties broken by the oldest), or `null` when there is no photo.
- The thumbnail URL is `/img/product-images/<cover_thumb>` (see storage.md).
- `updated_at` moves only on a real edit. Saving without changing anything does not move it, and neither does the automatic search-index refresh.
- `last_edited_by` is the `display_name` of the admin who last changed the product (null for rows changed by the seed or the database itself).
- **Dashboard line "Storage used":** `supabase.rpc('storage_used_bytes')` returns the sum of `product_images.bytes` as a number (bytes; a photo with no `bytes` counts as 0). **1 MB = 1,000,000 bytes** everywhere in this project: divide by 1,000,000 and warn at 800 MB of the 1,000 MB free tier. The weekly job uses the same number and unit, so the meter and its warning agree. It is the size of the product photos only, not of the `site-images` bucket and not of the database. A non-admin gets error `42501` ("Not allowed").

## 3. Add or edit product

**Form fields and rules.** These are enforced in the database too, so the form must show the same rules.

| Field | Column | Rule |
|---|---|---|
| Name | `name` | Required, 2 to 120 characters (counted after trimming spaces at both ends) |
| Category or subcategory | `category_id` | Required. Pick from a two-level list. Choosing a subcategory is recommended. |
| Brand | `brand_id` | Optional. Can add a new brand inline. |
| Part or OEM number | `part_number` | Optional, up to 40 characters |
| Other part numbers | `alt_part_numbers` | Optional, up to 10 (cross-reference numbers). The length of each one is not limited by the database, so the form should cap it (40 like the main one). |
| Short description | `description` | Optional, up to 600 characters |
| Stock label | `stock` | `in_stock` or `on_order`. The display wording comes from `shop_settings`. |
| Fits all cars | `is_universal` | For accessories |
| Fits these cars | via `set_product_fitments` | See below |
| Featured on home | `is_featured`, `featured_order` | Optional. `featured_order` is a whole number, default 0. |
| Show on site | `is_visible` | Default on. It doesn't go live until it has at least 1 photo. |
| Web address | `slug` | Leave empty (send nothing, or an empty string) and it's made from the name, with `-2`, `-3` added if taken. If the admin types one: lowercase letters, digits and single dashes only, and unique, or `23505`. `code` (RM1001…) is automatic: never send it. |

Never send `part_numbers_norm` or `search_text`. Triggers overwrite them. Do not send `code` or `updated_at` either; the database fills them, and records who made the change in `product_edits`.

**Save order for a new product** (photos need the product id first):

1. `insert` into `products` and get back `{ id, code, slug }` with `.select('id, code, slug').single()`. (Admins may read back what they insert. Visitors may not: see the tap rule in section 7.)
2. `rpc('set_product_fitments', { p_product: id, p_fitments: [...] })`.
3. Upload photos (storage.md step 6) and insert `product_images` rows.
4. Show "Saved. RM1023 is live" or "Saved, but add a photo to show it".

**Edit:** `update` the changed fields of `products`, then call `set_product_fitments` with the full list (it replaces all of them).

**Photo rows** (`product_images`): `product_id`, `path_full`, `path_thumb`, `width`, `height` are required. `bytes` (0 or more) and `alt` (up to 120 characters) are optional. Both paths must be unique across the table (`23505` otherwise). The 7th photo of a product is refused (`23514`, message "A product can have at most 6 photos"). Leave `sort_order` out when inserting: the database puts the new photo after the existing ones (the first photo gets 0, the cover). Use `reorder_product_images` for changes. Width and height are whole numbers above 0.

**Fitment rows** (`p_fitments`, an array):

```json
[
  { "make_id": "…Maruti", "model_id": "…Swift", "year_from": 2018, "year_to": 2023, "note": "Petrol" },
  { "make_id": "…Maruti", "model_id": "…Dzire", "year_from": 2017, "year_to": null, "note": null },
  { "make_id": "…Hyundai", "model_id": null, "year_from": null, "year_to": null, "note": null }
]
```

The TypeScript type for one row is `FitmentInput` in `database.types.ts`.

- `model_id: null` means every model of that make.
- `year_to: null` means "onwards".
- Years must be between 1980 and 2100 and `year_from` may not be above `year_to` (`23514`).
- A model that belongs to a different make is rejected (`23503`).
- `make_id` is required. A row without it fails with `23502`; an unknown make fails with `23503`.
- `note` is trimmed, and an empty note is stored as null. Up to 80 characters (`23514`).
- Rows that are exactly the same are collapsed into one. Two rows for the same make, model and years with **different notes** are refused (`23505`, "The same car and years are listed twice with different notes. Keep one row and put both notes in it."). The form should stop it first: one row per make, model and years.
- The call is all or nothing. If any row is refused, the product keeps its old fitments.
- On the product page, show rows as "Maruti Swift 2018–2023 (Petrol)", "Maruti Dzire 2017 onwards", "All Hyundai cars".
- Picker UX suggestion: make, then model (filtered to that make), then optional years. Remember the last make used, because the brother will often enter several Maruti parts in a row.

## 4. Other product actions

| Action | Call | Notes |
|---|---|---|
| Hide or show | `update products set is_visible = …` | One tap, no confirmation |
| Duplicate | `rpc('duplicate_product', { p_id })` returns the new id | Copies fields and fitments, not photos. The copy is hidden, not featured, and has " (copy)" added to its name (the original name is cut to 113 characters first, so the copy always fits in 120). It gets a new RM code and a new slug. Opens in edit mode. A deleted product cannot be duplicated: error `P0002`, "Product not found". |
| Delete | `rpc('trash_product', { p_id })` | Asks "Delete RM1023 Front brake pads? You can restore it for 30 days." Sets `deleted_at` and turns off `is_featured`. The photos stay. |
| Restore | `rpc('restore_product', { p_id })` | From the "Recently deleted" tab. Clears `deleted_at`. It does **not** turn Featured back on. |
| Reorder photos | `rpc('reorder_product_images', { p_product, p_image_ids })` | Drag, or up and down arrows. The first photo is the cover. Sets `sort_order` to 0, 1, 2 in the order given; ids that belong to another product are ignored, and photos left out of the list keep their old number, so always send every photo of the product. |
| Delete photo | delete the `product_images` row, then the files | storage.md |

`trash_product` and `restore_product` give no error for an id that does not exist: nothing happens. After 30 days the weekly job removes the product for good, with its photos and fitments.

## 5. Categories, brands, car makes and models

Plain `insert`, `update` and `delete` on `categories`, `brands`, `car_makes` and `car_models`. Leave `slug` empty to auto-fill it.

| Table | Name rule | Other rules |
|---|---|---|
| `categories` | 1 to 60 characters; unique among siblings, ignoring capitals | `description` up to 300; `parent_id` null for a top-level category; `is_visible` default on |
| `brands` | 1 to 60; unique, ignoring capitals | `is_oem` for "Genuine" parts |
| `car_makes` | 1 to 40; unique, ignoring capitals | `show_on_home` picks the home tiles |
| `car_models` | 1 to 60; unique within its make, ignoring capitals | `make_id` required; `year_from`, `year_to` optional, 1980 to 2100, from not above to |

- **Two levels only.** The database refuses a sub-subcategory (`23514`, "A subcategory cannot have its own subcategories"). It also refuses to move a category that has subcategories under another one (`23514`, "This category has subcategories, so it cannot be moved under another one"). A category cannot be its own parent.
- **Deleting something still in use is refused.** For example, a category that has products or subcategories, a make that has models or is used in a fitment, or a model used in a fitment. Postgres error `23503`. A brand is the exception: deleting it sets the brand of its products to none. The UI should say "Move or delete the 12 products in this category first", or offer **Hide** for categories. (Deleted products in "Recently deleted" still count as products here, until the weekly job removes them.)
- **Hiding a category** hides its products. Hiding a top-level category also hides its subcategories and their products from visitors (deviation 8). Admins still see all of them.
- **Duplicate names are refused** (error `23505`): "A brand called Bosch already exists".
- **Order:** `sort_order` (drag to reorder). `car_makes.show_on_home` picks the "Shop by car brand" tiles.
- Renaming a brand, category, make or model refreshes the search text of every product that uses it. No action needed.
- Deleting a category, brand or make does not delete its image file in `site-images`. The UI should delete the file too.

## 6. Shop settings

A single row: `select * from shop_settings where id = 1`, and `update` it. There is no insert and no delete (the row is created by migration 1 with the real phone, WhatsApp number and address, and the seed file's Part 1 sets the rest). The fields are in the `shop_settings` type. Validation:

- `whatsapp` is digits with the country code: exactly `91` followed by 10 digits, for example `919719191710` (used in `https://wa.me/919719191710?text=…`). The database refuses anything else (`23514`).
- `phone` is digits only, 10 to 13 of them, for example `09719191710` (the site builds the `tel:+919719191710` link from it; the database only checks that it is 10 to 13 digits).
- `banner_title` up to 80 characters, `banner_text` up to 200.
- `whatsapp_template` placeholders are `{name} {code} {part_number} {car} {link}`. When the product has no part number, the site removes the "Part no." part. The database does not check the placeholders.
- `stock_label_in` and `stock_label_order` are the wording of the two stock states.
- **A non-admin's update changes 0 rows and raises no error.** After saving, ask for the row back (`.update(...).select()`) and show "Not saved" if it is empty.
- `shop_name`, `hours_text` and `supply_note` have defaults; the seed sets the real texts.

## 7. Enquiry stats (from the Frontend stream's request)

- **Site side, on every WhatsApp or Call tap.** Public pages do not load supabase-js, so use a plain `fetch` (verified against real PostgREST by the local-backend smoke test: HTTP 201, empty body):

  ```js
  fetch(`${PUBLIC_SUPABASE_URL}/rest/v1/enquiry_taps`, {
    method: 'POST',
    keepalive: true,                       // survives the page switching to WhatsApp
    headers: { apikey: PUBLIC_SUPABASE_ANON_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ product_id, channel: 'whatsapp' /* | 'call' */, source: 'product' /* see list */, page_path: location.pathname }),
  }).catch(() => {});
  ```

  The `apikey` header alone is enough (Supabase's gateway treats it as the token). In the admin, the supabase-js form is the same thing: `supabase.from('enquiry_taps').insert({ ... })`.

  - **No `.select()` after the insert.** Visitors can insert but can never read the table, so asking for the row back fails with `42501`. supabase-js does not ask for it unless you chain `.select()`. The type comment on `enquiry_taps.Insert` says the same.
  - Fire and forget. Don't wait for it before opening WhatsApp. Don't use `sendBeacon`, because it can't send the apikey header; `fetch` with `keepalive: true` is the replacement.
  - `product_id` must be a live product or null. Otherwise the insert is refused with `42501` (row-level security), also for an id that does not exist.
  - `page_path` must be a bare path (deviation 2): starts with `/`, no spaces, no `?`, no `#`, no domain, at most 200 characters. `location.pathname` is right. Anything else fails with `23514`.
  - `source` must be one of the 8 values (`23514` otherwise); it defaults to `product`. `channel` is `whatsapp` or `call` and is required.
  - Visitors can only insert these 4 columns (`product_id`, `channel`, `source`, `page_path`) and can never read the table. Sending `id` or `created_at` is refused (`42501`); the type marks both `never` on Insert, so TypeScript stops it too.
  - Logged-in users (admin or not) follow the same rule.
- **Admin side:** `rpc('enquiry_stats', { p_days: 30 })` returns one row per product with `product_name`, `product_code`, `whatsapp_taps`, `call_taps` and `last_tap`, most taps first. `p_days` is limited to 1 to 400. The row with `product_id` null holds taps not made on a product page. A non-admin gets an empty list. **Taps for a product that was later removed for good (purged after 30 days in Recently deleted) also land in the null row**: the tap is kept, its `product_id` becomes null. The stats screen can label that row "Other pages and removed products".
- **Spam:** the anon key is public, so someone could post fake taps. The worst case is wrong numbers on the stats screen, not a security issue. If it ever happens, move the insert behind a Cloudflare Worker with a rate limit.
- Taps older than 400 days are removed by the weekly job.

## 8. Public site reads (for the Frontend stream)

All with the anon key (no session). RLS returns only live products: visible, not deleted, with a photo, in a visible category.

| Page | Query |
|---|---|
| Home | `shop_settings`; `categories` where `parent_id is null` ordered by `sort_order`; `car_makes` where `show_on_home`; `products` where `is_featured` ordered by `featured_order`, limit 8, with `product_images(path_thumb, sort_order)` |
| Category | the category plus its children; `products` where `category_id` in (that id and its child ids), with cover thumb, brand name. Filters: brand, model (use `search_products` with `q = ''` and `p_category`/`p_model`/`p_brand`). |
| Search | `rpc('search_products', { q, p_category, p_brand, p_model, p_limit: 24, p_offset })`. It matches name, code, part number (with or without dashes), brand, category and car, with words in any order and small typos allowed. |
| Product | `products` by `slug`, with `brands(name, is_oem)`, `categories(name, slug, parent:parent_id(name, slug))`, `product_images(*)` ordered by `sort_order`, `product_fitments(year_from, year_to, note, car_makes(name), car_models(name))` |
| Related | same subcategory, sharing a fitted model if any, limit 6, excluding itself |
| Shop by car | `car_models` of the make, then `search_products('', p_model => id)` |

**Search details (from `search_products`):**

- `q` is required; pass `''` to list everything that matches the filters. Capitals do not matter.
- Words shorter than 2 characters and the words `for of the and in car` are ignored. A query made only of those lists everything.
- A product matches when its normalised part number contains the query (needs 4 or more letters or digits, dashes and spaces ignored) or when **every** word matches the name, code, part numbers, brand, category or car text. Small typos are allowed **only in words without digits** (deviation 12): "brak pad" finds brake pads, but a part number or RM code must be right. Swapped letters ("swfit") are **not** matched; missing letters are. This is a documented limit.
- Order: part-number matches first, then best text match, then featured, then most recently updated.
- `p_category` also includes that category's subcategories. `p_model` includes products that fit that model, products that fit the whole make, and universal products.
- `p_limit` is limited to 1 to 60 (default 24), `p_offset` is 0 or more.
- Deleted products are never returned, not even to an admin. Hidden ones are returned to an admin only.

**Cover thumbnails for a result list:** the function returns a set of `products`, so you can embed photos in the same request:

```js
supabase
  .rpc('search_products', { q, p_category, p_brand, p_model, p_limit: 24, p_offset })
  .select('*, product_images(path_thumb, sort_order)')
```

The cover is the embedded photo with the lowest `sort_order`. Sort them in code. For a real page, list the columns instead of `*`.

Caching (the Frontend stream's call): the data supports both a static rebuild (a Cloudflare Pages deploy hook fired after admin saves, debounced) and on-demand pages with a short edge cache (for example `s-maxage=60, stale-while-revalidate=600`). The plan's promise that "changes show within about a minute" fits the second one better, and it doesn't use up the 500 builds a month.

## 9. Bulk upload from a spreadsheet (later: Phase 7 or after)

The brother fills in a Google Sheet or Excel file, downloads it as CSV or XLSX, and picks it on the admin "Import" screen. Everything is checked **in the browser first**, with a preview. Nothing is saved until he taps "Import 148 products".

**Columns** (header row, in any order, matched case-insensitively):

| Column | Required | Example | Notes |
|---|---|---|---|
| `code` | No | RM1023 | Empty creates a new product. A filled code updates that product. |
| `name` | Yes | Front brake pads | |
| `category` | Yes | Brakes | Top-level category name |
| `subcategory` | No | Brake pads | Must sit under that category |
| `brand` | No | Bosch | |
| `part_number` | No | AB-1234-C | |
| `other_part_numbers` | No | XY-5678; ZZ9012 | Separated by `;` |
| `fits` | No | Maruti Swift 2018-2023; Maruti Dzire 2017+; Hyundai | Separated by `;`. Each entry is Make [Model] [from-to or from+], with an optional note in brackets: `Maruti Swift 2018-2023 (Petrol)` |
| `fits_all_cars` | No | yes / no | |
| `description` | No | | |
| `stock` | No | in stock / on order | Defaults to in stock |
| `featured` | No | yes / no | |
| `show` | No | yes / no | Defaults to yes |

**Preview screen:**

- Green rows will be created, blue rows will be updated, and red rows have a problem, with the reason in plain words ("Row 14: category 'Brkes' not found. Did you mean Brakes?").
- Names that don't exist yet, such as a new brand, make or model, are listed with an "Add these 3 new brands" tick box. Unknown categories are never created silently.
- Saving goes in batches of 50 rows (insert or update, then `set_product_fitments` for each), with a progress bar. A failure stops the run and reports which rows were saved.
- The preview must apply the same rules as section 3, including: at most 10 other part numbers, name 2 to 120 characters, and one fitment row per make, model and years (see the note rule above).

**Photos for imported products:** on a second screen he picks many photos at once, named after the code (`RM1023.jpg`, `RM1023-2.jpg`). Each goes through the normal photo pipeline and is attached to its product. If the brother's PDFs arrive first, we can turn them into this spreadsheet format for him.

## 10. Error messages (Postgres code to what the admin sees)

| Code | Meaning | Show |
|---|---|---|
| `23505` | duplicate: a name, a web address (slug), a photo path, or the same car and years twice in `set_product_fitments` | "That name or web address is already used"; for fitments show the database message, which is readable |
| `23503` | still in use, or wrong reference | "This is still used by N products" / "That model isn't a Maruti model" |
| `23514` | check failed (length, years, 6 photos, depth, phone format, tap fields) | See the note below |
| `23502` | a required value is missing (for example a fitment with no make, or a product with no category) | "Please fill in the missing field" |
| `42501` | not allowed. Either the message is "Not allowed" (a non-admin called an admin function), or "new row violates row-level security policy" (for example a tap for a product that is not live, or a visitor trying to write), or "permission denied for table …" (a visitor reading an admin table) | "Your login doesn't have admin access" |
| `P0002` | `duplicate_product` could not find the product (or it is deleted) | "That product no longer exists" |
| `PGRST116` | `.single()` found no row, or more than one | Depends on the call. After a save it usually means "Not saved". |
| `22P02` | not a valid id (uuid) | A bug in the form, not for the admin to see |
| `PGRST301` / 401 | session expired | Send to login, and keep the unsaved form in sessionStorage |
| network | offline | "No internet. Your changes are kept, tap Retry" |

**Note on `23514`.** The approved contract said the database message is "written to be readable". That is true only for the messages written by hand (the three below, and the fitment message in section 3): "A product can have at most 6 photos", "A subcategory cannot have its own subcategories", and "This category has subcategories, so it cannot be moved under another one". For the plain column rules (name length, description length, part number length, more than 10 other part numbers, years, phone, WhatsApp, `page_path`, `source`) Postgres sends its standard text, such as `new row for relation "products" violates check constraint "products_name_check"`. The admin form should therefore **check the rules itself first** (the table in section 3) and show its own sentence, and map the constraint name in `error.message` to a sentence for anything that slips through. Constraint names are Postgres's defaults (`<table>_<column>_check`, or `<table>_check` for a rule across columns, such as the alternative part numbers count and the year order). Confirm them on the real project.

**Two silent cases to handle in code:**

- An `update` or `delete` by a non-admin changes 0 rows and raises no error, because RLS hides the rows. After a save, ask for the row back and treat an empty answer as "Not saved".
- `trash_product`, `restore_product` and `reorder_product_images` do nothing, with no error, for ids that do not exist.

## 11. Storage buckets and rules (for reference; full detail in storage.md)

Created by migration 4. Both buckets are public (files readable by URL, no token).

| Bucket | Size cap per file | Allowed types |
|---|---|---|
| `product-images` | 400,000 bytes | `image/webp`, `image/jpeg` |
| `site-images` | 600,000 bytes | `image/webp`, `image/jpeg`, `image/svg+xml`, `image/png` |

Four policies on `storage.objects` (all for logged-in users who are admins, and only for those two buckets): list (select), upload (insert), replace (update) and delete. Visitors and non-admins can do none of them. The size and type caps are enforced by Supabase's Storage service, not by Postgres, so they are checked only on the real project.

## 12. What was checked, and what was not

- **Checked on a throwaway Postgres 16** with a stand-in for Supabase's roles, `auth` and `storage` schemas: `bash supabase/tests/run.sh` (819 assertions on 28 Nov 2026, covering every rule in this document, the seed and its wipe).
- **Checked through real PostgREST v12.2.3** with real supabase-js: `scripts/local-backend.sh smoke` (38 checks: the public queries in section 8, the raw `fetch` tap in section 7, admin calls, storage stubs, and the real weekly Worker run end to end).
- **Not checked until the real project exists:** real sign-in, invite and reset emails (GoTrue); Storage's size and type limits and its own owner checks; whether the storage policies and the `find_orphan_files` read of `storage.objects` behave the same on Supabase's real `storage` schema; Supabase's real default grants (migration 5 states them, so the result should be the same); Supabase's API gateway in front of PostgREST (the local gateway imitates it); PostgREST's exact error text on the hosted version.
