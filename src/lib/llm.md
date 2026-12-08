# src/lib

Shared, framework-light logic used by pages, components, middleware and the admin: runtime config, URL table, formatting, WhatsApp text, spec labels, article helpers, Turnstile, plus the data layer and cache/security/SEO helpers in subfolders.

## Files
- `config.ts`: reads `import.meta.env` once. Exports `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SITE_URL` (default `http://localhost:4321`), `supabaseKeyHeaders()` (apikey, plus Bearer only for legacy JWT keys), `INDEXABLE_FLAG` (`PUBLIC_INDEXABLE === 'true'`), `SITE_HOST`, `isPreviewHost(host)` (workers.dev, pages.dev, localhost, 127.x), `isIndexable(url)`, `ARTICLES_URL`, `ARTICLES_HOST`, `SAMPLE_MODE` and `DB_ENABLED` (opposites: Supabase configured or not), `CATALOGUE_FROM_SUPABASE` (`PUBLIC_CATALOGUE_SOURCE=supabase`), `imageUrl(path, bucket)` (Supabase paths become `/img/<bucket>/<path>`; `sample/...` stays a static file), `absoluteUrl(path)`, type `Bucket`. Used by almost everything.
- `routes.ts`: `routes` object, the one table of public URLs (home, category(slug), model(make, model), product(slug), request (also serves the old /order-service, which redirects), workshops, contact, jumpStart, brands, delivery, review, services, admin, `articles.{home,topic,article,searchIndex}`, `shop(path)`), and `NAV` (menu entries). Guide links become absolute when `PUBLIC_ARTICLES_URL` is set.
- `format.ts`: phone and fitment text. `digits`, `e164India`, `telHref`, `displayPhone`, `altPhone(s)`, `shortMake`, `carFullName(make, model)` (does not double the make word), `fitmentLong/Short/Car`, `fitSummary(fitments, {prefer, show})`, `GENERAL_FIT` ("General fit, ask us"), `stockLabel(stock, settings)`, `shortAddress`, `mapsHref`.
- `whatsapp.ts`: `buildMessage(template, vars)` fills `{name} {code} {part_number} {car} {link}` and drops empty parts tidily; `DEFAULT_TEMPLATE`, `waHref(number, text)`, `GENERAL_MESSAGE`, `searchMessage(q)`, `requestPartMessage(...)`. Pure; works on server and client.
- `specs.ts`: `specRows(specs)` (ordered label/value rows, unit tidy such as "68 Ah", "12 V") and `keySpecOf(specs)` (one short line for tiles, at most two values). Known keys and their labels are in the `LABELS` array; unknown keys get a label made from the key.
- `articles.ts`: helpers over the `articles` content collection. `getArticles()` (cached, drafts hidden unless dev or `PUBLIC_SHOW_DRAFTS=true`, newest first by updated/published), `byTopic`, `featured`, `relatedTo`, `readingMinutes`, `heroSet(src)` (400/800/1200 srcset), `fmtDate`, `isoDate`, `guidesAbsolute`, `guidesFile`, `searchRows`, `guidesFor(...)` (guide pointers for shop pages), `TYPE_LABEL`, `SHOP_LINK_LABEL`, `DIY_LEVEL`, `TOPIC_ORDER`. Imports `astro:content`, so pages and the sitemap only.
- `article-topics.ts`: `ARTICLE_TOPICS` (ten topics with name, blurb, `art` drawing slug) and type `ArticleTopic`. Separate from `content.config.ts` so the Worker never bundles the Node-only loader.
- `theme.ts`: type `SiteTheme` (= `ShopSettings['site_theme']`, 'dark' | 'light'), `asSiteTheme(v)` (anything but 'light' is dark), `siteTheme(settings)` (typed `settings.site_theme`, which every data mode fills: overlay `siteTheme`, the DB column, or the sample 'dark'), `themeOf(Astro.locals)` (the page theme the layouts stored), `THEME_COLOR`. Used by: layouts, ThemeHead, Logo, the data layer, the admin (`admin/theme.ts`).
- `category-art.ts`: `categoryArt(slug, parentSlug?)` returns `/cat-art/<name>.svg`. Lookup: exact slug map, then regex rules on the slug, then the parent's drawing, then `part`. Drawings live in `public/cat-art/`, made by `scripts/category-art/build.py`.
- `category-photo.ts`: REAL photos for category and type tiles (owner, 8 Dec 2026, no drawings on tiles). `categoryPhoto(slug, parentSlug?)` (400 px URL), `categoryPhotoSet(...)` (400/800 srcset pair), `categoryPhotoPath(...)` (800 path). Map `PHOTO` slug -> `/catalogue-img/<hash>-800.webp` (or `/cat-photo/more-parts-800.webp`); lookup slug, then parent slug, then the More Parts photo. A category's own `image_path` wins in the callers. Types with no photo of their own are commented in the map and show the parent's. To change a tile photo edit the map (one line per slug).
- `lead-gate.ts`: server only, used by `pages/api/lead.ts`. `readGateEnv(locals)` (secrets `TURNSTILE_SECRET`, `LEAD_GATE_SECRET`, test override `TURNSTILE_VERIFY_URL`) and `verifyTurnstile(secret, token, ip)` returning `'ok' | 'drop' | 'suspect'` (only Cloudflare's `invalid-input-response` drops a lead; anything else is kept and marked suspect).
- `turnstile.ts`: browser side Cloudflare Turnstile. `warmTurnstile()`, `takeTurnstileToken()` (sync), `getTurnstileToken(ms)`. Uses `PUBLIC_TURNSTILE_SITE_KEY`; with no key every call yields null. Loads the script only on first focus, never on page load, and nothing here can block opening WhatsApp.
- `photo-style.json`: the single numeric spec of the product-photo look (canvas 1200/400, backdrop colours, framing shares, shadow, edges). Read by the admin upload pipeline (`admin/photos/uniform/config.ts`) and by the Python pipeline in `catalogue/imagepipe`. Change it, then rebuild catalogue photos (`python -m imagepipe assets --force && python -m imagepipe publish` in `catalogue/`).
- `database.types.ts`: hand-written Supabase `Database` type (tables, views, enums, functions) plus helpers `Tables<>`, `TablesInsert<>`, `Enums<>`, `NotLiveReason`, `EnquirySource`, `FitmentInput`. Matches `supabase/migrations`; regenerate with `supabase gen types` once a project exists. Admin shop tables are not in it (admin uses an untyped client).

## How it fits together
`config.ts` decides the mode. With `PUBLIC_SUPABASE_URL` and key set, `DB_ENABLED` is true: the bundled catalogue is overlaid with the shop's Supabase changes, enquiries are saved, `cache/version.ts` polls the site version. Without them the site runs on the bundled catalogue alone (SAMPLE_MODE true, enquiries not saved). Pages call `getData()` from `lib/data`; URLs come from `routes`; phone, car and WhatsApp text come from `format.ts` and `whatsapp.ts`.

## Gotchas and rules
- No prices, ever, on public pages; WhatsApp messages say "share the price" only as a request wording in the template (owner approved).
- `PUBLIC_*` values are inlined at build time: changing them needs a rebuild/deploy.
- `lead-gate.ts` reads secrets and must never be imported by browser code; `turnstile.ts` is browser only.
- `photo-style.json` is shared with Python; keep keys stable.

## Subfolders
- `cache/`: site version for cache keys, see [cache/llm.md](cache/llm.md)
- `data/`: the data layer, see [data/llm.md](data/llm.md)
- `security/`: bot shield and security headers, see [security/llm.md](security/llm.md)
- `seo/`: sitemap builder, see [seo/llm.md](seo/llm.md)
