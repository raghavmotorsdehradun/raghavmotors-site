# src/components/home

Sections of the home page (`src/pages/index.astro`) plus the geometry used by the hero and the brake assembly. Motion for the hero and disc is in `src/scripts/home-motion.ts`.

## Files
- `Hero.astro`: hero where the logo car drives in and, on scroll, drives off; real category call-outs, scan line, floor lines, words. Props: `settings`, `tree: CategoryNode[]`. Marked `[data-hero]` (header tone switch); hooks `data-car`, `data-bp`, `data-fl`, `data-lab`, `data-labels`, `data-hero-copy`, `data-open-now`. Uses `car-geometry.ts`, `content/shop.ts`, `content/reviews.ts`. Inline script gets `shopHours` via `define:vars`. Also shows one quiet seasonal line (`seasonal` from `content/seasonal.ts`, picked by `seasonalFor()` at render time, from 768px wide; nothing when no entry matches; hidden on phones and on short landscape phones). Has a side-by-side layout for phones held sideways (640 to 1023px wide, up to 500px tall). Used by: pages/index.
- `car-geometry.ts`: logo car data. Exports `CAR_LINES` (centrelines), `SPANNER`, `KNOCKOUT` (path strings), `REAR_WHEEL`, `FRONT_WHEEL`. Exported from the logo build, do not hand edit.
- `DiscFeature.astro`: "range" block with the 3D CSS brake assembly. Props: `names?`, `bare?` (assembly only, for the workshop band). Hooks `data-df*`, `data-ly`, `data-spin`, `data-tag`, `data-parallax`. Uses `brake-geometry.ts`, `DiscArt`, `content/brands.ts`. Used by: pages/index.
- `DiscArt.astro`: static hero brake disc SVG (holes computed at build). Props: `uid?`. Used by: DiscFeature.
- `brake-geometry.ts`: geometry shared by DiscFeature (static frame) and `scripts/home-motion.ts` (scroll). Exports `PERSP`, `LAYERS`, `LayerName`, `CLAMP`, `layerZ(name, e, c)`, `tilt(e)`, `TAGS`, `project(x,y,z,rx,ry)`, `STATIC_E`. All lengths are fractions of disc diameter.
- `Rail.astro`: one sideways scroll-snap shelf with a heading (last words in lime), View all link and prev/next buttons. Props: `id`, `title`, `accent?`, `lede?`, `href?`, `linkText?`, `per?: [n,n,n]`, `label?`, `class?`, `attrs?`, `external?`. Loads `scripts/rail.ts`. Used by: BrandsTrust, Instagram, FindByCar, pages/index.
- `FindByCar.astro`: "Shop by car brand" shelf with Make/Model/Show parts form (`data-fbc-*`, `data-find-car`). Loads `scripts/find-by-car.ts`. Uses `content/make-logos.ts`. Used by: pages/index.
- `BrandsTrust.astro`: "Brands we trust" logo tiles from `content/brands.ts`; tile links to a brand page when the catalogue has one. Used by: pages/index.
- `Instagram.astro` (heading "See us at work", 8 Dec 2026; replaced the "Follow us on Instagram" shelf): large rounded tile on the left, heading + one line + three reel covers + "More on Instagram" on the right. Props: `settings`. The tile is a looping video when `WORK_VIDEO` in `content/instagram.ts` is set (drop-in: MP4 + poster in `public/video/`, cached by a `/video/*` rule in `public/_headers`), otherwise the cover of reel `WORK_FEATURE` linking to Instagram. `WORK_VIDEO` is null today: no real shop footage exists in the repo or the shared reels folder (reels/reels are screen-recorded promos of the website). `src/scripts/work-video.ts` plays it muted/looped/inline only while 40% on screen, pauses it off screen, and starts nothing under reduced motion or Save-Data (poster + play button). Global styles prefixed `.wk`. Covers are self-hosted. Used by: pages/index.
- `GoogleReviews.astro` (heading "What our customers say about us", 8 Dec 2026): Google reviews band with a looping ticker. Props: `variant?: 'band'|'compact'`, `large?`. Data from `content/reviews.ts`. Loads `scripts/reviews-row.ts`. Used by: pages/index, pages/contact.
- `LuxuryBand.astro`: "luxury car parts on order" band. Props: `settings`. Used by: pages/index.
- `TrustStrip.astro`: four plain facts in one ruled strip. Used by: pages/part/[slug] (no longer the home page).
- `WhyUs.astro`: "Why Raghav Motors?" highlighted section (8 Dec 2026), replaces TrustStrip on the home page: same four facts, last card carries the real Google and Justdial ratings from `content/reviews.ts`. Light: full lime band, white rounded cards, black last card. Dark: raised band with faint lime light, lime-edged cards, lime icons (no large lime fills). Global styles prefixed `.why`. Reveal via `data-reveal data-stagger` / `rv-kid`. Used by: pages/index.
- `CategoryArt.astro`: category drawing from `public/cat-art/` via `src/lib/category-art.ts`. Props: `slug`, `parent?`, `size=96`, `class?`. Used by: ArticlesHeader, catalogue/PickGrid, pages/index, articles pages.

## Gotchas and rules
- Facts shown here come only from `content/shop.ts`, `content/reviews.ts` and the data layer. Never invent numbers or claims.
- Scroll effects: transform/opacity only, nothing under `prefers-reduced-motion`; hero static frame must still read well without JS.
- `reveal.ts` skips `[data-hero]`, `[data-df]`, `[data-band]`, `[data-feat]`, dialogs and `[data-no-reveal]`.

## Added 7 Dec 2026
- Weight: `GoogleReviews`, `Rail`, `FindByCar`, `BrandsTrust` and `pages/index.astro` use `<style is:global>` with every selector prefixed by a root (`.grv`, `.rail`, `.fbc-sec`, `.bt-sec`, `main`) instead of scoped styles, which removed about 1,200 `data-astro-cid-*` attributes (about 25 KB). New class names must be prefixed the same way and stay unique inside that root. The review stars and Google "G" in the cards are CSS masks/backgrounds (`.c-stars`, `.g-ico`), not SVG; the "Read more" buttons are created by `scripts/reviews-row.ts` only on clamped cards.
- Home icons use `IconUse` (see components/llm.md); the hero keeps inline `Icon`.
- "Send a photo of your part" (camera icon, `btn-ghost`) sits beside "Request a part" in the "Can't find your part" block and links to `/request#photos` (`id="photos"` on `enquiry/PhotoPicker.astro`).


## Added 7 Dec 2026 (first-time-visitor review, garv)
- `HowItWorks.astro`: three steps straight under the hero (find your part, get the price on WhatsApp, collect or delivery). Global styles prefixed `.hiw`. Used by: pages/index.
- Home order is now hero -> HowItWorks -> FindByCar ("Find parts for your car") -> Shop by category -> the rest as before.
- Hero: one main button "Find parts for your car" (`#find-car`) and a quiet "Browse categories" link. Its hours are two fixed lines ("Shop open 10 AM to 8 PM, all 7 days." / "For parts, call or WhatsApp us 24x7."); it no longer uses `data-open-now` / `rmOpenNow` (the footer still does), because "Shop closed now" beside "24x7" read as a contradiction.
- Bestseller cards say "Get price" (lime), not "View part".
- Shorter home (garv, 7 Dec 2026, same day): order is hero -> HowItWorks -> FindByCar -> categories -> bestsellers -> reviews -> TrustStrip -> BrandsTrust -> "Also at the shop" (three tiles: Jump start, Batteries, Car services) -> luxury + workshops as two slim link strips (`.duo` in pages/index.astro) -> Instagram (garv kept it) -> car guides (three, no intro) -> "Can't find your part" (the four contact cards are gone; the footer has them). `LuxuryBand.astro`, `DiscFeature.astro` and `DiscArt.astro` are no longer used on the home page; kept in case garv wants the big bands back.
- Header top link reads "Car won't start?" (to /jump-start); the menu and footer still say "Jump start".
