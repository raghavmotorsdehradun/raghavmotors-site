# scripts/

Developer and build helper scripts. Only `check-assets.mjs` and `subset-fonts.py` are wired into `package.json` (`npm run build` and `npm run fonts`); the rest are run by hand.

## Files
- `check-assets.mjs`: free-plan guard run after `astro build` (`npm run build`). Limits are those of Cloudflare Workers Free (read 7 Dec 2026). Fails the build if `dist/` has more than 20,000 files, any file over 25 MiB, or `dist/_worker.js` is over 64 MiB uncompressed (there is no gzip cap any more); warns at 90%. It also times the load of the bundled catalogue chunk (stand-in for Worker startup, limit 1 s on Cloudflare) and warns above 450 ms, and warns about top-level `public/` folders that have no Cache-Control rule in `public/_headers`. See `docs/caching.md`. Product photos in `public/catalogue-img` are what grow; the plan is to move them to R2 when the count nears the limit.
- `brand-logos-light.py`: makes light-theme twins of brand logos whose lettering is off-white on transparency (connected off-white areas that touch transparency go to near-black; white inside a coloured panel stays). Writes only logos that changed; copy the ones in `LIGHT_TWINS` (`src/content/brands.ts`) to `public/brands/light/`. Needs Pillow.
- `make-logos.mjs`: `node scripts/make-logos.mjs <source folder>` makes the car maker logos in `public/makes/` (own colours, baked bevel, thickness and shadow) and prints the sizes table for `src/content/make-logos.ts`. Takes about 4 minutes; sources are named in its header.
- `subset-fonts.py`: `npm run fonts`. Downloads Google Sans Flex (SIL OFL 1.1, fontsource 5.3.5, the weight-axis-only "wght" build), limits it to weight 400-700, subsets to Latin and writes `public/fonts/google-sans-flex-var.woff2` (about 31 KB) plus a tiny rupee-only face (U+20B9, from latin-ext) for the one allowed price on `/jump-start`. Needs fonttools and brotli and network.
- `og-image.cjs`: renders `public/og-default.png` (1200x630) with Playwright from the dark tokens, the self-hosted Google Sans Flex and `src/assets/logo/lockup-stacked-dark.svg`. Run `NODE_PATH=$(npm root -g) node scripts/og-image.cjs`.
- `shoot.cjs`: screenshot and audit helper. For each page in `PAGES` (default only `/`) at 360x800 and 1440x900 it saves full-page PNGs and reports horizontal overflow, the lowest text-contrast pairs and console errors; home also gets scroll shots, a reduced-motion pass, search overlay and phone menu. Env: `PW` (playwright path), `BASE`, `OUT`, `PAGES` (default just `/`). Uses pre-installed Chromium; never run `playwright install`.
- `sample-art.py`: generates the SAMPLE product drawings in `public/sample/` (SVG on a grey stage), stand-ins used by `PartImage.astro`/`NoPhoto` when a product has no photo.
- `test-overlay.mjs`: tests for `src/lib/data/overlay-merge.ts` against the real bundled catalogue. Run `node --experimental-strip-types scripts/test-overlay.mjs`.
- `test-swr.mjs`: unit tests of `src/lib/cache/swr.ts` (stale-while-revalidate decision, refresh guard). Run `node --experimental-strip-types scripts/test-swr.mjs`.
- `test-swr-e2e.mjs`: end-to-end cache checks against a LOCAL `wrangler dev --var RM_CACHE_TEST:1` of the built Worker (header block of the file has the exact steps). Never point it at the live site.
- `warm-cache.mjs`: optional post-deploy warm-up. `node scripts/warm-cache.mjs <site url> [--n 150] [--rps 2] [--dry-run]`: reads the sitemaps, requests the most important URLs slowly with User-Agent `raghavmotors-cache-warmer/1.0`, stops on any 403/429. Warms only the Cloudflare location nearest to where it runs (docs/caching.md).
- `local-backend.sh`: starts, stops, resets and smoke-tests a local Supabase-shaped backend, see local-backend/llm.md. Sources `supabase/tests/lib/pgcluster.sh`.

- `seo-audit.mjs`: `node scripts/seo-audit.mjs <base-url> [--limit N] [--concurrency N] [--json file]`. Fetches every product page in `/sitemap-parts.xml` (read-only) and reports duplicate titles, descriptions and H1s, long titles, short descriptions, and thin pages (no photo, fitment or specs, from the page's own JSON-LD). Keep the concurrency low on a shared server.
- `indexnow.mjs`: `node scripts/indexnow.mjs https://<domain> [/path ...] [--send]`. Dry run unless `--send`. Same key as `seo/indexnow.mjs` (one key file in `public/`). Checklist in `docs/seo-submit.md`.
- `stamp-catalogue-date.mjs`: writes the last commit date of `catalogue.gen.json` into `src/lib/seo/catalogue-date.ts` (sitemap lastmod). Run after the catalogue is rebuilt and committed.

## Gotchas and rules
- Generated outputs (`public/fonts`, `public/og-default.png`, `public/sample`, `public/cat-art`) are committed; regenerate with these scripts rather than editing by hand.

## Subfolders
- `seo/`: `indexnow.mjs`, see seo/llm.md.
- `local-backend/`: local Postgres + PostgREST + gateway, see local-backend/llm.md.
- `articles/`: image helpers for the car guides, see articles/llm.md.
- `category-art/`: generator of the category SVG drawings, see category-art/llm.md.
