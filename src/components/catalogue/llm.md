# src/components/catalogue

Building blocks for the browse flows (categories, shop by car, brands, search): page band, step trail, pickers, pager, request box and the URL/query helpers they share. Everything is server-rendered from URL params so pages stay cacheable.

## Files
- `lib.ts`: shared helpers (also used by `/api/search` and admin screens). Key exports: `PAGE_SIZE` (24), `withQuery(path, params)`, `modelKey(makes, make, model)`, `findModel(makes, key)`, `Filters` + `resolveFilters(...)` (read ?model, brand, size, type from the URL), `pickBrands`, `pickSizes`, `cleanQuery`, `isSearchable`, `withoutTrailingSlash(url)`, `pageOverflow`, `pageNumber`, `dropLookAlikes`, `tileLines(items, car)` (fit line per tile, plus the part number for tiles that would read the same), `searchHelp(data, makes, q)` (links for a search with no results), `topModels`, `listingTitle`, `carName`, `sampleDrawing(slug, parent)` (category drawing path), `categoriesWithParts`, `requestHref`. Reads only through the data layer.
- `PageBand.astro`: dark spotlight band: crumbs, title, text, optional picture(s) (category photos on a rounded plate, `sampleDrawing()` now returns the photo URL). Props: `title`, `crumbs`, `text?`, `art?` (string or up to five), `eyebrow?`, `noCrumbs?`, `tall?`, `badge?: MakeBadge`. Uses `data-parallax`. On phones (under 640px) a tall band with parts (`tall` plus several art pieces, for example order-service and workshops) puts the title and text full width and the parts under them, on the right. Used by: workshops, order-service, categories, category/[slug], cars index/make/model, brands index/slug.
- `Crumbs.astro`: breadcrumb trail. Props: `items`. Used by: PageBand.
- `Steps.astro`: step trail (maker, model, parts / category, type, parts). Props: `steps`, `label`. Used by: categories, category/[slug], cars index/make/model.
- `PickGrid.astro`: labelled tiles for picker steps (makes, models). Props: `items`, `label`, `size?: 'lg'|'sm'`. Used by: cars/index, cars/[make]/index.
- `RangeGrid.astro`: showroom tiles for categories and types. Props: `items`, `label`, `numbered?`, `compact?`. Used by: categories, category/[slug], cars/[make]/[model].
- `TypeRail.astro`: row of type stops above a listing. Props: `items`, `label`, `variant?: 'row'|'list'`, `title?`. Inline script scrolls current into view (`data-type-rail`). Used by: listing/Listing, category/[slug].
- `Chips.astro`: refine/active chips. Props: `chips`, `label`, `removable?`. Used by: listing/Listing, category/[slug], brands/[slug].
- `CarFilterBar.astro`: "My car" pill + Filter button. Props: `carShort?`, `car?`, `clearHref`, `activeCount`. Hooks `data-car-pill`, `data-car-listing`, `data-filter-open`. Used by: listing/Listing. Behaviour: `scripts/car-pill.ts`, `my-car.ts`.
- `FilterSheet.astro`: phone filter `<dialog>` (plain GET form without JS via `#filters` :target). Props: `action`, `hidden?`, `clearHref`, `countQ?`, `countCategory?`, `countModel?` plus the `FilterSpec`. Used by: listing/Listing. Behaviour: `scripts/filter-sheet.ts`.
- `Pager.astro`: `?page=N` paging, outline "load more" style button. Props: `page`, `hasMore`, `prevHref`, `nextHref`. No totals. Used by: search, category/[slug], cars/[make]/[model], brands/[slug].
- `RequestBox.astro`: "Can't find your part? Ask us." box linking to /request with prefill. Props: `variant?: 'end'|'empty'`, `part?`, `category?`, `q?`, `heading?`, `text?`. Used by: search, categories, category/[slug], cars index/make/model, brands index/slug.
- `SearchBox.astro`: GET /search field with type-ahead. Props: `q?`, `model?`, `autofocus?`, `id?`. Loads `scripts/search.ts`. Used by: pages/search.

## Gotchas and rules
- Wording rule: "Can't find your part? Ask us." only; never imply sourcing.
- Filters are plain form fields named as URL params so no-JS GET works; keep names in sync with `listing/FilterGroups.astro`.
