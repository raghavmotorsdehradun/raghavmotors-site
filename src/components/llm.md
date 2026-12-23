# src/components

Astro components for the public site (and the guides section). Top-level files here are the shared building blocks; each subfolder groups components for one area and has its own llm.md. Components are server-rendered (.astro); client behaviour comes from `src/scripts/*` which a component pulls in with `<script>import '../scripts/x'</script>`.

## Files (top level)
- `Header.astro`: site header, dark on every page. Props: `settings: ShopSettings`, `tone?: 'light'|'solid'|'hero'` (default `solid`; `hero` = fixed and transparent over the home hero, turns solid when `[data-hero]` scrolls under it via IntersectionObserver), `back?: {href,label}`, `waText?`, `tapSource?: EnquirySource`. Contains the search icon + `<dialog>` overlay (hooks `data-sd-*`, script `search-overlay.ts`), a `<details>` menu, section links from `NAV` (`src/lib/routes.ts`), Call and WhatsApp buttons, and the logo hand-off (`[data-car]` seen by the hero). Used by: `layouts/Base.astro`.
- `Footer.astro`: footer with real shop facts from `ShopSettings`, `src/content/shop.ts`, `src/content/reviews.ts`. Props: `settings`, `facts?: boolean` (false hides the address/hours block on pages that already show it). Used by: `layouts/Base.astro`.
- `ContactBar.astro`: fixed bottom bar on phone and tablet (Ask on WhatsApp + Call the shop). Props: `settings`, `text?`, `productId?`, `waLabel?`. Slides away while an element with `data-own-contact` is on screen. Renders `LeadSheet` on product pages (price pop-up). Used by: `layouts/Base.astro` (when `showBar`).
- `ContactLink.astro`: one WhatsApp or Call link with tap-tracking attributes (`data-tap`, `data-source`, `data-product`, `data-lead`). Props: `channel: 'whatsapp'|'call'`, `source: EnquirySource`, `whatsapp?`, `phone?`, `text?` (message, built by the caller via `src/lib/whatsapp.ts`), `productId?`, `label?`, `class?`. Used by: ContactBar, Header, ArticlesHeader, RequestForm, AskPanel, layouts/ArticlesLayout, and pages (jump-start, search, contact, part, articles).
- `LeadSheet.astro`: "Get price on WhatsApp" bottom sheet / dialog (optional name, mobile, email). Hooks `data-lead-sheet`, `data-lead-form`, `data-lead-send`, `data-lead-close`, `data-lead-skip`. Loads `scripts/lead-sheet.ts`. Used by: ContactBar.
- `Icon.astro`: single stroke icon set (24 px grid). Props: `name: IconName`, `size=20`, `stroke=1.6`, `class?`, `label?`. Add new icons to the path map inside it. Used by almost every component and page.
- `Logo.astro`: the logo as an `<img>` of a cached `/_astro` SVG file (imported with `?url` from `src/assets/logo/*.svg`; width and height set from each file's viewBox, `alt` empty for the `car` and `name` halves). Used to be inline SVG, which added about 53 KB of HTML to every page. Props: `variant?: 'horizontal'|'stacked'|'mark'|'car'|'name'` (car and name are the two halves of the horizontal lockup), `class?`, `name?`. Renders both the dark file and its `-light.svg` twin (black ink, lime `#B9DD1F`); CSS shows one per `data-theme`, the other is `loading="lazy"` so it is never fetched while hidden. Used by: Header, Footer, ArticlesHeader, ArticlesFooter. LIGHT theme (8 Dec 2026, owner): shows the earlier black 'Spanner Wheels' logo (black car and name, lime spanner `#B9DD1F` with a 1.2 black outline) from `src/assets/logo/*-light.svg`, made from the final set in the shared folder `design/logo/final/` (dark file with `#F2F0EB`->`#0B0B0C`, spanner recoloured, c2pa metadata stripped). Its drawing differs from the dark 'Lime line' one, so `FILES` carries separate light sizes (`wl`,`hl`) and Header.astro has a light `--car-w` ratio (312.29/82.63). Light halves: car viewBox `5.71 20.57 312.29 82.63`, name `318 20.57 163.96 82.63`. Header on hero pages shows the name alone until the hero car leaves the screen, by design (a full-page screenshot taken at the top therefore shows only the wordmark; scroll first).
- `ThemeHead.astro`: theme metas (`theme-color`, `color-scheme`) and the inline pre-paint script for the `?theme=light|dark` preview (sessionStorage, no visible switch). Prop `theme: SiteTheme`. Used by: both public layouts.
- `NavLoader.astro`: page loader (lime spanner tightening a nut + progress line), self-contained markup and styles; shown only while a navigation is slow. Loads `scripts/nav-loader.ts`. Used by: both layouts.
- `PartImage.astro`: product photo on the graphite stage, always a 1:1 box. Props: `image: ImageRef|null`, `product?` (kind, brand; for the no-photo state), `noPhotoSize?: 'tile'|'page'`, `sizes?`, `eager?`, `class?`, `alt?`. A missing image or a `/sample/` src renders `NoPhoto`. Used by: ProductCard, listing/ProductTile, product/ProductGallery, pages/index, pages/articles/[slug].
- `NoPhoto.astro`: placeholder when a product has no photo: part-type drawing (`public/cat-art`, still via `src/lib/category-art.ts`; the ONLY remaining user of the drawings), brand logo, type name, "Photo coming soon". Props: `typeSlug`, `parentSlug`, `typeName`, `brand`, `size?`. Used by: PartImage.
- `ProductCard.astro`: tile for featured/related products. Props: `product: ProductSummary`, `settings`, `eager?`, `chips=2`. Uses PartImage, StockLabel, FitmentChips. Used by: pages/part/[slug].
- `FitmentChips.astro`: "Swift 2018-23" chips, "General fit, ask us" for universal parts, "+N more" or a See all link. Props: `fitments`, `universal?`, `max=3`, `size?: 'sm'|'md'`, `seeAllHref?`. Used by: ProductCard.
- `StockLabel.astro`: icon + words stock label. Props: `stock: StockStatus`, `settings` (`stock_label_in`, `stock_label_order`), `size?`. Only "In stock" renders; on-order items show nothing (owner decision 7 Dec 2026). Used by: ProductCard, listing/ProductTile, pages/part/[slug].
- `PartNumber.astro`: part number in the brand face. Props: `value`, `variant?: 'chip'|'box'|'inline'`, `label?`. `chip` copies the number on tap (`data-copy`). RM shop codes are never shown. Used by: pages/part/[slug].
- `RatingSummary.astro`: two linked tiles (Google, Justdial): stars from `src/content/reviews.ts`, counts from `getReviews()`. No props. Used by: pages/part/[slug].

## How it fits together
`layouts/Base.astro` renders Header, Footer, ContactBar, NavLoader and `car/CarDialog`. Pages compose the area components below. Product-facing components take `ProductSummary`/`ProductDetail`/`ShopSettings` from `src/lib/data/types.ts`. WhatsApp text always comes from `src/lib/whatsapp.ts` or the `wa.ts`/`message.ts` helpers in the subfolders.

## Gotchas and rules
- No prices anywhere. Never the word "counter"; never say parts are sourced or ordered from vendors.
- Public pages are edge-cached and never vary per visitor: anything personal (my car, saved details) is filled in by client scripts from localStorage.
- Colours, spacing and motion come from `src/styles/tokens.css` (and `theme-light.css` on light); component `<style>` blocks use those tokens only. Where a component still needs a literal colour, it keeps a light override at the bottom of its `<style>` (`:global(html[data-theme='light']) ...`, plain `html[data-theme='light']` in `is:global` styles). Brand logos with off-white lettering render a light twin (`brandLogoLight` in `src/content/brands.ts`, classes `bl-d`/`bl-l`).
- Keep `data-*` hooks in sync with the scripts in `src/scripts/` (see src/scripts/llm.md).

## Subfolders
- `articles/`: car guides header, footer, cards, carousel, links. See articles/llm.md.
- `brand/`: brand page helpers and the /brands extra logo grid. See brand/llm.md.
- `car/`: My car strip and picker dialog. See car/llm.md.
- `catalogue/`: pickers, page band, pager, filters, helpers. See catalogue/llm.md.
- `enquiry/`: request form and shared form fields. See enquiry/llm.md.
- `home/`: home page sections and hero geometry. See home/llm.md.
- `jump/`: jump start WhatsApp message builder. See jump/llm.md.
- `listing/`: listing frame, filter rail/groups, tiles. See listing/llm.md.
- `product/`: product page parts. See product/llm.md.
- `seo/`: JSON-LD, FAQ, meta helpers. See seo/llm.md.
- `services/`: service tiles, photo, icon, ask panel. See services/llm.md.
- `towns/BestsellerRail.astro`: bestseller shelf (home Rail + framed card) used by the delivery town pages.

## Added 7 Dec 2026 (home weight, open now)
- `IconUse.astro`: same props as `Icon.astro`, but a `<use href="#ic-<name>">` of a sprite symbol; for icons that repeat many times on a page (home). Registers the name in `Astro.locals.__icons`; `IconSprite.astro` (rendered by `Footer.astro`, after the page content) writes the symbols once. Needs the footer, so only use it inside `Base` pages. Style is the zero-specificity `svg.ic` rule. Do not use above the fold (the symbols arrive with the footer).
- `icon-paths.ts`: the icon path map (moved out of `Icon.astro`; add new icons here). `camera` added.
- `OpenNowScript.astro`: head script defining `window.rmOpenNow()`, the one place that decides "Open now, closes 8 PM" / "Closed now, opens 10 AM" (India time, `shopHours`). Callers: Hero (right after its markup) and Footer's status row. Hooks `[data-open-now]`, `[data-open-tag]`.
- `Footer.astro`: slim status row on every page except home (the hero has it): dot + live line + `supply_note` (existing copy). Static hours text without JS. The old hours line under the address is gone (the row replaces it).

