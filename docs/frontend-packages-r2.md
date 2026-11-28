# Frontend review round 2: dark theme, research and builder packages

Branch `review-2`. Written by the frontend and design lead, 28 Nov 2026. Builders: read
`CLAUDE.md` in full (especially "Owner's review rules"), then "Common rules" below, then your
package only. The foundation (tokens, base styles, layout, header, footer, contact bar, shared
components, home page) is DONE and committed: build on it, do not restyle it.

---

## 1. Research: how car makers do dark and elegant

Web research worked (WebSearch + WebFetch). Primary source read directly: the Porsche Design
System colour tokens (designsystem.porsche.com/v4/tokens/color). The brand breakdowns for
Polestar, BMW M, McLaren, Lamborghini, Porsche marketing and Rivian came from shadcn.io/design
pages, which are third-party extractions of each live site (some values marked "inferred" there);
one critique article (kijo.london) on Bentley, Rolls-Royce, Aston Martin. Brembo, Akrapovic and
Bilstein had no usable breakdown in the time box, so nothing below is claimed about them.

Takeaways we applied:

1. **The accent is rare.** BMW M: the tricolour is "never a button fill or surface", only a 4px
   rule and badges. Lamborghini: gold in about 1 of 20 components, primary CTA only. Rivian: yellow
   on one pill, never text or decoration. Porsche: its only chromatic colour is the focus ring.
   -> Our lime is for key numbers, index numerals, active states, small marks, the focus ring and
   the primary non-WhatsApp action as an outline. Never a large fill.
2. **Depth from a surface ladder, not shadows.** Lamborghini #000 > #181818 > #202020; BMW M
   #000 > #0d0d0d > #1a1a1a > #262626; Porsche dark canvas near-black with a separate surface.
   -> Four steps: #0B0B0C, #131315, #1B1B1E, #242428. No card shadows.
3. **Not pure black, not pure white text.** Porsche's dark canvas is a blue-black, its "primary"
   is an off-white; Polestar and Lamborghini soften secondary text (#f5f5f5, #bbbbbb).
   -> Warm off-white #F2F0EB on a near-black, secondary #C9C6BE, muted #A19E96.
4. **Muted greys still have to pass.** Porsche labels its "contrast-low" as decorative only, not
   accessible. -> Hairlines (#2B2A28, #3E3C39) are decorative; every TEXT grey passes 4.5:1 on
   every surface step; field borders use #6E6C67 (3:1, WCAG 1.4.11).
5. **Square corners, one exception.** Polestar 0px with a single circle; BMW M 0px with round icon
   buttons; McLaren and Lamborghini 0px. -> `--radius: 0`; the pill token exists for one use only.
6. **Type does the luxury, not ornament.** Polestar: one weight (400), tracking tightening with
   size (-0.1px at 12px to -4.95px at 110px). Rivian: 600 display with -2.5 to -3px tracking.
   BMW M: heavy display, light body, small uppercase tracked labels.
   -> Schibsted Grotesk 500 display with tight tracking (-5.6px at 120px), 400 body near zero
   tracking, and JetBrains Mono uppercase eyebrows with open tracking (0.12em) for labels and
   section numerals. The mono ties to part numbers and RM codes, so it is ours, not borrowed.
7. **A short, steep scale.** Polestar 12/16/20/30/56/110; Lamborghini 120/80/54/40/27. Big jumps
   between a huge display line and plain body make it feel expensive. -> 11/13/16/20/30/44/56/120.
8. **Generous, regular section spacing.** BMW M 96px between bands, Polestar 64px, Porsche ~63px.
   -> `--section-gap` 64px phone, 112px from 768px.
9. **Text links with an arrow beat filled buttons.** Polestar primary actions are 16px text links
   with a trailing arrow; BMW text links with a chevron. -> `.link-arrow` everywhere for browsing;
   filled colour only for WhatsApp (green) and Call (warm white).
10. **Imagery carries the colour.** Every one of these sites lets photography provide colour and
    depth; the chrome is greyscale. -> Our only "photography" today is the hero disc and SAMPLE
    drawings; both sit on graphite with a soft top spotlight. When real photos arrive they are the
    colour on the page.
11. **Studio product shots on a consistent stage.** Polestar: same angle, flat backdrop, no props;
    Lamborghini: high-contrast studio shots on dark. -> Square photos on a plain light background
    are framed as a "lit plate" on the dark page (section 2.4).
12. **Motion is restrained.** Lamborghini hovers are colour/opacity only; Bentley "subtle scroll
    interactions"; McLaren subtle parallax on the hero image. -> One signature scroll motion (the
    disc), one sideways headline, gentle reveals; everything transform/opacity; nothing when
    reduced motion is on.
13. **One signature brand object.** McLaren's carbon weave, Lamborghini's hexagon, BMW's
    tricolour stripe. -> Ours: the drilled brake disc with a lime caliper (performance calipers are
    painted; the lime caliper is the one large-ish lime object, and it is a mark, not a fill), plus
    the small lime square before the wordmark until a logo exists.
14. **Sentence case, plain words.** Porsche: no uppercase tracking on CTAs; Polestar sentence case
    throughout. -> Sentence case for all headings and buttons; uppercase only in mono eyebrows.

Sources: designsystem.porsche.com/v4/tokens/color, shadcn.io/design/polestar/raw,
shadcn.io/design/bmw-m, shadcn.io/design/mclaren, shadcn.io/design/lamborghini,
shadcn.io/design/porsche, shadcn.io/design/rivian,
kijo.london/blog/luxury-website-review-of-the-automotive-industry.

---

## 2. Design system (all values live in `src/styles/tokens.css`)

### 2.1 Palette and measured contrast (WCAG 2.x ratio)

| Token | Hex | Use | on --bg | on --surface-2 |
|---|---|---|---|---|
| `--bg` | #0B0B0C | page canvas, hero | | |
| `--surface-1` | #131315 | bands, tiles, footer, bottom bar | | |
| `--surface-2` | #1B1B1E | raised: menu, sheets, inputs, search overlay | | |
| `--surface-3` | #242428 | hover/pressed on surfaces | | |
| `--text` | #F2F0EB | main text | 17.3 | 15.1 (13.6 on s3) |
| `--text-2` | #C9C6BE | secondary copy | 11.5 | 10.1 (9.1 on s3) |
| `--text-muted` | #A19E96 | labels, meta (the floor for ANY text) | 7.4 | 6.4 (5.8 on s3) |
| `--line` | #2B2A28 | hairlines (decorative) | 1.4 | |
| `--line-strong` | #3E3C39 | tile grid, chip outline (decorative) | 1.8 | |
| `--line-input` | #6E6C67 | form field / control borders | 3.75 | 3.3 |
| `--accent` | #D4F542 | lime, hue 71deg | 15.9 | 13.9 |
| `--accent-ink` | #0B0B0C | text on a lime fill | 15.9 on lime | |
| `--wa` / `--wa-ink` | #25D366 / #08261A | WhatsApp only, solid fill | wa-ink on wa 8.1 | |
| `--call-bg` / `--call-ink` | #F2F0EB / #0B0B0C | Call the shop, solid | 17.3 | |
| `--danger` | #FF7A6E | errors on dark | 7.6 | |
| `--stage` | #161618 | graphite image stage | | |

Measured in the built page with Playwright (computed colour vs nearest opaque background):
lowest real text pair on home and kit is `--text-muted` on `--stage`, 6.75:1.

**Lime vs WhatsApp green.** Lime is hue 71 (yellow-leaning), WhatsApp is hue 142. They also
never take the same form: WhatsApp is ALWAYS a solid green button; lime is outline, text or a
small mark, and fills only as the desktop hover of `.btn-primary`. Never place a lime-filled
element beside a WhatsApp button. Call is solid warm white, so the bottom bar reads green + white.

### 2.2 Type

Schibsted Grotesk 400/500/600 + JetBrains Mono 500, self-hosted subsets (unchanged), plus a
700-byte rupee-only face (U+20B9) for "Starts at ₹600" on /jump-start. Roles in `base.css`:
`.t-hero .t-d1 .t-d2 .t-page .t-section .t-sub .t-h3 .t-lede .t-label .eyebrow .mono`.
Section heads: `.sec-head` with `<p class="eyebrow"><span class="idx">01</span>&ensp;Label</p>`
+ `<h2 class="t-section">`. Index numerals are lime; everything else in the eyebrow is muted.

### 2.3 Components and classes (see `/dev/kit` in SAMPLE mode)

- `.btn-wa` (solid green) and `.btn-call` (solid warm white): the only filled buttons.
  Use `ContactLink.astro` for them (it adds tap tracking).
- `.btn-primary`: lime outline + lime text, the one primary non-WhatsApp action per screen.
- `.btn-ghost` / `.bar-outline`: quiet outline. `.link-arrow`: browse links. `.row-link`: list rows.
- `.input`, `.field-label`: dark form fields (16px text, 52px tall, 3:1 border, lime focus).
- `PartImage`, `PartNumber` (RM code in lime in the box variant), `StockLabel` (lime check for
  in stock, muted clock for on order, always with words), `FitmentChips`, `ProductRow`,
  `ProductCard`, `Icon` (now also `bolt`, `locate`).
- Focus: 2px lime outline, 3px offset, everywhere (`:focus-visible` in base.css).

### 2.4 Images on dark

- **Stage:** `--stage` graphite with a soft top spotlight (`--stage-glow`) and a faint inner
  hairline. "Photo coming" in mono uppercase muted text when there is no image.
- **SAMPLE drawings** (`public/sample/*.svg`) now carry a graphite sweep and a deeper floor
  shadow, so they sit on the stage instead of on light grey.
- **Real photos (later):** square 1:1 shots on a plain light background fill the square edge to
  edge as a "lit plate": `--photo-plate` (#E9E8E4) behind while loading, `--photo-dim` 0.94
  brightness so white never glares at night, faint inner hairline. Do not letterbox, do not add
  vignettes, do not crop to circles. A grid of such plates on the dark page reads like a lit
  display case. Advice for the shop's photo style: same plain light backdrop, same angle, the
  part filling about 70% of the square.

### 2.5 Motion

transform/opacity only, one passive scroll listener with rAF (home-motion.ts), IntersectionObserver
gating, nothing attached under `prefers-reduced-motion: reduce` (reveals become static, overlay
animation 0.01ms). Builders: use `data-reveal` for entrance; no new scroll listeners; no parallax
except on the home page; hover = colour/underline/arrow nudge, 150-250ms.

### 2.6 Legacy tokens

The round-1 names (`--ink`, `--white`, `--muted`, `--tile`, `--hairline`, `--hero-*`, `--band-*`
...) are aliases to the dark values, so unconverted pages already render dark. **In every file you
own, replace them with the new names** and remove hard-coded light colours (`#fff4c2`, `#6b6b6b`,
`#1f1f1f`, `#b5b5b3`, `#efefed` ...). Do not add new uses. The admin keeps a LIGHT set of the same
names under `body.admin` (see package D).

---

## 3. Content sources (real facts only)

- `shop_settings` via `getData().getSettings()`: name, phones, address, hours (`hours_text` is now
  "Open 10 AM to 8 PM, all 7 days"), supply note, map link (https://maps.app.goo.gl/DxaD2XCvkRdXesK8A
  through `mapsHref()`), socials, stock labels.
- Second number: `altPhone(settings)` from `src/lib/format.ts` (reads `phone_alt`, null if
  unset). Show it as a secondary CALL number (`telHref`, `displayPhone`, `data-tap="call"`) where
  full contact details appear. The fixed Call button and WhatsApp always use the main number.
- `src/content/shop.ts`: family story, delivery areas, services list, jump-start facts.
- `src/content/reviews.ts`: Google rating line (4.9, 453 reviews, as of November 2026), link,
  four verbatim excerpts. Never edit wording or names; no per-review stars; no aggregateRating.
- Wording rules (owner): never say or imply sourcing ("we source it", "not on the shelf",
  "we'll get it"); say "Can't find your part? Ask us." Never the word "counter" in customer text.
  Never "Hyundai authorised retailer". No prices except "Starts at ₹600" on /jump-start only.

---

## 4. Common rules for every builder

1. Hard rules from CLAUDE.md apply (branch `review-2`, never push, never touch main, no cloud
   resources, no secrets, no invented facts, SAMPLE data only in fixtures, English only).
2. Edit ONLY the files your package owns (listed per package). Need a change elsewhere (tokens,
   header, a shared component, another package's page)? Do not edit it: put the request in your
   report. `git add` only your paths; commit with clear messages ending with the attribution lines
   given in your session.
3. Use the tokens and classes in section 2; no new colours, no new fonts, no shadows on cards,
   square corners. Lime sparingly (section 2.1). Every page keeps the header search icon (it is
   in the layout; do not add a second search field except on /search itself).
4. Server-rendered Astro, tiny vanilla scripts only, no new dependencies without asking.
5. Accessibility: text 4.5:1 (use only the text tokens), labels on every field, 44px targets,
   visible focus, stock never by colour alone, alt text, works at 200% zoom.
6. Run commands (Node 22, npm, repo `/home/user/raghavmotors-site`):
   - Dev server while working: `npm run dev -- --port <your port> --host 127.0.0.1`
     Ports: A 4401, B 4402, C 4403, D 4404, E1 4405, E2 4406.
   - Final check: `flock /tmp/rm-build.lock npm run build` and `npx astro check` (0 errors,
     0 warnings). `dist/` is shared between builders, so build AND preview AND screenshot inside
     one lock:
     ```
     flock /tmp/rm-build.lock sh -c '
       npm run build &&
       (WRANGLER_SEND_METRICS=false npx wrangler dev --port <port> --ip 127.0.0.1 > /tmp/wr-<port>.log 2>&1 &) &&
       sleep 8 &&
       PW=$(npm root -g)/playwright BASE=http://127.0.0.1:<port> OUT=docs/screenshots PAGES=/your,/pages node scripts/shoot.cjs;
       pkill -f "wrangler dev --port <port>"'
     ```
     Preview is now `wrangler dev` (the site is a Cloudflare Worker with static assets). It
     logs failed connections to workers.cloudflare.com: harmless.
   - Playwright: the pre-installed Chromium only (`PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`,
     module at `$(npm root -g)/playwright`). NEVER run `playwright install`.
7. Definition of done: build and astro check clean; every page you own screenshotted at 360x800
   and 1440x900 with `scripts/shoot.cjs` into `docs/screenshots/` (gitignored) and LOOKED AT by
   you; no console errors; no horizontal scroll at 360; reduced motion checked where you animate;
   lowest contrast pair reported by the script is 4.5 or more for text; critique pass from the
   design-quality skill (swap, squint, one-hand, slop scan, remove one thing, real content with
   long names / no photo / many chips / empty states, sunlight); committed. Report: what you
   changed, what you verified, what you did not verify, questions.

---

## 5. Packages

Packages A, B, C and D can run in parallel now (no shared files). E1 and E2 WAIT for the backend
enquiries contract (new section in `docs/data-contract.md` + `enquiries` in
`src/lib/database.types.ts`, signed off by the project lead) and start after A-D are committed,
because they touch files B, C and D own.

### A. Catalogue pages, dark

Owns: `src/pages/categories.astro`, `src/pages/category/**`, `src/pages/search.astro`,
`src/pages/cars/**`, `src/components/catalogue/**` (CarFilterBar, Chips, Crumbs, FilterSheet,
PageBand, Pager, ResultList, SearchBox, RequestBox, lib.ts), `src/scripts/filter-sheet.ts`,
`src/scripts/search.ts`, `src/scripts/car-context.ts`, `src/scripts/car-pill.ts`.

- Replace legacy tokens and hard-coded light colours; restyle for the dark system: PageBand as a
  dark spotlight band (it already has a disc mask), category grid as labelled bins like the home
  page (hairline grid on `--surface-1`, lime index numerals, art bottom right, arrow top right),
  filter chips: inactive = `--line-strong` outline + `--text`; active = 1.5px `--accent` outline
  + `--accent` text + `aria-pressed`/`aria-current` (never a lime fill). Same rule for every chip
  group and the car pill.
- Filter sheet: `--surface-2` sheet over a 72% black backdrop, `--line-input` controls, the
  "Show parts" action as `.btn-primary` (outline); sheet slides up with transform only.
- /search: when it has no `q`, the field gets `autofocus` (the header icon falls back to this
  page without JS). One big field like the header overlay (22px phone / 34px desktop, underline
  turns lime on focus). Empty results: RequestBox "Can't find your part? Ask us." wording, never
  sourcing language.
- Shop by car pages: big make/model rows like the home page (22px phone / 30px desktop).
- RequestBox: `--surface-1` panel, `.btn-primary` link to /request.
- Check: long names, a category with no products (Brake fluid), 0 search results, a model with
  no parts, the filter sheet open at 360, keyboard through chips and sheet.

### B. Product page, contact, workshops, 404

Owns: `src/pages/part/**`, `src/components/product/**`, `src/pages/contact.astro`,
`src/pages/workshops.astro`, `src/pages/404.astro`, `src/components/enquiry/MapPanel.astro`,
`src/components/enquiry/Placeholder.astro`, `src/scripts/gallery.ts`, `src/scripts/product-car.ts`,
`src/components/seo/**`.

- Product page: gallery on the graphite stage (indicators: `--line-strong`, active `--accent`;
  counter in mono muted), name, PartNumber box (RM code lime), fitment, StockLabel, then WhatsApp
  + Call. Actions stay above any long text. `.about` copy in `--text-2` (remove #1f1f1f).
- Contact: dark, keep real facts; add the reviews element from `src/content/reviews.ts` (rating
  line, as-of date, "Read all reviews on Google", up to four excerpts, names as written, no
  per-review stars); add `altPhone()` as a second call number; add a one-line jump-start pointer
  (bolt icon in lime + text link to /jump-start). Services from `src/content/shop.ts` as a short
  quiet list. Map: dark version like the home page's.
- Workshops: dark, wording already cleaned ("We check the list and pack your parts."); keep the
  single WhatsApp action. Leave the action area simple: E1 will later add name/phone/email
  fields above it. Mark the spot with `<!-- E1: EnquiryFields -->`.
- 404 and PartNotFound: dark, "Can't find your part? Ask us." plus links to search, categories,
  jump-start.
- SEO: keep LocalBusiness JSON-LD; add `telephone` alt only if the schema helper supports an
  array cleanly; NEVER add aggregateRating or Review markup. Remove the `#fff4c2` story/todo
  highlights (contact, workshops).
- Check: product with 10 fitments, no part number, no photo, 1 photo, 3 photos; contact with and
  without `phone_alt`.

### C. New page: /jump-start (+ its form)

Owns (new files): `src/pages/jump-start.astro`, `src/scripts/jump-start.ts`,
`src/components/jump/**` if needed. Pointers are ALREADY placed by the lead: header desktop nav
("Jump start" with lime bolt), phone menu, footer nav + line, home strip under the hero, home
services list. B adds one on contact and 404.

Facts (owner, final): jump-start help is **available 24x7**, covers **all of Dehradun**, and the
page says exactly **"Starts at ₹600"** and nothing more about price (do not explain what raises
it). Use `jumpStart` from `src/content/shop.ts`; do not retype these strings.

- Page: solid header, `<h1 class="t-page">` e.g. "Car will not start?" + one lede line; a facts
  row (24x7 / All of Dehradun / Starts at ₹600) in a hairline spec strip with lime marks; then
  the form; then "Or call" with the main number and `altPhone()` as a second call number. Calm,
  not alarming, no red. The bottom contact bar stays (`showBar` default).
- Form (no JS must still work: it is a GET form to /jump-start that renders a ready WhatsApp
  link, like /request does today):
  1. Car make and model (make select from `getMakes()` + model text with datalist; "Other" ok).
  2. Location: a **"Use my location"** button (`Icon name="locate"`) using
     `navigator.geolocation.getCurrentPosition` (enableHighAccuracy true, timeout 10s,
     maximumAge 60s) that fills a read-only line "Location: https://maps.google.com/?q=LAT,LNG"
     (6 decimals) and shows "Location added" + a "Remove" link. Always show a manual
     "Area or landmark" field; it is required when no location was shared. Permission denied,
     timeout, insecure context or no API: say so in one plain line and focus the manual field.
     The button is hidden without JS.
  3. Optional battery details: collapsed `<details>` "Battery details (optional)" with battery
     brand / age text fields.
  4. Submit = a `.btn-wa` "Send on WhatsApp" that opens `wa.me/919719191710` (from settings) with
     a prefilled message: "Hi Raghav Motors, I need jump-start help. Car: {make model}.
     Location: {maps link or area}. Battery: {details}." (omit empty parts; use the same tidy
     rules as `buildMessage`). `data-tap="whatsapp" data-source="other"` (ask in your report
     whether the backend should add a `jump_start` tap source).
- Extension point for E1 (do not build saving): structure `jump-start.ts` so that building the
  message and opening WhatsApp are two exported functions (`buildJumpMessage(form)`,
  `openWhatsApp(href)`), and leave `<!-- E1: EnquiryFields -->` above the submit button.
- Add `/jump-start` to `src/pages/sitemap.xml.ts`? That file is not yours: request it.
- Check: geolocation granted (Playwright `context.grantPermissions(['geolocation'])` +
  `setGeolocation`), denied, no JS; message text for each; 360 and 1440.

### D. Admin: stays LIGHT (decision)

Decision: the admin does NOT follow the dark theme. It is a dense working tool used by the
owner's brother on an iPhone, often in daylight, for long sessions of typing part numbers and
taking photos; black-on-white is faster to read outdoors and its error/hidden states are already
tuned for light. It gets brand continuity, not the public skin: the light token set under
`body.admin` (in tokens.css, done) keeps every admin screen as it is today.

Owns: `src/styles/admin.css`, `src/admin/**` EXCEPT files E2 creates later, `src/layouts/Admin.astro`,
`src/pages/admin/**`.

- Top bar of every admin screen: `--brand-dark` background, wordmark with the lime square mark,
  white text; the rest light. Login screen gets the same dark top band. Lime appears nowhere else
  in the admin (it fails contrast on white).
- Demo banner ("Demo data, nothing is saved") stays obvious: `--sample` yellow with dark text.
- Settings form: add **"Second phone (calls only)"** for `phone_alt` (digits only, 10 to 13,
  optional; inputMode tel; hint "Shown as a second number to call. WhatsApp and the Call button
  use the main number."), wire it in demo mode and in the Supabase save (check
  `docs/data-contract.md` section 6 and `database.types.ts` for the column first; if it is not
  there yet, build the field and say so). Update the hours hint/example so it never suggests the
  word "counter".
- Replace remaining legacy token names with the new ones where it reads clearer; keep the look.
- Do NOT add the Enquiries screen (E2) or touch photo upload.
- Check on 360x800 (iPhone width ~390 also) and 1440: login, product list, product form, settings
  in demo mode; save works in demo; no console errors.

### E1. Saved enquiries: public forms and photos (WAIT for backend contract; after B and C)

Owns: `src/lib/data/enquiries.ts` (new), `src/components/enquiry/EnquiryFields.astro` (new),
`src/components/enquiry/PhotoPicker.astro` (new), `src/scripts/enquiry.ts` (new),
`src/pages/request.astro`, `src/scripts/request-form.ts`, `src/components/enquiry/message.ts`;
after B and C are committed also the marked spots in `src/pages/workshops.astro`,
`src/pages/jump-start.astro`, `src/scripts/jump-start.ts`.

- Shared fields (EnquiryFields): Name (required), Phone (required, Indian mobile: accept
  "+91 97191 91710", "09719191710", "9719191710"; normalise to 10 digits starting 6-9; clear
  error text), Email (optional, type=email). Under the fields ONE plain line, no tick box:
  **"We save these details so the shop can reply and share offers with you."**
- `saveEnquiry(input)` in the data layer: inserts the row as the contract specifies (anon insert,
  no `.select()` after insert if RLS forbids reading), with a short timeout (about 4s), then
  ALWAYS opens WhatsApp, even if the save fails or times out (never block WhatsApp). Fixture mode:
  logs and resolves. Open WhatsApp from the user's tap: create the `wa.me` URL first and navigate
  in the same click handler when possible (popup blockers), save with `keepalive`/`sendBeacon`
  style where the contract allows.
- Request a part: restyle the page for dark at the same time (it is still half-converted), add
  the shared fields and **multiple photos** (PhotoPicker): pick or take up to the number the
  contract allows, client-side compression reusing `src/admin/photos/process.ts` where it fits
  (decode, HEIC handling, resize to the contract's max side, WebP/JPEG at the contract's quality,
  byte ceiling), thumbnails with remove buttons, upload to the private bucket per the contract,
  then save the enquiry with the photo paths, then WhatsApp. If photos fail, still send.
- Workshops and jump start: insert EnquiryFields at the marked spot and wrap the existing
  send with `saveEnquiry`. Product "Ask on WhatsApp" buttons stay one tap with no form.
- Check: valid/invalid phone forms, save failure (block the request in Playwright) still opens
  WhatsApp, photo compression of a large JPEG and a PNG, no JS behaviour (form still renders a
  WhatsApp link; saving needs JS, say so).

### E2. Admin "Enquiries" screen (WAIT for backend contract; after D)

Owns: `src/admin/screens/Enquiries.tsx` (new), `src/admin/data/enquiries*.ts` (new), and the
small nav/route addition in `src/admin/App.tsx` after D is committed.

- List newest first: date/time, type (part request / jump start / workshop), name, phone (tap to
  call), email, short message, photo count. Filter by type; search by name/phone. Light admin
  style, dense rows.
- Detail: full message, photos (signed URLs from the private bucket per the contract; tap to
  enlarge), "Open in WhatsApp" and "Call" buttons.
- Export CSV of the current filter (UTF-8 with BOM for Excel, ISO dates, phones as text).
- Demo mode: in-memory sample enquiries clearly marked SAMPLE, banner stays.
- Check on iPhone width and desktop; CSV opens with correct columns.

---

## 6. State after the foundation (for the reviewer)

Converted: tokens, base styles, Base layout, Header (search overlay, menu), Footer, ContactBar,
SampleNotice, PartImage, PartNumber, StockLabel, FitmentChips, ProductCard, ProductRow, home page,
kit page, SAMPLE drawings. Half-converted (dark through the legacy aliases, wording cleaned, layout
still round 1): categories, category, search, cars, product, request, contact, workshops, 404.
Admin: unchanged light look (by decision). /jump-start does not exist yet (package C): the
pointers to it 404 until C lands.
