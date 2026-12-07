# src/pages/articles

The car guides section. Content is Markdown in `src/content/articles` (schema in `src/content.config.ts`), read through `src/lib/articles.ts`. Rendered in `layouts/ArticlesLayout.astro`. On `articles.<domain>` the middleware rewrites `/` to `/articles` and `/x` to `/articles/x`.

## Files
- `index.astro`: guides home: featured and newest articles, topic list, search. Sets `Cache-Control: public, s-maxage=60, stale-while-revalidate=600`. Server-rendered on purpose (prerender would skip the host-aware middleware).
- `[slug].astro`: one article. Renders quick answer, contents, "Parts for this job" (up to 4 products per `shopCategories` category via `listProducts`), ask box, FAQ, photo credit, related guides, JSON-LD (Article, FAQ, breadcrumbs). Frontmatter drives everything; sources are kept in frontmatter and not shown. Unknown slug rewrites to the 404 page. Same Cache-Control as above.
- `search-index.json.ts`: `/articles/search-index.json`, rows from `searchRows()` for the client-side guide search. `max-age=300, s-maxage=3600`.
- `topic/`: see [topic/_llm.md](topic/_llm.md).

## Gotchas and rules
- Drafts (`draft: true`) are hidden in production unless `PUBLIC_SHOW_DRAFTS=true`.
- Photos need credit, license and source URL in frontmatter (schema enforces it); image files live under `public/articles/img/` as `<slug>-400|800|1200.webp`.
- Guide links are built with `routes.articles.*` so they are absolute when `PUBLIC_ARTICLES_URL` is set.
