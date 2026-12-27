# src/content

Typed content modules (real shop copy and facts) plus the article Markdown. Pages and components import from here instead of retyping facts. Anything not confirmed by the owner stays out.

## Files
- `shop.ts`: owner-confirmed facts. Exports `story` (short/long/timeline/range titles), `delivery` (local, `sentTo` places), `deliveryLine`, `rangeLine`, `services` (service list), `jumpStart`, `extraPhones`, `shopHours` (open 10, close 20). Used by: Footer, ArticlesFooter, Hero, DiscFeature, schema.ts, seo-copy, service-copy, `lib/format.ts`, `lib/seo/sitemap.ts`, pages jump-start, contact, llms.txt.
- `reviews.ts`: real Google rating (`googleRating`), Justdial (`justdial`), `writeReview` links, `ReviewExcerpt`/`ReviewTopic`, `reviewExcerpts`, `justdialExcerpts`, `mixedReviews` (interleaved order for the ticker), `ratingLine`, `ratingLineOf(google, justdial)`. The `count` and `asOf` here are only the fallback: the shop saves new counts in the admin, so pages print them through `lib/review-counts.ts`, never straight from this file. Never invent or reword reviews; no aggregateRating in JSON-LD. Used by: lib/review-counts, Footer, GoogleReviews, schema.ts, pages review, contact (links and texts), and the admin (through lib/review-counts).
- `brands.ts`: `BrandLogo` list `brandLogos` (file `public/brands/<slug>.webp`, `aspect`, `scale`, `shift`), `brandLogoFor(slug)`, `brandRank(slug)`. Used by: NoPhoto, BrandsTrust, DiscFeature, `lib/routes.ts`, pages/brands/index.
- `popular-cars.ts`: `popularCars` (best-known model slugs per make) and `byPopularity()`, the order of the home row of cars. Used by: pages/api/cars.
- `make-logos.ts`: car maker logos in their own colours, raised like a badge (made by `scripts/make-logos.mjs`): `MakeBadge`, `makeBadge(slug)`, `badgeSize(b, ratio)`; files `public/makes/<slug>-c.webp`, `-c-sm`, `-c-xl`. Makers with no entry show the name only. Used by: LuxuryBand, FindByCar, PickGrid, PageBand, pages order-service and cars.
- `on-request.ts`: `OnRequest` and `ON_REQUEST`: part families with no listed products, shown on /categories as "On order" tiles; a family leaves the row once the catalogue lists the same slug. Used by: pages/categories.
- `instagram.ts`: `Reel`, `reels`, `reelHref(id)`; cover frames in `public/instagram/<id>.webp`. To add a reel add the id here and its cover image. Also `WORK_VIDEO` (null drop-in for the "See us at work" looped clip), `WORK_FEATURE`, `WORK_THUMBS`. Used by: home/Instagram.
- `seo-copy.ts`: category intro text and FAQs (`categoryCopy` keyed by category slug), `categoryTitle(name, slug)`, `faqPage(items)`, types `Faq`, `CategoryCopy`. A brand is named only where the catalogue has products of it; recheck after catalogue changes. Used by: seo/Faq, service-copy, pages jump-start, category/[slug], services/[slug]. The `batteries` title words name Amaron, Exide and Bosch, matching that category's copy.
- `seasonal.ts`: `SeasonalLine` ({ id, months (1 to 12, India time), text, href?, linkText? }), `seasonal` (list; currently one PLACEHOLDER winter battery entry for Dec to Feb that the go-to-market thread is to rewrite), `seasonalFor(date?)` (the entry for the date's month in India time, or null). Plain copy: no prices, no invented facts, never say where parts come from. Used by: components/home/Hero.
- `service-copy.ts`: `ServiceCopy`, `serviceCopy` (per /services/<slug> page: h1, title, lead, points, photo, related categories/brands, faqs), `serviceBySlug`, `faqsFor(copy, ctx)`. Used by: pages/services.

## Subfolders
- `articles/`: car guide articles, one Markdown file per slug (about 130). No code; format below. Collection schema: `src/content.config.ts` (glob loader, base `./src/content/articles`). Helpers: `src/lib/articles.ts`. Writing template: `docs/articles/brief.md`. Images: `public/articles/img/<slug>-{400,800,1200}.webp`.

### Article front matter
`title`, `description`, `topic` (e.g. brakes), `type` (e.g. troubleshooting), `published` (date), `featured` (bool), `difficulty`, `quickAnswer`, `hero` {`src`, `alt`, `credit`, `license`, `sourceUrl`}, `tags[]`, `shopCategories[]` (category slugs used to link shop pages), `related[]` (article slugs), `faq[]` of {`q`,`a`}; then the Markdown body. Slug = file name. Check `src/content.config.ts` for the authoritative schema before adding fields.

## Gotchas and rules
- No prices; never say parts are sourced from vendors; never use "counter".
- Reviews: keep wording exactly as written; 5-star only because cards show 5 stars.
- Image files are cached long: a replaced image needs a new file name.
- `towns.ts`: delivery town pages (`/delivery/<slug>`). `towns` is derived from `delivery.groups` in `shop.ts` (add a place there and its page appears; also in the sitemap and llms.txt). No filler lines about a town, no distances, times or claims.
