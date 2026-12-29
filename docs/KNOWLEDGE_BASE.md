# Raghav Motors: project knowledge base

**Read this first in any new session.** It gathers, in one place, everything a fresh Claude session (phone, cloud or Mac) needs to work on the Raghav Motors website and its marketing: the business, its rules, decisions already made, the stack, accounts, how to deploy, and what is still open.

- Last full refresh: 8 Dec 2026 (sources: repo `main` at `b21d2c91`, the root and folder `llm.md` guides, `docs/`, the project shared folder `raghavmotors/`, project memory, and files on garv's MacBook).
- Where this file disagrees with the code, the code wins; fix this file in the same commit.
- Folder-level detail lives in the `llm.md` guides: start at [`/llm.md`](../llm.md), then the `llm.md` of the folder you touch.
- **No secrets in this file or anywhere in the repo.** Names of keys and where they live are fine; values never are.

---

## 1. The business

| Fact | Value |
|---|---|
| Name | **Raghav Motors** (wordmark RAGHAV MOTORS) |
| What | Car parts, accessories and batteries shop. Also battery change, servicing, denting/painting, roadside help, 24x7 jump start |
| Address | 87 Rajpur Road, Dilaram Bazaar, opp. Pantaloons Showroom, Dehradun 248001, Uttarakhand |
| Hours | 10 AM to 8 PM, all 7 days (help 24x7 on call or WhatsApp) |
| Main phone + WhatsApp | 9719191710 (wa.me/919719191710) |
| Second phone | 7536013474 |
| Calls only | 9368646889 (shown after the second number everywhere numbers are listed; never on WhatsApp buttons) |
| Story | Third-generation family business. Das Sons, opened by the grandfather about 50 years ago; Raghav Motors started by the father in **2000**; now run by his son |
| Range | Genuine company parts and many other brands, budget to premium |
| Delivery | Delivered across Dehradun. Parts sent to: Premnagar, Selaqui, Vikasnagar, Doiwala, Paonta Sahib (around Dehradun); Mussoorie, Landour, Dhanaulti, Chamba, Tehri, Uttarkashi, Pauri Garhwal (hills); Rishikesh, Haridwar (plains). Other places on request. No promised dispatch times |
| Jump start | 24x7, anywhere in Dehradun, **starts at ₹600** (the only price allowed on the site, and only on /jump-start). Team can test the battery and fit a new one on the spot |
| Batteries fitted | Mostly Amaron, Exide, Bosch; other brands on request |
| Ratings (real) | Google **4.9 from 453** reviews (Nov 2026); Justdial **5.0 from 729** ratings (Dec 2026) |
| Instagram | instagram.com/raghav_motors |
| Google review link | https://search.google.com/local/writereview?placeid=ChIJd5OU3cEpCTkRxl1Q9HddMOU |

Single source of truth in code: **`src/content/shop.ts`** (facts, delivery, services, jump start, hours, extra phones) and **`src/content/reviews.ts`** (ratings and verbatim review excerpts). Never hard-code these anywhere else.

People: **garv** is the person driving the project with Claude (decisions in this file marked "garv" are his). "Raghav"/"the owner" is the shop owner; his brother helps with lists. The shop staff use the admin panel.

---

## 2. Rules that never change (business, copy, content)

These come from the owner's review rules (28 Nov 2026) and later decisions by garv. They override anything older.

1. **Never mention other vendors, distributors or sourcing.** Never say or imply parts are sourced, ordered in, fetched or obtained from anywhere ("we'll get it", "not on the shelf", "we source it" are all banned). Non-stock label: **"Available on order"**. Help line: **"Can't find your part? Ask us."**
2. **Never use the word "counter"** in customer-facing text. Say shop or store.
3. **Not a Hyundai dealer / authorised retailer** (not any more). Never claim to be an authorised dealer or retailer of any make. Never claim brand partnerships.
4. **Real facts and real reviews only.** Never invent years, ratings, review text, customer counts, offers, discounts, "limited stock" or partnerships. Review quotes are verbatim (fragments OK, paraphrase not; emojis removed is the only allowed change). 5-star excerpts only on the cards. **No `aggregateRating` in JSON-LD.** Ask everyone for reviews the same way; never reward a review; never tell people what to write.
5. **No prices anywhere public**: pages, JSON-LD, WhatsApp text, catalogue exports, social captions, comments. Only exception: "Jump start starts at ₹600". Admin-only cost/sell prices live in Supabase and must never reach a public response.
6. **Phone format**: plain 10 digits, no spaces or +91 in visible text (9719191710, 7536013474, 9368646889). `tel:`/`wa.me` links use +91 / 91 internally.
7. **English only.**
8. **Every product leads to "Ask on WhatsApp"** (prefilled with product name, part number and link) or a call. No cart, no checkout, no online payment.
9. **Forms stay bare**: no helper lines, no notices. **No privacy page, no analytics or tracking** (two exceptions, asked for by garv, both on public pages only and never in the admin: Cloudflare's own cookie-free visitor counter, 28 Dec 2026, and PostHog with masked session replay, 30 Dec 2026, see `docs/analytics.md`; a privacy page is drafted in `docs/privacy-draft.md` and waits for a decision)**, no lead alerts, no uptime monitoring, no WhatsApp Business setup, no tickers with pause buttons** (all declined by the owner).
10. **Free tiers only** (Cloudflare Workers free, Supabase free, R2 free). Keep per-request CPU tiny (10 ms Worker limit).
11. Jump start gets an easy-to-find pointer and a short form, but the site is about parts, not jump start. Services are a short quiet list, never a product section.
12. Google Business Profile name should be plain "Raghav Motors" (keyword-stuffed names risk suspension).
13. **No part or brand counts anywhere customers can see** (garv, 23 Dec 2026: a small number makes a category look thin): not on tiles, filters, headings, paging, meta descriptions or llms.txt. Counts stay in the admin and inside the code (sorting, hiding empty options).
14. **Look-alike parts are told apart in lists** (garv, 23 Dec 2026): years and variant for the chosen car; a part number only on tiles that would otherwise read the same. Parts with photos come first.
15. "Collect the next day" is mostly true and stays (garv, 23 Dec 2026). No return, warranty or payment terms on the site for now.

---

## 3. Design and brand

- **Dark theme**: black with a **lime** accent, premium, car-maker feel. The older white "Studio" layout and Schibsted Grotesk/JetBrains Mono are **retired** (CLAUDE.md and README.md still describe them; ignore those parts).
- Font: **Google Sans Flex** (SIL OFL 1.1; owner's pick from the fonts-r6 board, 8 Dec 2026; replaced Saira), self-hosted in `public/fonts/` as one Latin, weight-axis-only variable file (400-700, about 31 KB) plus a tiny rupee-sign file; no Google Fonts at runtime. Headings sentence case, semibold 600, tight tracking (-0.03em); buttons and links sentence case; only small labels (eyebrows, crumbs, desktop nav) stay spaced capitals. Rules in `src/styles/type.css`; rebuild with `npm run fonts`. The print pieces in `docs/gtm/print/` keep Saira.
- WhatsApp green only on WhatsApp actions, distinguishable from the lime.
- Motion: parallax and premium scroll motion are wanted (owner overrode the design-quality ban), but only `transform`/`opacity`, no scroll-jacking, light on low-end Android, full `prefers-reduced-motion` support.
- **Glass look** (garv, 30 Dec 2026: "glass design of apple like"): light theme only. Clear blurred glass on the header, contact bar, menus and pop-ups; cards get a glass edge but no blur, so phones stay fast. Header turns dark over black blocks. Copy, brand and page structure were left alone. Details: `src/styles/llm.md`, "Glass".
- Tapping a category photo or car logo flies it to the next page, like part photos already did (`Base.astro` head script).
- All tokens (colours, spacing, type, shadows) live only in `src/styles/tokens.css`.
- Car maker logos (garv, 27 Dec 2026): the makers' own colours, not chrome, but still 3D with bevel and shadow. Audi, Kia, Opel and Renault are black because that is their real logo. Maruti Suzuki is the exception (garv, 30 Dec 2026): the silver emblem only, no blue ground and no words, cut from the picture he sent (`scripts/logo-src/maruti-suzuki.jpg`). Rebuild with `scripts/make-logos.mjs`.
- Home "Find parts for your car" (garv, 27 Dec 2026): tapping a brand swaps the brand row for that brand's cars, famous ones first (`src/content/popular-cars.ts`); it does not open the Model dropdown.
- Car dropdowns (garv, 28 Dec 2026): the home page's dropdown (`src/scripts/pick-list.ts`) is used on the request form, jump start, battery finder and My car too. On the forms a car that is not listed can be typed in.
- Footer links must read as clickable without bold or highlight (garv, 27 Dec 2026): hairline rows with a small chevron on phones, a chevron after the words on wider screens.
- Product photos are square (1:1), cut out on a clean background.
- RM shop codes (RM1001...) exist in data but are **hidden from customers** now (the earlier "shown" decision was reversed).
- Logo: line-drawn lime car with a white spanner as the wheels, "RAGHAV MOTORS" in spaced caps. Copies for social profiles are in [`docs/brand-assets/`](brand-assets/). Source SVGs and build scripts: project shared folder `raghavmotors/design/logo/` (final set in `final/`).
- Design quality skill: `raghavmotors-design-quality` (also `raghavmotors/design/design-quality-SKILL.md` in the shared folder). Use it for any UI work.

---

## 4. Live addresses

| What | Address |
|---|---|
| Live site | https://raghavmotors.in (live and indexable since 7 Dec 2026) |
| www | https://www.raghavmotors.in → 301 to the apex |
| Admin | https://admin.raghavmotors.in (also `/admin`) |
| Car guides | https://raghavmotors.in/articles (an `articles.<domain>` host is supported but not set; `PUBLIC_ARTICLES_URL` empty) |
| Image CDN | https://img.raghavmotors.in (R2 bucket `rm-photos`) |
| Preview | https://raghavmotors-site.shop-raghavmotors.workers.dev (never indexable) |
| Old site | https://raghavvirmani2110.github.io/raghavmotors/ (GitHub repo `raghavvirmani2110/raghavmotors`; redirect still to flip, see section 9) |
| Repo | https://github.com/raghavmotorsdehradun/raghavmotors-site (private) |

---

## 5. Stack and architecture

- **Astro 5**, TypeScript strict, `output: 'server'`, `@astrojs/cloudflare`, deployed as one **Cloudflare Worker** (`raghavmotors-site`) with static assets. Node 22, npm. Plain CSS with custom properties, no Tailwind or UI kit.
- **Catalogue**: about 9,000+ products bundled at build time as `src/lib/data/catalogue.gen.json`, built offline by the Python pipeline in `catalogue/` (extract → harness → unify → imagepipe → export_site). Never edit the JSON by hand.
- **Shop overlay**: single edits from the admin (products, stock, photos, bestsellers) live in **Supabase** and are merged over the bundled catalogue via RPC `site_overlay`, only when its version changes; no deploy needed. See `docs/admin-overlay.md`.
- **Admin**: Preact app in `src/admin`, talks to Supabase from the browser with the public publishable key under RLS. Photos are processed in the browser (background removal, square, shadow, WebP) before upload.
- **Supabase**: Postgres + Auth + Storage, Mumbai region, project URL `https://lweambzrrklomehykqmc.supabase.co`. Schema in `supabase/migrations`. Sign-ups off; two admin logins in `admin_users`. Admin-only prices in `shop_stock` / `shop_products` (never public).
- **Leads**: forms post to `/api/lead` → Turnstile check + lead gate → `submit_enquiry`. Leads appear in the admin. Lead gate is on (7 Dec 2026). See `docs/spam-protection.md`.
- **Caching**: middleware edge Cache API keyed by URL + site version (`__BUILD_ID__`), stale-while-revalidate, ETag/304. HTML revalidates on every view so admin edits show at once (garv: keep). See `docs/caching.md`.
- **Bot protection**: Worker shield (`src/lib/security/shield.ts`, rate-limit bindings in `wrangler.jsonc`), Cloudflare zone rules (Bot Fight Mode, scanner block rule, search/API flood rate rule), Supabase flood guards. AI crawler blocking stays **off**. See `docs/bot-protection.md`.
- **Image CDN**: fixed images go through `img()` in `src/lib/img.ts`; with `PUBLIC_IMG_BASE` set, uploaded and unchanged files load from `img.raghavmotors.in` (record in `src/lib/cdn/uploaded.json`). New images load from the Worker until uploaded with `scripts/cdn-upload.mjs`. See `docs/cdn.md`.
- **Backups**: nightly GitHub Action `.github/workflows/db-backup.yml` dumps Supabase to R2 bucket `rm-backups` (needs repo secrets `SUPABASE_DB_URL`, `CLOUDFLARE_API_TOKEN`).
- **SEO**: sitemaps (`/sitemap.xml` → pages, categories, cars, brands, parts), `llms.txt`, JSON-LD (AutoPartsStore, Product, Service, FAQPage, BreadcrumbList), IndexNow (`scripts/seo/indexnow.mjs`, key file in `public/`). Indexing only on the `PUBLIC_SITE_URL` host with `PUBLIC_INDEXABLE=true`.
- **Weekly job** (`workers/weekly-job`): separate cron Worker for housekeeping, not deployed yet.

Key commands: `npm install`, `npm run dev`, `npm run build` (runs the free-plan asset guard), `npx astro check` (must stay 0 errors, 0 warnings), `npm run preview`. Tests: `bash supabase/tests/run.sh`, `cd catalogue && python3 -m pytest tests`, `cd workers/weekly-job && npm test`. Page checks with Playwright at 360 px and 1440 px.

Env var names (values in `.env.production` are public by design; secrets are Worker secrets): `PUBLIC_SITE_URL`, `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_TURNSTILE_SITE_KEY`, `PUBLIC_INDEXABLE`, `PUBLIC_IMG_BASE`, `PUBLIC_ARTICLES_URL`, `PUBLIC_SHOW_DRAFTS`, `PUBLIC_CATALOGUE_SOURCE`, `PUBLIC_POSTHOG_PROJECT_TOKEN`, `PUBLIC_POSTHOG_HOST`. Worker secrets: `TURNSTILE_SECRET`, `LEAD_GATE_SECRET`. Public values are inlined at build time: changing one needs a rebuild.

Common edits:
- Phone, hours, address, delivery towns, services: `src/content/shop.ts`.
- Ratings and review excerpts: `src/content/reviews.ts`.
- SEO copy: `src/content/seo-copy.ts`; service copy: `src/content/service-copy.ts`; town pages: `src/content/towns.ts`; Instagram reels on home: `src/content/instagram.ts`; brands: `src/content/brands.ts`.
- New car guide: Markdown in `src/content/articles/` passing the schema in `src/content.config.ts`.
- Colours/spacing/fonts: `src/styles/tokens.css` only.
- Bulk product changes: `catalogue/` pipeline; single changes: the admin panel.

Traps: never prerender public pages; keep `globalThis.__rmCatalogueSize` in `src/worker.ts`; don't set Rollup `experimentalMinChunkSize`; never put plain `.md` in `src/pages/` (use a leading `_`) or internal notes in `public/` (both get published); don't install `node_modules` on a network mount.

---

## 6. Deploy and git rules

- **`main` auto-deploys** through Cloudflare Workers Builds to the Worker `raghavmotors-site`, live on raghavmotors.in within about a minute. Each build gets a new `__BUILD_ID__`, which refreshes all edge-cached pages.
- Claude pushes through the GitHub account **raghavmotorsdehradun**.
- **Push to `main` is under garv's standing approval** for site changes he asks for. Always `git fetch` and rebase on `origin/main` first; **never force-push**; keep commits small with clear messages naming garv's ask.
- Before pushing a code change: `npm run build` and `npx astro check` clean; check the changed page at 360 px and 1440 px when it is visual.
- Branch work for larger changes uses `claude/<topic>` branches; merge into `main` when done and checked.
- **Never commit**: secrets (API tokens, Cloudflare/Supabase keys beyond the public publishable/site keys already in `.env.production`, service-role keys, DB URLs, passwords, `.env`), or **private price data** (supplier price lists, `database/private-prices/` CSV/SQL, cost/sell prices). `catalogue/prices/` holds code only.
- Cloud settings (Cloudflare zone, Supabase project, DNS, GitHub settings) and anything irreversible need garv's explicit OK each time.

---

## 7. Accounts and where things live (names only)

| Service | Account / place | Notes |
|---|---|---|
| GitHub | `raghavmotorsdehradun` (org/user owning the repo) | Old site repo belongs to `raghavvirmani2110` (no write access for Claude as of 2 Dec 2026) |
| Cloudflare | account with workers.dev subdomain `shop-raghavmotors`; zone `raghavmotors.in` | Worker `raghavmotors-site`; R2 buckets `rm-photos` (images), `rm-backups` (DB backups); Turnstile widget for forms |
| Supabase | project `lweambzrrklomehykqmc` (Mumbai) | Free plan. Two admin logins. TOTP 2FA recommended |
| Google | shop's Google account (ideally the shop's own Gmail) | Business Profile, Search Console (domain property), Bing via import |
| Justdial | profile "Raghav Motors, Dilaram Bazar" | Shows wrong "Est. 1990" and "Open 24 Hrs": to fix |
| Instagram | `raghav_motors` | Bio link raghavmotors.in |
| Secrets | Worker secrets in Cloudflare; GitHub repo secrets (`SUPABASE_DB_URL`, `CLOUDFLARE_API_TOKEN`); tokens given to a session for one job | Never in git, never in chat logs, never in this file |

---

## 8. Shared folder and local files (outside git)

Project shared folder `raghavmotors/` (Claude project files; mounted at `/mnt/project-files/raghavmotors/` in cloud sessions):
- `database/`: original approved schema (`01`–`04` SQL), `admin-contract.md`, `storage.md`, `README.md`. **`database/private-prices/`: admin-only cost/sell prices extracted from supplier lists. NEVER copy into the repo or any public place.**
- `design/`: brand directions, logo rounds and final SVGs, `design-handoff.md`, `design-quality-SKILL.md`.
- `go-live/`: `cdn-assets.md`, `google-search-console.md` (launch-day Google/Bing steps).
- `expert-review-2/`: `decisions-for-garv.md`, `seo/off-site-steps.md`, speed notes, UI patches.
- `old-site-redirect/`: redirect pages for the old GitHub Pages site + README.
- `reels/`: 15 reels, captions, `posting-plan-from-17-dec.txt`, `instagram-posting-plan.xlsx`.
- `review-card/`: printable Google/Justdial review QR cards.
- `uplift/`, `site/`, `qa-2026-12-01/`: screenshots and change notes from review rounds.

garv's MacBook (`~/Downloads/untitled folder 2/`): supplier catalogues and **price lists** (PDFs: Amaron, Castrol, Liqui Moly, Motul, Bosch, ZIP, Sofima, Waxpol, KK Lighting and others) used as catalogue and photo sources, plus WhatsApp images and social logo/banner PNGs. Price lists stay off git. The social images are copied into `docs/brand-assets/`.

---

## 9. Status and open items (as of 8 Dec 2026)

Done:
- Site live on raghavmotors.in, indexable, www redirect, admin host, image CDN with 6,723 images on R2, nightly DB backup, bot shield and zone rules, lead gate on and security migration `20261207000200` applied, ~9,600 products with ~6,600+ checked photos, 130 car guides, town delivery pages, battery finder, workshops page.

Open (needs garv or a sign-in):
1. **Old site redirect**: flip `raghavvirmani2110/raghavmotors` to redirect to raghavmotors.in (files in shared folder `old-site-redirect/`; needs collaborator access or garv uploads two files). Keep it served at least a year.
2. **Google**: Search Console domain property + sitemap submit + request indexing of key pages; Bing import; website link on the Business Profile; profile rename to "Raghav Motors"; categories and service area (steps in shared `go-live/google-search-console.md` and `expert-review-2/seo/off-site-steps.md`).
3. **Justdial**: correct year and hours, add website. Confirm whether "Est. 1990" is right (our facts: Das Sons ~50 years ago, Raghav Motors 2000).
4. **Apple Business Connect** and **Bing Places**: claim.
5. **Cloudflare settings** (each needs OK): Crawler Hints on; keep Web Analytics auto-injection on (garv, 28 Dec 2026: the public pages' CSP allows it, admin still blocks it); delete or fix the Workers Builds trigger for branch `claude/project-thread-32hpkz` (runs invalid `npx wrangler preview`); HSTS `includeSubDomains`; consider `workers_dev: false`.
6. **Admin security**: Supabase TOTP 2FA for both admin logins; minimum password length ≥ 10. Two TEST lead rows awaiting delete confirmation.
7. **Upgrade**: Astro 7 + `@astrojs/cloudflare` 14 after launch (advisories, low exposure), then hash-based CSP.
8. **Workshops trade terms** (GST bill, trade rate on WhatsApp, account terms, cut-off time) are drafted but **held until the owner confirms**. Don't publish them.
9. **Jump start**: don't claim spare batteries carried in the van beyond "battery test and fitting".
10. **Instagram plan**: 22 posts from Thu 17 Dec 2026 to Mon 11 Jan 2027 (plan in shared `reels/`). Never quote prices in comments; answer with WhatsApp 9719191710.
11. Growth plan open questions for the owner: monthly revenue and trade share, trade terms, how fast parts go to the hills, who owns the weekly habits. See `docs/gtm/growth-plan.md`.
12. Weekly-job Worker not deployed.
13. Product photos: about a third of products still show a drawing instead of a checked photo; more rounds via the catalogue pipeline.

---

## 10. Where to read more (in repo)

| Topic | File |
|---|---|
| Map of the code | `llm.md` (root) and each folder's `llm.md` |
| Admin overlay | `docs/admin-overlay.md` |
| Data contract (partly dated) | `docs/data-contract.md` |
| Backend setup | `docs/backend-setup.md` |
| Spam / leads | `docs/spam-protection.md` |
| Bot protection | `docs/bot-protection.md` |
| Caching and free limits | `docs/caching.md` |
| Image CDN | `docs/cdn.md` |
| Security review | `docs/security.md` |
| SEO launch / submit | `docs/seo-launch.md`, `docs/seo-submit.md` |
| Go-to-market and growth | `docs/go-to-market.md`, `docs/gtm/growth-plan.md`, `docs/gtm/print/` |
| Car guides briefs | `docs/articles/` |
| Catalogue pipeline | `catalogue/llm.md`, `catalogue/SPEC.md` |

When you learn a lasting fact or decision, add it here (and to `src/content/shop.ts` if it is a shop fact) in the same commit.
