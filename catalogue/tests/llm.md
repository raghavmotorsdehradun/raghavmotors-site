# catalogue/tests/

pytest suite for the harness. Run `python -m pytest tests` from `catalogue/`.

## Files
- `test_harness.py`: brand aliases, make/model uniqueness, taxonomy shape, fitment parsing of models, years and notes.
- `test_harness_round2.py`: ZIP-style abbreviations, brochure-only records, non-car exclusion, product type correction by part-number prefix, unique names without part numbers.
- `test_batt_lubes.py`: counts and schema of the battery and lubes raw files, no price keys or words, batteries never "fits all cars".
- `test_zip.py`: ZIP raw schema, no prices, image files exist, helper functions.
- `test_imagepipe_geometry.py`: square sizes, padding, portrait fill, naming, tiny source rejected, upscale cap.
- `test_imagecheck.py`: brand-name reading, brand-source rule, price/offer text ban, grade match.
- `fixtures/sample.jsonl`, `products_imagepipe_test.jsonl`: fixture data.

## Gotchas and rules
- Some tests read committed `raw/*.jsonl` and expect specific counts; update counts when extractors are rerun.
- No tests for `unify/`.
