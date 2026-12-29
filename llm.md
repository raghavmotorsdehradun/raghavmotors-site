# Raghav Motors site: start here

**First read [`docs/KNOWLEDGE_BASE.md`](docs/KNOWLEDGE_BASE.md)**: business facts and rules, decisions, accounts, deploy and push rules, open items, links. This file is the code map.

Read this file first, then the `llm.md` in the folder you are about to change. Every folder that holds source code has its own `llm.md` (named `_llm.md` inside `src/pages/`, where a plain `.md` would become a web page; the `public/` guide is `public.llm.md` at the repo root so it is never served) that lists its files, key exports, who uses them and the traps. This file is the map.

## What the product is
A mobile-first catalogue website for RAGHAV MOTORS, a family car parts, accessories and batteries shop at 87 Rajpur Road, Dilaram Bazaar, Dehradun (third generation: Das Sons, then Raghav Motors since 2000). Visitors browse about 9,000 parts by category, car or brand, read car guides, and contact the shop on WhatsApp or by phone. There is no cart and no checkout. The shop's own staff edit products, photos, bestsellers and leads in an admin panel.

Shop facts (phones, address, hours, links) live in one file: `src/content/shop.ts`. Never hard-code them elsewhere.

## Business rules that code must respect
- No prices on any public page, in JSON-LD, in WhatsApp text or in the catalogue export. Admin-only cost/sell prices exist in Supabase and must never reach public responses. (Jump start copy "starts at ₹600" is the one owner-approved exception.)
- Never say or imply parts are sourced or ordered in from vendors or distributors. Non-stock label is "Available on order". Help text is "Can't find your part? Ask us."
- Never use the word "counter" in customer-facing text; say shop or store.
- Never invent facts, ratings or reviews. Real ratings: Google 4.9, Justdial 5.0; the shop sets both review counts in the admin (More > Review counts), and `src/content/reviews.ts` (470, 756) is the fallback. Print counts only through `reviewsFrom(settings)` / `getReviews()` (`src/lib/review-counts.ts`). Not a Hyundai authorised retailer.
- Phones shown as plain 10 digits (9719191710, 7536013474; 9368646889 calls only). English only.
- Every product leads to "Ask on WhatsApp" (prefilled with name, part number, link) or a call. Forms stay bare: no helper lines, no notices. No privacy page, no analytics except Cloudflare's visitor counter and PostHog (`docs/analytics.md`) on public pages, no tickers with pause buttons.
- Design: dark theme by default, black with a lime accent, Google Sans Flex font (self-hosted in `public/fonts/`, sentence-case semibold headings, rules in `src/styles/type.css`); an optional light theme (`<html data-theme="light">`, tokens in `src/styles/theme-light.css`, chosen by `settings.site_theme` or previewed per tab with `?theme=light`). On light, lime is only a fill behind black ink and lime-coloured text is olive. WhatsApp green only on WhatsApp actions. All motion uses transform/opacity and respects `prefers-reduced-motion`.
- Free tiers only (Cloudflare Workers free, Supabase free). Keep per-request CPU tiny (10 ms limit).

## Architecture in one picture
```
Browser
  │
  ▼
Cloudflare Worker (src/worker.ts)
  ├─ shield: bot and rate limits (src/lib/security/shield.ts, bindings in wrangler.jsonc)
  ├─ static assets (dist/, from public/ and the Astro build), headers from public/_headers
  └─ Astro app, output 'server'
       └─ src/middleware.ts: admin and articles hosts, redirects, noindex on previews,
          edge Cache API keyed by URL + site version, ETag/304
            └─ src/pages/**  (public pages server-rendered, /admin prerendered)
                 └─ getData()  (src/lib/data/index.ts)
                      ├─ bundled catalogue: src/lib/data/catalogue.gen.json (made by catalogue/)
                      └─ + shop overlay from Supabase RPC site_overlay, only when its version changes
Admin (/admin, or admin.<domain>): Preact app in src/admin, talks to Supabase from the browser
  with the public anon key under RLS; photos are processed in the browser (background removal,
  square, shadow, WebP) before upload.
Supabase: Postgres + Auth + Storage. Schema in supabase/migrations. Photos served via /img/<bucket>/<path>.
```

## Folder map
| Folder | What it is | Guide |
|---|---|---|
| `src/` | All runtime code: Worker entry, middleware | [src/llm.md](src/llm.md) |
| `src/pages/` | Every route: pages, API (`/api/search`, `/api/cars`, `/api/lead`, admin JSON), sitemaps, robots, llms.txt, `/img` proxy | [src/pages/_llm.md](src/pages/_llm.md) |
| `src/components/` | Astro components by area (home, product, catalogue, listing, enquiry, seo, ...) | [src/components/llm.md](src/components/llm.md) |
| `src/layouts/` | `Base` (public shell, head, header, footer), `ArticlesLayout`, `Admin` | [src/layouts/llm.md](src/layouts/llm.md) |
| `src/lib/` | Config, routes table, formatting, WhatsApp text, specs, data layer, cache, security, SEO | [src/lib/llm.md](src/lib/llm.md) |
| `src/lib/data/` | The data layer: catalogue reader, search, overlay merge, enquiry saver | [src/lib/data/llm.md](src/lib/data/llm.md) |
| `src/scripts/` | Small vanilla browser scripts (motion, search overlay, forms, taps) | [src/scripts/llm.md](src/scripts/llm.md) |
| `src/styles/` | `tokens.css` (all design tokens), base, type, motion, admin, articles CSS | [src/styles/llm.md](src/styles/llm.md) |
| `src/content/` | Shop facts, copy, reviews, brand logos, Markdown car guides | [src/content/llm.md](src/content/llm.md) |
| `src/admin/` | Preact admin app: products, categories, bestsellers, leads, photo pipeline | [src/admin/llm.md](src/admin/llm.md) |
| `public/` | Static files: fonts, product photos (`catalogue-img/`), drawings, logos, background-removal model, `_headers` | [public.llm.md](public.llm.md) (kept outside public/ so it is never served) |
| `catalogue/` | Offline Python pipeline that builds the catalogue and its photos from brand sources | [catalogue/llm.md](catalogue/llm.md) |
| `supabase/` | Migrations, seed, SQL tests, setup | [supabase/llm.md](supabase/llm.md) |
| `workers/weekly-job/` | Separate Cloudflare cron Worker (weekly housekeeping), not deployed yet | [workers/llm.md](workers/llm.md) |
| `scripts/` | Dev tools: asset budget check, font subsetting, OG image, local backend, article and drawing generators | [scripts/llm.md](scripts/llm.md) |
| `docs/` | Design notes, data contract, backend setup, caching, security, SEO launch, go-to-market and growth plan, print designs | [docs/llm.md](docs/llm.md) |

## Commands
- `npm install` then `npm run dev`: local site. With no `.env` it runs without Supabase (catalogue from the bundled JSON, admin in demo mode, nothing saved).
- `npm run build`: production build, then `scripts/check-assets.mjs` checks free-plan limits (20,000 static files, 25 MiB per file, 64 MiB Worker, catalogue load time) and warns about public folders with no cache rule.
- `npx astro check`: type check. Must stay at 0 errors and 0 warnings.
- `npm run preview`: the built Worker in local wrangler on port 4321.
- `node --experimental-strip-types scripts/test-overlay.mjs`: tests for the overlay merge on the real catalogue.
- Database tests: `bash supabase/tests/run.sh`. Weekly job tests: `cd workers/weekly-job && npm test`. Catalogue tests: `cd catalogue && python3 -m pytest tests`.
- Page checks: Playwright with the pre-installed Chromium at 360 px and 1440 px (never run `playwright install`).

Env vars (names only, see `.env.example`): `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_SITE_URL`, `PUBLIC_INDEXABLE`, `PUBLIC_TURNSTILE_SITE_KEY`, `PUBLIC_ARTICLES_URL`, `PUBLIC_SHOW_DRAFTS`, `PUBLIC_CATALOGUE_SOURCE`, `PUBLIC_POSTHOG_PROJECT_TOKEN`, `PUBLIC_POSTHOG_HOST`. Worker secrets: `TURNSTILE_SECRET`, `LEAD_GATE_SECRET`. Public values are inlined at BUILD time, so changing one needs a rebuild. Never commit secrets (`.env` is gitignored).

## Deploy
`main` on GitHub auto-deploys through Cloudflare's build to the Worker `raghavmotors-site`. Work on a branch; whoever owns the release merges to `main`. Every build gets a new `__BUILD_ID__`, which changes every edge cache key, so a deploy refreshes all cached pages.

## Common tasks
- Change a phone number, hours or a social link: `src/content/shop.ts`.
- Change site copy: the page in `src/pages/` or its component; SEO copy in `src/content/seo-copy.ts`; service copy in `src/content/service-copy.ts`.
- Add or fix products in bulk: run the `catalogue/` pipeline (extract, `harness run`, `unify.build`, `imagepipe`, `unify.export_site`), never edit `catalogue.gen.json` by hand. Single edits: the admin panel (stored as an overlay in Supabase, no deploy needed).
- Add a page: a new `.astro` file in `src/pages/` using `layouts/Base.astro`, add its URL to `src/lib/routes.ts`, and to the sitemap in `src/lib/seo/sitemap.ts` if it should be indexed.
- Change colours, spacing, fonts or shadows: only `src/styles/tokens.css` (dark) and `src/styles/theme-light.css` (light, same token names). A new hard-coded colour in a component needs a light override next to it (`:global(html[data-theme='light']) .x { ... }`).
- Add a car guide: a Markdown file in `src/content/articles/` that passes the schema in `src/content.config.ts` (the build fails otherwise).
- Change caching: `src/middleware.ts` and `src/lib/cache/version.ts`. Change security headers: `src/lib/security/headers.ts` and `public/_headers` together.

## Traps that have bitten before
- Do not prerender public pages: prerendered pages skip the middleware (edge cache, noindex on previews, host rewrites).
- Keep the `globalThis.__rmCatalogueSize` line in `src/worker.ts`: it forces the 3 MB catalogue to parse at start-up instead of inside the first request.
- Do not set Rollup `experimentalMinChunkSize`: it pulls admin WebP encoder code into public pages.
- `CLAUDE.md` and `README.md` contain older notes (white "Studio" layout, SAMPLE fixtures, RM codes shown). The code and these `llm.md` files describe the current state: dark theme, bundled catalogue, RM codes hidden from customers.
- Never put `.md` files in `src/pages/` without a leading `_`, and never put internal notes in `public/`: both get published.
- `/mnt/project-files` (if you work in Claude's project environment) is a network mount: never install `node_modules` there.
