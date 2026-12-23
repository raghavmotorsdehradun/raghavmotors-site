# src/components/listing

The shared product listing frame used by category, search and shop-by-car pages: sticky filter rail on desktop, filter sheet and type tabs on phones.

## Files
- `Listing.astro`: the frame. Props: `spec: FilterSpec`, `action`, `hidden?`, `clearHref`, `countQ?`, `countCategory?`, `countModel?`, `total?`, `car` (short + data) , `carClearHref`, `tabs?: Chip[]`, `typeRail?`, `typeTitle?`, `heading`, `active: Chip[]`. Composes CarFilterBar, FilterSheet, FilterRail, TypeRail, MyCar, Chips and a slot for results. Loads `scripts/filter-sheet.ts`. Used by: pages/search, category/[slug], cars/[make]/[model].
- `FilterRail.astro`: desktop (1000 px+) GET form rail. Props: `action`, `hidden?`, `clearHref`, `activeCount` + FilterSpec. Used by: Listing.
- `FilterGroups.astro`: the filter groups (car make/model/year, one type, brands, sizes) drawn from one source for rail (`fold`) and sheet. Props: `idp`, `fold?`, `withYear?` + FilterSpec (`makes`, `model`, `types?`, `brands?`, `sizes?`). Field names equal the URL params (`model`, type param, `brand`, `size`). Used by: FilterRail, catalogue/FilterSheet, Listing.
- `ResultGrid.astro`: 2-col phone, 3-col beside rail (4-col from 1360px), 4-col wide grid of tiles. Props: `items`, `settings`, `eagerFirst=2`, `label`, `wide?`, `car?`. Used by: pages/search, category/[slug], cars/[make]/[model], brands/[slug].
- `ProductTile.astro`: whole-tile link: square photo with brand, name, key spec, fit, stock and a lime "Get price" (garv, 7 Dec 2026). Props: `product`, `settings`, `eager?`, `fits?`, `partNo?` (from `tileLines` in catalogue/lib.ts, worked out by ResultGrid). The part number shows only on tiles that would otherwise read the same (garv, 23 Dec 2026). Used by: ResultGrid.

## Gotchas and rules
- `FilterSpec` type lives in the filter components; keep field names equal to what `catalogue/lib.ts` `resolveFilters` reads.
- `Listing.astro` shows a "Pick your car" prompt (`.carask`, a `[data-car-change]` button) above the results on phones and tablets (under 1000px; on desktop the MyCar strip asks instead) when the list has over 50 parts and no `?model=` (garv, 7 Dec 2026). With a car remembered but not applied, the MyCar strip / car pill still offer "Only for my <model>".
