# src/components/product

Parts of the product page (`src/pages/part/[slug].astro`) and its WhatsApp message builders.

## Files
- `wa.ts`: pure, server side. Key exports: `PRICE_LABEL` ("Get price on WhatsApp"), `CAR_TOKEN`/`CAR_TOKEN_ENCODED` (placeholder the browser swaps for the visitor's car), `CAR_PROMPT`, `YEAR_PROMPT`, `photoRequest(settings, p)`, `optionsLine(p)`, `productLinks(settings, p)` (all WhatsApp links for the page and bar), `fitQuestion`, `fitQuestionWithCar`, `contextMessage({what, car?, typed?})`. Used by: ContactBar, ContactLink, pages/search, part/[slug], category/[slug], cars/[make]/[model]. Client twin: `scripts/product-car.ts`.
- `ProductGallery.astro`: CSS scroll-snap 1:1 gallery with counter and indicators. Props: `images`, `name`, `product?`. Old `/sample/` drawings count as no photo. Loads `scripts/gallery.ts`.
- `PartDetails.astro`: tabs Details, Fits cars, Part numbers (first open, others `hidden="until-found"`). Props: `p: ProductDetail`, `specs`, `linkable?`. Loads `scripts/part-tabs.ts`. Contains a make-name map for display.
- `FitTable.astro`: fitments grouped by maker, each a closed row. Props: `fitments`, `universal`, `bare?`, `linkable?`. Used by: PartDetails.
- `BoughtWith.astro`: "Usually bought with:" line of 2 or 3 text links under the product actions. Props: `p: ProductDetail`, `data: DataSource`. A table `COMPANIONS` maps the part's category slug to companion category slugs (brake pads to discs and brake fluid, oil filter to engine oil and air filter, and so on); each link is the first live part of that type that fits the same car (`p.modelIds[0]`); `ANY_CAR` types (brake fluid, engine oil, gear oil, coolant) need no car, so a part with no car links gets only those. At most three parallel `listProducts` reads; renders nothing when none are found. Used by: pages/part/[slug].
- `PartNotFound.astro`: unknown/hidden part page with ways forward. Props: `slug?`.

## Gotchas and rules
- No prices; the button says what a tap gets. The RM code is not shown to customers.
- General-fit parts never get a car appended to WhatsApp messages.
