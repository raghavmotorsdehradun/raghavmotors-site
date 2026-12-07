# src/pages

The guides in `src/pages/` are named `_llm.md` because Astro turns any `.md` file in this folder into a web page; files starting with `_` are ignored by the router.

Every route of the site (Astro file-based routing, all server-rendered on the Worker except the admin pages, which are prerendered). Pages stay thin: they call `getData()` from `src/lib/data`, then render components from `src/components` inside `layouts/Base.astro` (or `ArticlesLayout`, `Admin`).

## Caching (applies to all public routes)
Pages set no Cache-Control themselves unless listed below. `src/middleware.ts` handles it: browser gets `public, max-age=0, must-revalidate` plus `ETag: W/"<site version>"` (304 without rendering when it matches); Cloudflare edge copy stored 24 h keyed by URL plus site version (`lib/cache/version.ts`), so an admin save or a deploy invalidates everything. Cached only for 200, 301, 308, 404. `/admin*` is `no-store` and noindex. `/img/*` sets its own year-long cache. POST routes are never cached.
Many listing pages also use trailing-slash 301s (`withoutTrailingSlash` in `components/catalogue/lib.ts`) and 302 redirects for out-of-range `?page=` and for filters that match nothing.

## Routes
Public pages (all `Base.astro`, all read `getData().getSettings()`):
- `/` (`index.astro`): home, dark, not search-first (search is the header icon). Sections: hero, shop by category, shop by car brand, brands, "Our bestsellers" (`getBestsellers(12)`, else `getFeatured`), luxury parts on order, reviews (`content/reviews`), shop facts, also at the shop, workshop band with brake-disc animation (its WhatsApp text is "Hi Raghav Motors. Parts list for my workshop / my fleet:"), Instagram reels, car guides, "Can't find your part" and contact cards. Data: settings, category tree, bestsellers, makes, guides.
- `/categories` (`categories.astro`): top-level categories (step 1 of the picker). Data: settings, category tree, `getFacets({q:''})` for counts.
- `/category/<slug>` (`category/[slug].astro`): category or subcategory listing, filter rail (desktop) or sticky bar plus sheet (phones). Main category with several types first shows a type picker; `?all=1` shows the whole category. URL filters: `?model= ?brand= ?size= ?sub= ?page=`. Data: `getCategoryBySlug`, `getMakes`, `getBrands`, `listProducts` (page size constant), `getFacets`. Filtered or paged variants are noindex. Copy from `content/seo-copy.ts`.
- `/part/<slug>` (`part/[slug].astro`): product page: photos, brand, name, part number chip, fits, stock label, WhatsApp and call buttons, tabs (details, fits cars, part numbers), alternatives and related parts. Data: `getProductBySlug`, `getAlternatives(6)`, `getRelated`, `getBrands`, `getCarPartCounts`, `getMakes`. Old slugs 301 via `lib/data/part-slug-redirects.json`. Unknown slug: status 404, noindex "Part not found". No prices; the RM code is not shown.
- `/search` (`search.astro`): server-rendered results in the shared listing frame; `?q= ?model= ?category= ?brand= ?size= ?page=`. Always noindex. A query naming a car or make redirects (302) to that car or make page. Data: `listProducts`, `getFacets`, makes, brands, tree.
- `/cars` (`cars/index.astro`): makes with parts. Data: `getMakes`, `getCarPartCounts`.
- `/cars/<make>` (`cars/[make]/index.astro`): models of a make. Data: `getMakeBySlug`, counts. Empty makes are noindex.
- `/cars/<make>/<model>` (`cars/[make]/[model].astro`): parts that fit the car, listing frame, `?category= ?brand= ?size= ?page=`; sets the "Your car" context (`scripts/car-pill.ts`). Models without parts show an "Ask us" page and are noindex.
- `/cars/go` (`cars/go.ts`): GET `?make=&model=`, 302 to the model, make or `/cars`; no-JS fallback of the home car form; only redirects to checked internal routes.
- `/brands` (`brands/index.astro`): brands grouped by main category with logo tiles and an A to Z list. `/brands/<slug>` (`brands/[slug].astro`): one brand's parts, `?category=` view is its own indexable page, any other filter makes it noindex.
- `/services` (`services/index.astro`) and `/services/<slug>` (`services/[slug].astro`): service pages, copy from `content/service-copy.ts` and facts from `content/shop.ts`, with FAQ JSON-LD (`faqPage` from `content/seo-copy.ts`).
- `/jump-start` (`jump-start.astro`): jump-start help; the form is a GET that re-renders with a ready WhatsApp link (works without JS), with JS adds live message and "Use my location". Under 360px wide its name and mobile fields stack. Data: settings, `getCarsWithParts`.
- `/request` (`request.astro`): request a part (shared `components/enquiry/RequestForm.astro`, GET fallback, up to 5 photos with JS; prefill `?part= ?q= ?category= ?make= ?model= ?year= ?pn= ?name=`). `/order-service` (`order-service.astro`): same form in "order" mode (parts list or chassis number, collect next day or delivery).
- `/workshops` (`workshops.astro`): on the same template as `/order-service`: `PageBand` (tall, with sample drawings), "Who it's for" panels (workshops and garages, cab and taxi operators, mechanics outside Dehradun), numbered "How it works" steps, then a form card (`#list`: name and mobile, WhatsApp button, "Or call" buttons for the shop phones) with trust and supply blocks. WhatsApp text: "Hi <shop>. Parts list for my workshop / my fleet:" (the form adds "this is <name>"). Delivery places come from `delivery.sentTo` in `content/shop.ts`.
- `/delivery`, `/contact`: static content pages built from settings and `content/shop.ts`. `/delivery` has the title "Car parts delivery in Dehradun and nearby towns" and a meta description that names the towns in `delivery.sentTo`; the page body keeps the short wording. `/review` (`review.astro`): two buttons to Google and Justdial review pages, noindex; left-aligned on the site column like other pages.
- `/articles` (`articles/index.astro`), `/articles/topic/<topic>` (`articles/topic/[topic].astro`), `/articles/<slug>` (`articles/[slug].astro`): car guides from the `articles` content collection through `lib/articles.ts`, in `ArticlesLayout`. These three set `Cache-Control: public, s-maxage=60, stale-while-revalidate=600`. `[slug]` also loads up to 4 products per `shopCategories` entry for "Parts for this job". On `articles.<domain>` the middleware rewrites `/` and `/x` to these routes.
- `404.astro`: not-found page; sets status 404 and `Cache-Control: public, max-age=0, s-maxage=60`, noindex.

Files and feeds:
- `/robots.txt` (`robots.txt.ts`): everything disallowed unless `isIndexable(url)`; on the real domain allows all, names AI crawlers explicitly, disallows `/admin`, `/api/`, `/search` and filter parameters, links `/sitemap.xml`. `s-maxage=3600`.
- `/llms.txt` (`llms.txt.ts`): plain Markdown summary for AI assistants built from settings, shop content, categories, makes, brands, guides. `s-maxage=3600`.
- `/sitemap.xml` (`sitemap.xml.ts`) and `/sitemap-<name>.xml` (`sitemap-[name].xml.ts`): built by `lib/seo/sitemap.ts`; unknown name gives 404. `s-maxage=3600`.
- `/articles/search-index.json` (`articles/search-index.json.ts`): small JSON for the guides' client search. `max-age=300, s-maxage=3600`.

API routes (`prerender = false`):
- `GET /api/search` (`api/search.ts`): type-ahead (max 6 items with name, slug, meta, thumb) and `count=1` mode for the filter sheet. Params `q category model brand size`. Cache `public, max-age=0, s-maxage=60, stale-while-revalidate=600`; errors `no-store`. Cached at the edge by middleware. Rate limit `RL_SEARCH`.
- `GET /api/cars` (`api/cars.ts`): makes and models that have parts, for the "My car" picker. `max-age=300, s-maxage=3600, stale-while-revalidate=86400`.
- `POST /api/lead` (`api/lead.ts`): the server path for saving a lead. Origin check, JSON only, 8 KB cap, per-IP soft limit (12 per 10 min per isolate), honeypot `hp`, Turnstile verification (`lib/lead-gate.ts`), saved through the DB function `submit_enquiry(payload, LEAD_GATE_SECRET)` (falls back to a plain insert without a secret). Always `no-store`. Answers are bare (204, 400, 403, 413, 415, 429, 502) so a bot learns nothing.
- `GET /api/admin/base.json` (`api/admin/base.json.ts`): the bundled catalogue as shipped, with ETag; `public, max-age=300`. Public data, used by the admin.
- `GET /img/<bucket>/<path>` (`img/[...path].ts`): proxy to Supabase public storage for buckets `product-images` and `site-images` only, path whitelisted (`[A-Za-z0-9._-/]`, no `..`); edge-cached; response `public, max-age=31536000, immutable`; SVGs get a sandbox CSP. Returns 404 when Supabase is not configured.
- `/admin`, `/admin/reset-password`, `/admin/enquiries/?id=<uuid>` (`admin/*.astro`): prerendered shells that mount the Preact `App` or `ResetPassword` (`client:only`).

## Gotchas and rules
- Bracketed folders (`[slug]`, `[make]`, `[...path]`, `[name]`, `[topic]`) are dynamic routes, covered here, not in their own llm.md.
- Keep pages server-rendered. A prerendered page skips the middleware.
- Content rules: no prices; every product leads to "Ask on WhatsApp" or "Call the shop"; never say parts are sourced or ordered in; non-stock label is "Available on order"; never write the word "counter"; English only. Sample or placeholder data stays out of pages.
- Noindex is decided per page through the `noindex` prop of `Base.astro` and globally by `middleware.ts` for non-real hosts.
- Add a new public page: create it here, add it to `lib/routes.ts`, to `lib/seo/sitemap.ts` (`pages` case) if indexable, and to `llms.txt.ts` if useful.

## Subfolders
Each holds route files only; details of the routes are above and in each folder's llm.md.
- `admin/`: prerendered admin shells, see [admin/_llm.md](admin/_llm.md) (and `admin/enquiries/`, [_llm.md](admin/enquiries/_llm.md))
- `api/`: JSON and form endpoints, see [api/_llm.md](api/_llm.md) (and `api/admin/`, [_llm.md](api/admin/_llm.md))
- `articles/`: car guides, see [articles/_llm.md](articles/_llm.md) (and `articles/topic/`, [_llm.md](articles/topic/_llm.md))
- `brands/`: [brands/_llm.md](brands/_llm.md)
- `cars/`: [cars/_llm.md](cars/_llm.md) (`cars/[make]/` covered there)
- `category/`: [category/_llm.md](category/_llm.md)
- `img/`: [img/_llm.md](img/_llm.md)
- `part/`: [part/_llm.md](part/_llm.md)
- `services/`: [services/_llm.md](services/_llm.md)
- `delivery/[town].astro`: `/delivery/<town>`, one page per place in `content/towns.ts` (unknown slug rewrites to 404). Uses `components/towns/BestsellerRail.astro`. `/delivery` lists the towns as links.

- `car-battery.astro`: `/car-battery`, the battery finder (H1, grouped car select as a GET to `/cars/go?car=make/model&category=<battery slug>`, battery brands linking to `/brands/<slug>?category=`, 8 batteries mixed by brand, jump start pointer, `AskPanel`, FAQ). Copy in `content/seo-copy.ts` `carBatteryCopy`. Battery category found by slug regex /batter/ in the tree.

- `/` also has a "Send a photo of your part" button linking to `/request#photos`.
