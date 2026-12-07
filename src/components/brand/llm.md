# src/components/brand

Helpers for the brand pages (no Astro components here).

## Files
- `lib.ts`: Key exports: `brandsPath`, `brandPath` (aliases of `routes.brands` / `routes.brand`, noted in the file as mirrors until merged); `brandsWithParts(data, brands)`: brands with at least one product and their part count, in brand-list order; `joinNames(names)`: "Hella, Bosch and Philips"; `BrandInGroup`, `BrandGroup` types; `brandGroups(data, tree, list, min=5)`: groups for /brands: each main category with its brands that have parts. Used by: `pages/brands/index.astro`, `pages/brands/[slug].astro`, `src/lib/seo/sitemap.ts`.

## Gotchas and rules
- Reads only through the `DataSource` interface (`src/lib/data`); never name a brand in code. Brand logos come from `src/content/brands.ts`.
