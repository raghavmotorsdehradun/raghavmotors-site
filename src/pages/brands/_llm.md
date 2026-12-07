# src/pages/brands

- `index.astro`: `/brands`. Every brand with parts, grouped by main category (data via `components/brand/lib`: `brandsWithParts`, `brandGroups`), a moving CSS ticker of logo tiles per group (no JS, holds still on hover or focus, still under reduced motion), and an A to Z list of plain links. Logos from `content/brands.ts` (`brandLogoFor`, `brandRank`). Tiles link to `/brands/<slug>?category=<slug>`.
- `[slug].astro`: `/brands/<slug>` one brand's parts via `listProducts({ brandIds })` and `getFacets`. `?category=<slug>` narrows and is its own indexable page; any other filter makes it noindex. Out-of-range `?page=` and empty category redirect (302). Trailing slash 301.
