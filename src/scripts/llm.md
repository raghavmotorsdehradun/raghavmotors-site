# src/scripts

Client-side vanilla TypeScript for the public pages (no framework). Astro bundles each file when a component, page or layout does `<script>import '../scripts/x'</script>`. Files without such an import are libraries imported by other scripts. Admin code is not here (`src/admin`).

## Files
Always loaded (from `layouts/Base.astro`; the first four also from `layouts/ArticlesLayout.astro`):
- `analytics.ts`: PostHog, public pages only. Exports `track(event, props)`, `productRef`, `redact`, `cleanUrl`; queues events until the library loads on idle. Off outside the live host unless `?phtest=1`; `?notrack=1` opts a browser out. Read `docs/analytics.md` before adding an event.
- `taps.ts`: one delegated click listener for `[data-tap]` links (`data-source`, `data-product`); fire-and-forget keepalive fetch to PostgREST `enquiry_taps`. No-op in SAMPLE mode. Exports `trackTap` (used by enquiry.ts, lead-sheet.ts). Uses `lib/config`.
- `reveal.ts`: one IntersectionObserver. Blocks below the fold (`main section`, `[data-reveal]`, `a.card`, `a.row`, `li.bin`) get `.rv` then `.is-in`; kids cascade (`.rv-kid`, `--si`); `[data-stagger]` children; section titles and `.sec-head` lines. Skips `[data-hero]`, `[data-df]`, `[data-band]`, `[data-feat]`, dialogs, `[data-no-reveal]`. CSS in `styles/motion.css`. Content stays visible without JS.
- `parallax.ts`: `[data-parallax="0.12"]` (px per px scrolled) and optional `data-parallax-rotate`; writes the `translate`/`rotate` properties; via scroll-engine.
- `scroll-fx.ts`: image unveil (`[data-img-reveal]`, `[data-fx-panel]`), echo type (`[data-fx-echo]`), pointer light (`[data-light]`, tappable `.glass-card`, and the header's glass; writes `--mx/--my`; mouse only), grid column stagger (`[data-fx-grid]`). CSS in `styles/scroll-fx.css`.
- `car-pill.ts` (Base and `pages/cars/index.astro`): remembers the car from the URL/cars pages/search, fills `[data-car-empty]`/`[data-car-label]`, offers "show parts for my car", adds `?model=` to catalogue links.
- `my-car.ts` (Base): fills `[data-my-car]` strips and the `CarDialog`; handles `[data-car-change]` and `[data-car-remove]`; after change navigates per page type (cars page, `[data-car-listing]`/`?model=`, otherwise reload).
Page or component specific:
- `home-motion.ts` (`pages/index.astro`): scroll choreography for hero (`[data-hero]`, `[data-car]`, `[data-bp]`, `[data-labels]`, `[data-fl]`, `[data-hero-copy]`, `[data-scan]`), brake assembly (`[data-df*]`, `[data-ly]`, `[data-tag]`, geometry from `components/home/brake-geometry.ts`), workshop band (`[data-band]`) and featured image (`[data-feat]`). Nothing attached under reduced motion.
- `scroll-engine.ts` (library): one passive scroll listener, one rAF per frame. Exports `onScroll(el, frame, measure?)`, `reduced`, `prog`, `docTop`, `f1`, `f3`, type `Frame`. Used by home-motion, parallax, scroll-fx.
- `rail.ts` (`components/home/Rail.astro`): prev/next buttons on `[data-rail]` rows.
- `reviews-row.ts` (`components/home/GoogleReviews.astro`): looping review ticker on `[data-grv]`; clones cards, tap/drag control, Read more (`[data-more]`, `[data-clamp]`).
- `work-video.ts` (`components/home/Instagram.astro`): plays the "See us at work" loop only while on screen, pauses it off screen, no autoplay under reduced motion or Save-Data; play/pause button `[data-wk-toggle]`. No-op when `WORK_VIDEO` is null.
- `find-by-car.ts` (`components/home/FindByCar.astro`): Make/Model/Show parts on `[data-fbc-*]`, and the brands-to-cars row (one history step, `history.state.fbc`); goes to `/cars/<make>/<model>`; falls back to the plain GET `/cars/go`.
- `pick-list.ts`: the site's own dropdown over a plain `<select>` (`pickList(select, {label, search, none, host?})`, call `sync()` after changing the select). `none` is a link (`href`) or an option to pick (`value`); `host` a `.pl-host` box inside a longer form; optgroups become headings. CSS in `styles/pick-list.css`. Used by: find-by-car, model-field (request, jump start), my-car (loaded on first open), battery/CarPicker.
- `search.ts` (`catalogue/SearchBox.astro`) and `search-overlay.ts` (`Header.astro`): ARIA combobox over `/api/search` (250 ms debounce, 2-letter minimum, 6 results). Overlay shows part name and makes only, never part numbers; it says "Searching…" when slow, says when it cannot load, and links to the car or category when nothing is found.
- `nav-loader.ts` (`components/NavLoader.astro`): adds `html.is-navigating` after 150 ms of a slow navigation; releases on pageswap/pageshow/pagehide/Escape/timeout.
- `filter-sheet.ts` (`listing/Listing.astro`): filter forms: model list follows make, remembers car, opens the sheet `<dialog>`, rail applies on change, live "Show N parts".
- `gallery.ts` (`product/ProductGallery.astro`): counter, dots, arrow keys over a scroll-snap track.
- `part-tabs.ts` (`product/PartDetails.astro`): tab switching, arrow keys, `#fits`, find-in-page opens the right panel, sliding underline.
- `product-car.ts` (`pages/part/[slug].astro`): swaps the car token in the product WhatsApp links (`@@CAR@@`, see `components/product/wa.ts`).
- `lead-sheet.ts` (`components/LeadSheet.astro`): price pop-up; buttons are real links, the save is a keepalive `saveEnquiry`; two Skips switch it off for 30 days. A mistyped mobile or email stops Send with a message.
- `back-closes.ts`: `backCloses(close)`: the phone's Back button closes a layer instead of leaving the page. Used by: lead-sheet.ts, the phone menu in Header.astro.
- `request-form.ts` (`enquiry/RequestForm.astro`): live message preview, models follow make, check, shrink and upload photos, save, open WhatsApp.
- `jump-start.ts` (`pages/jump-start.astro`): live message, models follow make, "Use my location".
- `workshops-form.ts` (`pages/workshops.astro`): name and mobile required, save, open WhatsApp. Message is `<form data-intro>, this is <name>. <form data-tail>` (tail "Parts list for my workshop / my fleet:"), else `data-message`.
Libraries (imported by the above, no direct page import):
- `car-context.ts`: remembered car in localStorage. Exports `CarContext`, `getCar`, `setCar`, `carKey`, `carLabel`, `carRemovedThisVisit`, `markCarRemoved`, `FitRow`, `fitsCar`. Wrapped in try/catch (private mode).
- `cars-list.ts`: `loadMakes()` fetches `/api/cars`, cached in localStorage per `<html data-v>`; type `Make`.
- `enquiry.ts`: shared glue. Exports `bindDetails(root)`, `openWhatsApp(href)` (uses `location.href` after awaits, because `window.open` after an await is blocked on iPhones), `takeOverTap(link)`, `sendEnquiry(opts)` (save then always open WhatsApp), types `Details`, `DetailsApi`, `SendOptions`.
- `enquiry-photos.ts`: `initPhotoPicker(root)`, `shrinkPhoto(file)`, consts `MAX_PHOTOS`=5, `MAX_SIDE`=1200, `BYTE_CEILING`. Lazy-loads `src/admin/photos/process.ts` for decode (EXIF, HEIC).
- `model-field.ts`: `bindModelField(form, onChange)` returns a getter for the current model; starts from the remembered car. Turns Make and Model into the site's dropdown.

## How it fits together
Pages are edge-cached and never vary per visitor, so personal state (car, details) lives in localStorage and scripts fill it in. Scroll effects all go through `scroll-engine.ts`. Forms follow one pattern: server renders a working no-JS link/GET form, the script upgrades it and never blocks WhatsApp.

## Gotchas and rules
- Transform/opacity only in scroll code; no layout reads while scrolling; respect `prefers-reduced-motion`.
- A data attribute rename needs a matching change in the component and in CSS.
- `nav-loader.ts` mentions `src/styles/transitions.css`, which does not exist; transitions are in `styles/motion.css`.

- `reviews-row.ts` creates the "Read more" button on clamped cards (it is not in the page HTML). Open/closed text: `components/OpenNowScript.astro` (inline, not a module, so there is no flash).
