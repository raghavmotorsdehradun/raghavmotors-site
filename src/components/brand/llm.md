# src/components/brand

Helpers and one component for the brand pages.

## Files
- `MoreBrands.astro`: logo grid on /brands for brands with a logo but no parts listed (`listed` = slugs to skip, `whatsapp`). Each tile opens WhatsApp with the brand's name; the first 24 show, the rest are in a `<details>`. Used by: `pages/brands/index.astro`.
- `lib.ts`: Key exports: (brand URLs come from `routes.brands` / `routes.brand` in `lib/routes.ts`, used directly here); `brandsWithParts(data, brands)`: brands with at least one product and their part count, in brand-list order; `joinNames(names)`: "Hella, Bosch and Philips"; `BrandInGroup`, `BrandGroup` types; `brandGroups(data, tree, list, min=5)`: groups for /brands: each main category with its brands that have parts. Used by: `pages/brands/index.astro`, `pages/brands/[slug].astro`, `src/lib/seo/sitemap.ts`.

## Gotchas and rules
- Reads only through the `DataSource` interface (`src/lib/data`); never name a brand in code. Brand logos come from `src/content/brands.ts`.
