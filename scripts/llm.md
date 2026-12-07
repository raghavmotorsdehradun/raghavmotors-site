# scripts/

Developer and build helper scripts. Only `check-assets.mjs` and `subset-fonts.py` are wired into `package.json` (`npm run build` and `npm run fonts`); the rest are run by hand.

## Files
- `check-assets.mjs`: free-plan guard run after `astro build` (`npm run build`). Limits are those of Cloudflare Workers Free (read 7 Dec 2026). Fails the build if `dist/` has more than 20,000 files, any file over 25 MiB, or `dist/_worker.js` is over 64 MiB uncompressed (there is no gzip cap any more); warns at 90%. It also times the load of the bundled catalogue chunk (stand-in for Worker startup, limit 1 s on Cloudflare) and warns above 450 ms, and warns about top-level `public/` folders that have no Cache-Control rule in `public/_headers`. See `docs/caching.md`. Product photos in `public/catalogue-img` are what grow; the plan is to move them to R2 when the count nears the limit.
- `subset-fonts.py`: `npm run fonts`. Downloads Saira variable font (SIL OFL, fontsource 5.3.0), limits to weight 400-700 and width 75-100, subsets to Latin and writes `public/fonts/` plus a tiny rupee-only face (U+20B9) for the one allowed price on `/jump-start`. Needs fonttools and brotli and network.
- `og-image.cjs`: renders `public/og-default.png` (1200x630) with Playwright from the dark tokens, self-hosted fonts and `src/assets/logo/lockup-stacked-dark.svg`. Run `NODE_PATH=$(npm root -g) node scripts/og-image.cjs`.
- `shoot.cjs`: screenshot and audit helper. For each page in `PAGES` (default only `/`) at 360x800 and 1440x900 it saves full-page PNGs and reports horizontal overflow, the lowest text-contrast pairs and console errors; home also gets scroll shots, a reduced-motion pass, search overlay and phone menu. Env: `PW` (playwright path), `BASE`, `OUT`, `PAGES` (default just `/`). Uses pre-installed Chromium; never run `playwright install`.
- `sample-art.py`: generates the SAMPLE product drawings in `public/sample/` (SVG on a grey stage), stand-ins used by `PartImage.astro`/`NoPhoto` when a product has no photo.
- `test-overlay.mjs`: tests for `src/lib/data/overlay-merge.ts` against the real bundled catalogue. Run `node --experimental-strip-types scripts/test-overlay.mjs`.
- `local-backend.sh`: starts, stops, resets and smoke-tests a local Supabase-shaped backend, see local-backend/llm.md. Sources `supabase/tests/lib/pgcluster.sh`.

## Gotchas and rules
- Generated outputs (`public/fonts`, `public/og-default.png`, `public/sample`, `public/cat-art`) are committed; regenerate with these scripts rather than editing by hand.

## Subfolders
- `seo/`: `indexnow.mjs`, see seo/llm.md.
- `local-backend/`: local Postgres + PostgREST + gateway, see local-backend/llm.md.
- `articles/`: image helpers for the car guides, see articles/llm.md.
- `category-art/`: generator of the category SVG drawings, see category-art/llm.md.
