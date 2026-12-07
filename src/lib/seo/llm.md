# src/lib/seo

Sitemap generation.

## Files
- `sitemap.ts`: `SITEMAPS` (`pages`, `categories`, `cars`, `brands`, `parts`, `articles`), type `SitemapName`, `sitemapIndex()` (the `/sitemap.xml` index) and `sitemap(name)` (one `urlset` Response). Pulls data from `getData()`, `content/shop` services, `lib/articles` and `components/brand/lib`. Only indexable pages go in: no search, no filtered views, no car models without parts. `lastmod` for parts is emitted only when dates differ between products. Guides use their own absolute address when `PUBLIC_ARTICLES_URL` is set. Used by: `pages/sitemap.xml.ts`, `pages/sitemap-[name].xml.ts`.

## Gotchas and rules
- Responses carry `Cache-Control: public, max-age=0, s-maxage=3600`.
- Adding a page type means adding its name to `SITEMAPS` and a case in `urlsFor`; the `[name]` route rejects unknown names with 404.
