# catalogue/

Offline Python harness that turns brand PDFs, brand websites and shop price lists into the bundled site catalogue (`src/lib/data/catalogue.gen.json`) and its photos (`public/catalogue-img/`). Nothing here runs on the website or Cloudflare; it is run by hand on a laptop from inside `catalogue/`.

## Files
- `SPEC.md`: the shared contract. Defines the RawRecord JSON line every extractor emits, the hard rules (no prices ever, four-wheelers only, never invent facts, only brand or own images, polite fetching) and the original `import.csv` columns. Read it first.
- `requirements.txt`: Python deps (pydantic, pyyaml, pymupdf, pdfplumber, rembg, onnxruntime, pillow, requests, pytest, plus numpy/scipy/fonttools/brotli). `imagepipe/requirements-imagepipe.txt` adds `pillow-heif`.

## How it fits together (end-to-end pipeline)
Run from `catalogue/` (Python 3.13; use `python3 -I` for scripts).
1. Extract: `python3 extractors/<name>.py` reads a source (a PDF under `inputs/`, or a brand site, cached under `cache/`) and writes RawRecord JSONL. Price-list / brand-catalogue extractors named like the Amaron, SF Sonic, Liqui Moly, Motul and ZIP files write `raw/*.jsonl`. Round and web-group extractors (`r3_`, `r4_`, `r5_`, `r6_`, `r7_`, `r8_`, `web_*`) write `research/*.jsonl` (see `extractors/llm.md`).
2. Stage 1, normalise and merge: `python -m harness run` loads `raw/*.jsonl` and `research/*.jsonl`, rejects bad rows and any with price-like data, maps brands, taxonomy and fitment using `harness/dict/*.yaml`, merges duplicates by identity key and writes `out/products.jsonl`, `out/import.csv` (old import format) and `out/report.md`.
3. Stage 2, review and unify: `python -m unify.build` reads `out/products.jsonl`, drops non-car items, rebuilds car links from the master list `unify/cars.yaml`, categorises, merges pack sizes and left/right pairs into one product with options, applies hand corrections in `unify/review/*.jsonl`, `unify/manual_links_*.jsonl`, cleans titles/specs (`unify/clean.py`, `unify/present.py`) and writes `out/catalogue.json`, `out/key-map.json` (stage-1 key to site product), `out/review-v2.md`, `out/look-alikes.md`, and appends old-to-new slugs to `src/lib/data/part-slug-redirects.json`.
4. Photos: `python -m imagepipe assets` (fetch, cut out background, square, soft shadow, WebP 1200 and 400, once per distinct source image into `out/images/shared/`, record in `out/images/assets.json`); `python -m imagecheck` (independent pixel, OCR and brand-source review, writes `out/image-review.json`/`.md`); a visual review writes `out/image-visual-review.json` (done by a person or second model, no code here); `python -m imagepipe publish [--merge]` writes `out/images.json` and copies verified files (800 px full, 400 px thumb) to `public/catalogue-img/` served as `/catalogue-img/...`.
5. Export to the site: `python -m unify.export_site` reads `out/catalogue.json` and `out/images.json` and writes `src/lib/data/catalogue.gen.json` (compact arrays, layout documented in the docstring of `unify/export_site.py`; reader is `src/lib/data/catalogue.ts`). Rebuild order after any data change: `harness run`, `unify.build`, then `unify.export_site`.
6. Private prices (never in the repo): `prices/extract_prices.py` and `prices/extract_prices_r8.py` write CSV and `shop_stock_seed*.sql` into folders outside the repo for the admin-only `shop_stock` table.
7. QA and tests: `qa/` (duplicate audit, source checks, web spot-checks) and `tests/` (pytest).

## Subfolders
- `extractors/`: one script per source, see extractors/llm.md.
- `harness/`: stage 1 package, see harness/llm.md. `harness/dict/`: YAML dictionaries, see harness/dict/llm.md.
- `unify/`: stage 2 package, see unify/llm.md. `unify/review/`: hand-checked corrections, see unify/review/llm.md.
- `imagepipe/`: photo pipeline, see imagepipe/llm.md. `imagecheck/`: independent photo review, see imagecheck/llm.md.
- `prices/`: private price extraction, see prices/llm.md.
- `qa/`, `qa/source-check/`, `qa/source-check/scripts/`, `qa/web-check/`: audits, see qa/llm.md and children.
- `tests/`: pytest suite, see tests/llm.md.
- Data folders (no llm.md, described here):
  - `raw/`: RawRecord JSONL from the price-list extractors (Amaron battery and lubes, Liqui Moly variants, Motul, SF Sonic, ZIP catalogue, cabin and price list). Committed.
  - `research/`: RawRecord JSONL from brand sites and catalogues (`<brand>.jsonl`, `r3-*`..`r8-*`), plus per-brand `.md` research notes, `competitors.md` and `competitor-coverage.yaml` (competitor sites are used only to learn which brands exist, never for copy or photos). Committed.
  - `out/`: generated output (`products.jsonl`, `catalogue.json`, `key-map.json`, `images.json`, review reports). `out/images/` is gitignored.
  - `inputs/` and `cache/` are gitignored and absent in a fresh clone (source PDFs, downloaded images, rembg models). Scripts that need them will fail without them.
  - `imagepipe/raw/<brand>/`: hand-cropped local source images (bosch, gabriel, galio, kk-lighting, lumax, sofima).

## Gotchas and rules
- Never write prices anywhere in the repo: `harness` rejects any raw row with a price-like key or amount (`price_problem`). Prices live only in the private folders produced by `prices/`.
- Customer text must not say parts are sourced/ordered, never use the word "counter", English only. `harness/normalize.py` has a FORBIDDEN regex that scrubs descriptions.
- Four-wheelers only: 2W, 3W, trucks, tractors, 24 V parts are dropped in stage 2 (kept in raw).
- `src/lib/data/catalogue.gen.json`, `part-slug-redirects.json` and `public/catalogue-img/` are generated: do not edit by hand, re-run the commands above.
- Photos come only from the brand's own site or catalogue (rules in `imagecheck/rules.yaml`) or the shop's own photos.
- Some QA scripts hard-code absolute paths (`/home/user/raghavmotors-site/catalogue/`, `/tmp/qa/`, `/home/user/private-prices*`).
