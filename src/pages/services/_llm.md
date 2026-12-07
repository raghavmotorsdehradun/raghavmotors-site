# src/pages/services

- `index.astro`: `/services`. Lists the shop's services from `content/shop.ts` (`services`) with copy from `content/service-copy.ts` (`serviceBySlug`).
- `[slug].astro`: `/services/<slug>`. One service (local SEO pages such as car service, battery replacement, roadside help). Plain head, two numbered panels (what the job covers, ask us), links to related parts categories and other services, FAQ with JSON-LD (`faqsFor`, `faqPage`), BreadcrumbList only in JSON-LD. Facts from settings and `content/shop.ts`. Unknown slug rewrites to the 404 page.

## Gotchas and rules
- Jump start prices ("starts at") come only from `content/shop.ts`; do not retype them in pages. No other prices.
