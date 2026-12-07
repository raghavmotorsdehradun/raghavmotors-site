# src/lib/seo

Sitemap generation.

## Files
- `sitemap.ts`: `SITEMAPS` (`pages`, `categories`, `cars`, `brands`, `parts`, `articles`), type `SitemapName`, `sitemapIndex()` (the `/sitemap.xml` index) and `sitemap(name)` (one `urlset` Response). Pulls data from `getData()`, `content/shop` services, `lib/articles` and `components/brand/lib`. Only indexable pages go in: no search, no filtered views, no car models without parts. `lastmod` for parts is emitted only when dates differ between products. Guides use their own absolute address when `PUBLIC_ARTICLES_URL` is set. Used by: `pages/sitemap.xml.ts`, `pages/sitemap-[name].xml.ts`.

- `catalogue-date.ts`: `CATALOGUE_DATE` (committed constant: when the bundled catalogue was last regenerated) and `lastmodFor(updatedAt?)` (the later of a page's own updatedAt and that date, as ISO). Used by the `parts`, `categories` and `brands` sitemap cases; apply it to `pages` and `cars` too if wanted. Refresh with `node scripts/stamp-catalogue-date.mjs` after the catalogue is rebuilt and committed (it reads `git log` of `catalogue.gen.json`; never at request time, because Cloudflare builds from a shallow clone).
- `product-meta.ts`: `productTitle(p, shopName)`, `productMeta(p, shopName)` (`description` for the meta tag, at most 158 characters, always ends with the call to action; `summary` for JSON-LD when the product has no description), `optionPartNumbers(p)`. Built only from data the part has: brand, type, self-explaining specs (capacity, viscosity, power, bulb type), part number, cars. Used by: `pages/part/[slug]`.

## Gotchas and rules
- Parts `lastmod` is the catalogue date or a later shop edit, never "today". Do not add a lastmod you cannot back with a real change.
- Responses carry `Cache-Control: public, max-age=0, s-maxage=3600`.
- Adding a page type means adding its name to `SITEMAPS` and a case in `urlsFor`; the `[name]` route rejects unknown names with 404.
