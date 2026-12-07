# src/pages/cars

Shop by car. The folder `[make]/` (dynamic make and model routes) is covered here.

## Files
- `index.astro`: `/cars`. Makes that have parts, with logo badges (`content/make-logos.ts`) and part counts. Data: `getMakes()`, `getCarPartCounts()`.
- `go.ts`: `GET /cars/go?make=&model=`, the no-JS target of the home "Find parts for your car" form. 302 to `/cars/<make>/<model>`, `/cars/<make>`, or `/cars`; the target is validated against the real make and model lists, so it never redirects off-site. A static route, so it wins over `[make]`.
- `[make]/index.astro`: `/cars/<make>`. Models of a make with counts. Not found makes 404; empty ones noindex. Data: `getMakeBySlug`, `getCarPartCounts`.
- `[make]/[model].astro`: `/cars/<make>/<model>`. Parts that fit the car in the shared listing frame (filter rail on desktop, sticky bar and sheet on phones, tile grid). Filters `?category= ?brand= ?size= ?page=`. Uses `getMakes({ includeEmpty: true })` so a model with no linked parts still resolves to an "Ask us" page (noindex). Marks the page as the visitor's car (`data-set-car`, read by `scripts/car-pill.ts`). Canonical drops filters. Out-of-range pages 302.

## Gotchas and rules
- When two makes share a model slug, filter values use `make~model` keys (`modelKey` in `components/catalogue/lib.ts`).
- A part appears under a car only when the catalogue links it; nothing is guessed.

## Model + category pages (Dec 2026)
- `[make]/[model].astro` with a category (no brand/size filter) gets its own title (`<Car> <Category> in Dehradun`, degrades to fit 62 chars with the suffix), H1 `<Category> for <Car>`, a data-built intro (count + brands from facets) also used in the description, ItemList JSON-LD (page 1), BreadcrumbList. Indexable when one category, page 1 and >= 3 parts; self-canonical with `?category=`. The same URLs are in sitemap-cars.xml via `getModelCategoryCounts()` (top-level categories with >= 3 parts per model).
- `go.ts` also takes `car=<make>/<model>` and an optional `category` (kept only if a real category slug).
