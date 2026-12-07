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
