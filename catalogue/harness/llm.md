# catalogue/harness/

Stage 1 of the catalogue pipeline: loads RawRecord JSONL, validates, normalises names, brands, categories and fitment, merges duplicates and writes `out/`. Run `python -m harness run [--out DIR] [FILES...]` from `catalogue/` (default input: every `raw/*.jsonl` and `research/*.jsonl`).

## Files
- `__main__.py`: CLI; calls `pipeline.run` and prints counts.
- `models.py`: pydantic `RawRecord` and `FitmentItem` (extra keys ignored, strings stripped).
- `pipeline.py`: `run(files, out_dir, dict_dir)` orchestrates load, validate, normalise, merge, name disambiguation and writing `out/products.jsonl`, `out/import.csv` (`CSV_COLUMNS`) and `out/report.md`. Also `load_records`, `price_problem` (rejects rows with price-like keys or amounts), `merge`, `csv_row`, `fmt_fit`, `default_files`.
- `normalize.py`: `normalize(raw, tools)` turns one RawRecord into an intermediate dict (brand, taxonomy, name built from the taxonomy template, specs, fitments, segment). `Tools` bundles Brands, Cars, Taxonomy and the Report. `FORBIDDEN` regex scrubs banned wording from descriptions. `identity_key` is the dedupe key.
- `dicts.py`: loads `dict/*.yaml`; classes `Brands`, `Cars`/`CarIndex`, `Taxonomy`/`Sub` answer "which canonical brand, make/model, category is this text".
- `fitment.py`: parses free text such as "Swift / Dzire petrol 2018 on" into make/model/years (`parse_fitment_text`, `extract_years`, `extract_trims`).
- `names.py`: `disambiguate(products)` makes duplicate customer names distinct by adding the first differing spec or fitment fact (never the part number).
- `report.py`: `Report` dataclass collecting rejects, unmatched brands/categories/fitment, conflicts; `render` makes `out/report.md`.
- `textutil.py`: helpers `smart_title`, `slugify`, `pn_key` (part-number key), `short_hash`, `has_price_text`, `norm_pack`, `norm_viscosity`, `cut`.
- `pipeline_paths.py`: `CATALOGUE` path constant.
- `dict/`: YAML dictionaries, see dict/llm.md.

## How it fits together
`run` to `load_records` (validate, reject) to `normalize` per record to group by `identity_key` and `merge` (higher confidence wins, conflicts reported) to `names.disambiguate` to write outputs. Output feeds `unify.build` (stage 2).

## Gotchas and rules
- The harness is the price guard: any row with a price key or currency amount is rejected and listed in the report.
- Unmatched brands, categories and fitment text are reported, not guessed. Fix by editing `dict/*.yaml`, then re-run.
- Segment filter: only car, suv, lcv, unknown pass into `import.csv`.
- Part numbers are never added to customer names.

## Subfolders
- `dict/`: see dict/llm.md.
