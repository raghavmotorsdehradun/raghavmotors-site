# src/components/seo

Structured data and meta helpers.

## Files
- `schema.ts`: JSON-LD builders (real facts only; no aggregateRating, no offers/prices). Key exports: `businessSchema(settings)`, `websiteSchema`, `breadcrumbSchema(crumbs)`, `productSchema(p, path)`, `productCrumbs`, `jumpStartSchema`, `serviceSchema(name, slug, description)`, `contactPageSchema`, `faqSchema(items, path)`, `brandListSchema`, types `Crumb`, `Faq`. Used by: both layouts and most pages.
- `JsonLd.astro`: emits `<script type="application/ld+json">`, escaping `<`. Props: `data` (object or array). Used by: layouts.
- `CustomerWords.astro`: 2 or 3 real reviews (exact fragments of `content/reviews.ts`, the build throws otherwise) and optional reel covers, on service pages (`proof` in `content/service-copy.ts`) and /delivery/mussoorie.
- `Faq.astro`: visible FAQ as `<details>` (answers always in the HTML). Props: `items`, `heading?`, `id?`, `split?`. Pass the same items to `faqSchema`. Used by: pages/jump-start, category/[slug], services/[slug].
- `meta.ts`: `clip(text, max=158)` trims descriptions. Used by: layouts and several pages.

- Product titles, descriptions and the sitemap date helper live in `src/lib/seo/` (`product-meta.ts`, `catalogue-date.ts`), not here.

## Gotchas and rules
- Founding year 2000 is the owner's fact. Do not add review markup (against Google's rules for self-serving reviews).
