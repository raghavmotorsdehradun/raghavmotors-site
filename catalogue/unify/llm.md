# catalogue/unify/

Stage 2 of the pipeline: turns stage-1 `out/products.jsonl` into the customer-facing catalogue and exports it to the site. Commands: `python -m unify.build` then `python -m unify.export_site` (from `catalogue/`).

## Files
- `build.py` (about 950 lines): `run()`. Drops non-four-wheeler items (`NON_CAR`, `drop_reason`), rebuilds car links against the master car list (`refit`), categorises (`categorise`), builds readable names (`base_name`, `compose`), merges pack sizes and left/right pairs into one product with options (variants, each keeps its stage-1 `key`), applies review corrections and manual links (`load_manual`), writes `out/catalogue.json`, `out/key-map.json`, `out/review-v2.md`, `out/look-alikes.md` and updates `src/lib/data/part-slug-redirects.json`.
- `cars.py` + `cars.yaml`: master list of makes and models sold in India with years and segment (`car`, `lcv`, `goods`) and a `home: true` flag for the shop-by-car row. `Cars` resolves free text or catalogue shorthand to `Fit(make, model, years)`; `WEAK` lists model names that match only with the make known. A make without a model is never a link.
- `clean.py`: deterministic customer-facing cleanup called from build (`clean_title`, `clean_specs`, `general_flags`, `two_wheeler`, `plausible_warranty`). Titles never contain part numbers or car lists; one-off fixes live in `TITLE_FIX`.
- `present.py`: `site_specs` (flat spec object shown on product pages, labels in `src/lib/specs.ts`), `title`, `description` (one or two plain factual sentences).
- `review.py`: `load()` reads `review/*.jsonl` corrections; `apply_specs`; `tell_apart()` adds the first differing spec to look-alike titles; `update_redirects` keeps old slugs working.
- `export_site.py`: `run()` writes `src/lib/data/catalogue.gen.json` (compact arrays; row layout in its docstring, reader `src/lib/data/catalogue.ts`). Only photos marked verified in `out/images.json` are used, minus `HOLD_BRANDS`/`HOLD_ASSETS` and `out/image-holds`.
- `manual_links_autokoi.jsonl`, `manual_links_other.jsonl` (+ `_missing.md` notes): car links read by hand for items the decoder missed; keyed by stage-1 `key`.
- `__init__.py`: empty.

## Gotchas and rules
- Every variant keeps its stage-1 key because photos link on it.
- The RM shop code is never shown on the site; the part number only on the product page.
- `catalogue.gen.json` is generated; never hand-edit.
- Tests: none dedicated; `tests/` covers harness and images.

## Subfolders
- `review/`: see review/llm.md.
