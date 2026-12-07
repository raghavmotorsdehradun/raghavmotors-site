# catalogue/imagepipe/

Photo pipeline for catalogue products: fetch a source image, cut out the background, frame it on a square studio canvas with a soft 3D shadow, save WebP at 1200 and 400 px. Run as `python -m imagepipe <cmd>` from `catalogue/`. The look is defined in `src/lib/photo-style.json`, shared with the admin upload (`src/admin/photos/uniform.ts`), so shop uploads match catalogue photos. If you change steps in `compose.py`, change `uniform.ts` the same way.

## Files
- `__main__.py`, `run.py`: CLI. Commands: `run [--only KEY] [--force] [--products PATH]` (per-product pipeline into a manifest, `process_image`), `approve KEY`, `sheet` (HTML/PNG contact sheet for human review), `assets [--limit N] [--brand B] [--jobs 4] [--force] [--missing]` (shared-asset mode), `publish [--merge]`.
- `assets.py`: the production path. `run_assets` processes every distinct source photo once and shares it between all products of a brand that point at it; reads `out/products.jsonl`, `out/key-map.json`, `sources*.jsonl` and `family*.yaml`; writes `out/images/shared/<asset_id>-1200.webp` and `-400.webp` and `out/images/assets.json`. `publish` combines assets.json with `out/image-review.json` and `out/image-visual-review.json`, writes `out/images.json`, and exports verified files (800 px full, 400 px thumb) to `public/catalogue-img/` (URL prefix `/catalogue-img`). Verified means script review passed, visual review did not reject, and the product covers at least `MIN_PRODUCT_PX` source pixels.
- `cutout.py`: background removal. Uses the photo's own alpha or a clean white background when possible, otherwise rembg `isnet-general-use`, with `birefnet-general-lite` as a stronger second model; returns an alpha matte and review flags (`cut_out`, `Cutout`).
- `compose.py`: `compose(master, box, cfg)`: trim, defringe, frame in a fixed box, light backdrop gradient, three-layer shadow (contact, floor, drop). `background()` is also reused by `imagecheck`.
- `fetch.py`: `Fetcher` polite cached HTTP download (robots, delay, size limits) and `open_image` (JPEG, PNG, WebP, HEIC).
- `config.py`: `Config` dataclass of all tunables (sizes 1200/400, webp quality 82, fetch limits, user agent); optional override file `catalogue/imagepipe.yaml`.
- `sheet.py`: `write_contact_sheet` for the review sheet.
- `sources.jsonl`, `sources-r5-bosch.jsonl`, `sources-r5-koi.jsonl`, `sources-r5-crops.jsonl`, `sources-r8-sofima.jsonl`: hand-curated photo per product, one line `{"keys": [product ids], "url": https or repo-relative path, "page", "shows", "size", "kind": "exact"}`.
- `family.yaml`, `family-r5-bosch.yaml`, `family-r5-koi.yaml`: one official brand photo per brand plus subcategory, used for products with no exact photo. Never use a photo whose label shows a size, grade or part number.
- `R5-IMAGES-BRIEF.md`, `R5-bosch.md`, `R5-crops.md`, `R5-koi.md`: round 5 sourcing briefs and notes (docs, not code).
- `requirements-imagepipe.txt`: extra dependency (`pillow-heif`).
- `raw/<brand>/`: locally cropped source PNGs (bosch, gabriel, galio, kk-lighting, lumax, sofima), referenced by the sources files. Data only.

## How it fits together
`assets` (build) then `python -m imagecheck` (review) then visual review then `publish`. `unify.export_site` reads `out/images.json` to attach `[full, thumb, familyFlag]` to each product in `catalogue.gen.json`.

## Gotchas and rules
- Source images only from the brand's own site, brand catalogue crops, or the shop's own photos.
- Do not run rembg models without a cache: first run downloads models into `cache/models/`. BiRefNet is slow (about 10 s per photo on CPU).
- The `run` command is the older per-product flow; production uses `assets` and `publish`.
- Tests: `tests/test_imagepipe_geometry.py`.
