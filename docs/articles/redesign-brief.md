# Car guides redesign (owner feedback, garv, 3 Dec 2026 21:37 UTC)

Live preview: https://raghavmotors-site.shop-raghavmotors.workers.dev/articles
Code: src/pages/articles/**, src/layouts/ArticlesLayout.astro, src/components/articles/**,
src/lib/articles.ts, src/styles/articles.css. Keep the dark theme tokens (src/styles/tokens.css),
Saira type, lime accent. Read CLAUDE.md and the design skill
/mnt/project-files/raghavmotors/design/design-quality-SKILL.md first.

## Guides home (/articles)
- The hero does not feel like a guides/editorial landing page. The headline text is far too big and
  the brake-disc image makes no sense here. Rework it, taking cues from good editorial / knowledge-hub
  landing pages (car makers' owner guides, well-known help centres and magazines): e.g. a compact
  headline, search as a clear entry point, a lead featured story with image plus 2 to 4 secondary
  stories, quick topic chips. Premium, calm, specific to Raghav Motors, not generic.
- Keep: "Start here" (featured), "Browse by topic" (owner likes it), "Start from the symptom" (likes).
- "Latest guides" is a long single-column list: replace with a compact grid (2 columns on phones
  as small cards or a dense list with thumbnails, 3 to 4 columns on desktop) and a "Show more"
  or paginated feel so the page is not a long scroll.

## Article page
- Title is too big: "Dashboard warning lights: red, amber and green explained" takes 3 lines on
  desktop. Smaller title size, wider measure on desktop.
- "Anyone can check" (difficulty) label is unclear: rename to something plain, e.g. "DIY level:
  Easy / Basic tools / Workshop job", or drop it.
- Big hero image blocks the view: make it a contained, smaller image (e.g. beside the title on
  desktop, a modest 16:9 or 3:2 band on mobile, not full-bleed), or a topic graphic header.
- Use our own graphics (CategoryArt / brake disc art etc. from the main site) in the article header
  per topic where it helps; reuse the main site's transitions and motion (spanner page loader
  NavLoader, scroll reveal, data-reveal) on guides pages.
- "In this guide" contents box on the left: highlight it more, a box with lime accents.
- Body: keep, but add subtle gradient touches and gentle reveal animation (transform/opacity only,
  respect prefers-reduced-motion). Make it feel more readable and interesting: e.g. key-takeaway
  callouts, styled tables, step numbers.
- "Parts for this job" panel: owner likes it, keep.
- Order: Common questions (FAQ) first, THEN the "Still not sure? Ask us" WhatsApp/Call box.
- REMOVE the Sources list from all pages (keep `sources` in frontmatter for our records only;
  just don't render it). Keep the photo credit line (licences require it), small and quiet.
- Read next: keep.
- Mobile: rework the title + image area (same issues).

## Marketing: send readers to the shop (do this in the same pass)
- (Cut 25 Dec 2026: the cards were picked by word match and often unrelated. "Parts for this job" stays.) Inline "Shop this part" product cards inside articles: after the first or second section, show
  2 to 4 real products from the article's shopCategories (getData() products in that category,
  with photo, name, brand, "View part" linking to /part/<slug>), plus "See all <category>".
- A slim sticky bottom bar on phones on article pages: "Ask us on WhatsApp" + Call.
- Contextual links: shopLink pointers styled as a clear banner (e.g. Jump start, Car service).
- Guides home: a band promoting the shop (shop by car / categories) without overpowering.
- No prices, never "counter", never imply parts are sourced from anyone.

## Images (separate photo pass)
Most hero photos are weak. Replace with better, relevant, premium-looking photos (allowed licences
only: CC0, PD, CC BY, CC BY-SA, Pexels/Unsplash licence), credited. No reused photos, no people as
subject, no text/logos, sharp, well lit. Where no good photo exists, use our own topic graphic.

## Budget
Owner is at 80% of the plan limit with 3 days left: Sonnet only, at most 2 agents at a time,
work conservatively, no wasted runs.

## Existing pieces to reuse (main site)
- Motion: src/scripts/reveal.ts + src/styles/motion.css (data-reveal, .rv-kid, data-stagger),
  src/scripts/scroll-fx.ts + src/styles/scroll-fx.css (data-img-reveal clip+zoom unveil,
  data-fx-panel, data-light cursor light), parallax via scroll-engine.ts, NavLoader.astro (spanner
  page loader), header-scroll.ts (header hides on scroll down on phones).
- Graphics: public/cat-art/*.svg via src/lib/category-art.ts (73 realistic part drawings; lit stage
  like the category PageBand), components/home/DiscArt.astro.
- Depth tokens: --grad-panel, --grad-raised, --lit, --glow-lime, --tint-lime, --shadow-* in tokens.css.

## Main site: small guide pointers (owner, 21:38 UTC)
Footer link and home carousel already exist (keep the carousel towards the end of the home page,
with "View all guides"). Add small, quiet guide pointers on other main-site pages where useful, all
opening in a new tab:
- Category and type pages: "Guides for <category>" row of 2 to 3 article links matched by the
  articles' shopCategories (and topic art mapping).
- Product pages: one line "Read: <article title>" for the best-matching guide.
- /jump-start, /services/*, /delivery or /request where a guide clearly helps (e.g. how-to-jump-start-car,
  car-wont-start, car-service-schedule-explained, find-right-part-number).
Keep them small; never compete with the WhatsApp/Call actions.
