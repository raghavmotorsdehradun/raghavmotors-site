# src/components/articles

Components for the car guides section (/articles). Styles live in `src/styles/articles.css` (class prefix `ag-`); the page shell is `src/layouts/ArticlesLayout.astro`. Article data comes from `src/lib/articles.ts` (Markdown in `src/content/articles`).

## Files
- `ArticlesHeader.astro`: slim header: logo + "Guides", Topics menu (`<details>`, hook `data-ag-menu`), search button opening a `<dialog>` that searches `/articles/search-index.json` client-side (hooks `data-ag-search*`, `data-ag-q`, `data-ag-results`, `data-ag-none`, `data-ag-status`, `data-index`), Visit the shop, Call/WhatsApp from 1024 px. Props: `settings`, `topic?` (marks the current topic). Has its own inline script. Used by: layouts/ArticlesLayout.
- `ArticlesFooter.astro`: slim footer (topics, link back to shop, address, phones). Props: `settings`. Used by: layouts/ArticlesLayout.
- `ArticleCard.astro`: one article as a link. Props: `article: Article`, `variant?: 'lead'|'tile'|'row'|'mini'`, `eager?`, `class?`. Imports `articles.css`. Used by: pages/articles/index, pages/articles/[slug], pages/articles/topic/[topic].
- `GuideLinks.astro`: quiet "Guides" pointer on shop pages; links open in a new tab; renders nothing when no guide fits. Props: `title?`, `slugs?`, `shopLink?`, `categories?`, `n=3`, `inline?`, `cards?`, `class?`. Used by: pages/jump-start, request, part/[slug], category/[slug], services/[slug].
- `GuidesCarousel.astro`: home "Car guides" scroll-snap row (featured first, then newest). No props. Used by: pages/index.

## Gotchas and rules
- Guide links from the shop open in a new tab so the shop page stays put.
- Guides use the shop tokens but their own header/footer; do not import shop Header/Footer here.
