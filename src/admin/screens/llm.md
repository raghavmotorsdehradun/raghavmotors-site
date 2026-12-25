# src/admin/screens

One file per admin screen, mounted by `admin/App.tsx` from the hash route. Each screen reads `useAdmin()` (store, catalogue, toast, confirm, reload, go) and renders Preact with plain CSS classes defined in `src/styles/admin.css` and the CSS files in this folder.

## Files
- `Home.tsx`: `Home()` only three entries, each with one status line: Leads (new, follow-ups due), Bestsellers (how many on the home page), Review counts (Google, Justdial). A number that cannot load is left out, never shown as 0. Do not add to this screen; new tools go in More.
- `Products.tsx`: `ProductsScreen`. Searchable, filterable list (status, category, brand, make, model, photo, stock, price, changed, sort) paged by 50; filters live in the hash query via `readQuery`/`writeQuery`; bulk actions (status, stock label, move to category). Type `Filters`.
- `product/`: the product editor, see [product/llm.md](product/llm.md).
- `Categories.tsx`: `CategoriesScreen` add, rename, hide, reorder, remove (shop-made and empty only) for categories and subcategories.
- `Featured.tsx`: `FeaturedScreen` (route `#/bestsellers`), `shownCount(cat)` for Home. Orders the home page "Our bestsellers" row (max 12). With nothing saved it starts from `lib/data/bestsellers.json`.
- `Leads.tsx`: `LeadsScreen` and `LeadDetail`, plus `newLeadsCount()` for the tab badge. Two views: People (one row per person, CSV export) and Enquiries (one row per ask); filters, follow-up date, notes, status, WhatsApp reply with saved replies, photo view, delete. Uses `data/enquiries-api.ts`. Styles `leads.css`.
- `followups.tsx`: `FollowTag`, the follow-up date tag on lead rows.
- `Asked.tsx`: `AskedScreen` most asked products and part requests (30/90 days or all); exports `sinceOfSpan`, `shortName`.
- `Sources.tsx`: `SourcesScreen`, titled Analytics (route `#/analytics`, `#/sources` still works). Taps are taps, not confirmed messages. Short first view: time switch, totals, top pages, by town; by button, by kind of page and time of day are closed `<details>`. Periods 7/30/90 days with change against the previous equal period; top pages (row opens a per-day view at `#/analytics?page=<path>`, a real history entry so Back works) and town (taps on `/delivery/<town>` pages, not the visitor's place), hour of day and weekday in India time. Counting is in the browser (`data/sources-lib.ts`). Plain CSS bars, no chart library. Styles `sources.css`.
- `PhotoQueue.tsx`: `PhotoQueueScreen`, `buildQueue`. Products without own photo, most asked first; take or pick a photo, prepare it with `photos/pipeline.ts`, upload as cover.
- `Replies.tsx`: `RepliesScreen` saved WhatsApp replies with `{name}` and `{part}` placeholders.
- `LowStock.tsx`: `LowStockScreen`, products at or below their "running low at" number.
- `History.tsx`: `HistoryScreen`, paged change log. `Deleted.tsx`: `DeletedScreen`, recently deleted (30 days) with restore. `More.tsx`: `MoreScreen`, only a menu of what has no tab and no place on Home, in named groups (Website, Products, Customers, Records and account), least used last in each, sign out at the end. No forms here.
- `Website.tsx`: `ReviewsScreen` (`#/reviews`, opened from Home: Google and Justdial number fields with the number on the site now, links to look them up, one Save that writes only what changed through `store.settings.setReviewCounts`, asks before leaving with unsaved numbers; a plain message and disabled fields while the database has no columns) and `LookScreen` (`#/look`: Dark / Light `Segmented`, saves on tap through `store.settings.setTheme`; "Preview first" links open `/?theme=dark|light` on the public site).
- `common.tsx`: `PageHead`, `siteHref` (public page address, also from `admin.<domain>`), `readQuery`, `writeQuery`, `errText`, `useTitle`.
- `leads.css`, `extra.css`: styles for Leads and for follow-ups, replies, most asked and the photo queue. Tokens only (`src/styles/tokens.css`). WhatsApp green only on WhatsApp actions. Light overrides for these files live in the LIGHT ADMIN block of `src/styles/admin.css`.

## How it fits together
Phone first: touch targets are at least 44px and nothing may scroll sideways at 360px. `App.tsx` loads `ProductEditor`, `Leads`, `LowStock`, `Asked`, `Sources`, `PhotoQueue` and `Replies` lazily. The other screens are imported directly. Screens never call Supabase themselves except through `store` and `data/enquiries-api.ts`.

## Gotchas and rules
- Screens that hold a draft (editor, Featured, lead note) call `useLeaveGuard`.
- Part pages for leads open `/part/<product_ref>`; the product code (RM...) is admin-only.
- Prices shown here are admin-only; never copy them to public components.

## Subfolders
- `product/`: product editor sections and model, see [product/llm.md](product/llm.md)
