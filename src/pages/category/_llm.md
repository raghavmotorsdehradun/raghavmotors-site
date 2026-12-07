# src/pages/category

- `[slug].astro`: `/category/<slug>` for a top-level category or a subcategory. Server-rendered, works without JS. Filter rail on desktop, sticky bar plus sheet on phones, tile grid with counts on every filter (`getFacets`, with `typeParentId` for the type counts). Step picker: a main category with several types first shows its types when the URL has no query; `?all=1` (or any filter) shows the whole category's parts. Filters in the URL: `?model=` `?brand=` (repeatable) `?size=` (repeatable) `?sub=` (the form sends this and the page redirects to that subcategory's URL) `?page=`. Uses `PAGE_SIZE`, `withQuery`, `pageOverflow` from `components/catalogue/lib`. Copy and FAQ JSON-LD from `content/seo-copy.ts` (`categoryCopy`, `categoryTitle`, `faqPage`). Unknown or hidden slug: 404. Filtered and later pages are noindex (`noindex={filtered}`); canonical is the clean URL.

## Gotchas and rules
- Empty subcategories redirect (302) rather than render an empty list.
- No prices; every tile leads to the part page, which has the WhatsApp and call actions.
