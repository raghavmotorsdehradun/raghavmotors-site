# src/pages/part

- `[slug].astro`: `/part/<slug>`, the product page. Top: photos beside the buy box (brand and category, name, part number chip, makers it fits, stock label, "Ask on WhatsApp" with prefilled message, "Call the shop"). Below: tabs Details (about and specs via `lib/specs.ts`), Fits cars (grouped by maker, `fitSummary`), Part numbers; then "Not sure it fits?" and related parts. Under the actions it renders `components/product/BoughtWith.astro` ("Usually bought with:" links). JSON-LD Product without price. Data: `getProductBySlug`, `getAlternatives(6)` ("Same part, other brands": only provable matches, rules in `lib/data/same-part.ts`), `getRelated`, `getBrands`, `getCarPartCounts`, `getMakes`. Old slugs map to current ones through `lib/data/part-slug-redirects.json` (301). Unknown slug: HTTP 404 with a noindex "Part not found" page. Discontinued parts still render.

Title and meta description come from `lib/seo/product-meta.ts` (unique across all 9,633 parts; check with `node scripts/seo-audit.mjs <base-url>`). Product JSON-LD gets the page summary as description when the part has none.

## Gotchas and rules
- Never show prices or the RM shop code; never claim the part is sourced from anywhere. Non-stock label is "Available on order".
- Product page routes are the largest part of the sitemap (`parts` map in `lib/seo/sitemap.ts`).
