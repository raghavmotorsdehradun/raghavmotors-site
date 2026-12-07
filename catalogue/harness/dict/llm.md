# catalogue/harness/dict/

YAML dictionaries read by `harness/dicts.py`. Edit these to fix unmatched brands, categories or car names reported in `out/report.md`.

## Files
- `brands.yaml`: canonical brand names with aliases, optional `genuine` flag (car makers' genuine labels) and `parent` (product line owned by another brand, such as Amaron Hi-Life).
- `cars.yaml`: Indian-market makes and models with aliases (`"Name|alias|alias"`, a leading `!` marks a name too generic to match alone). Used by stage 1 only; stage 2 uses `unify/cars.yaml` instead.
- `taxonomy.yaml`: two-level categories and subcategories with keywords (longest keyword wins; product_type is tried before name_raw), the customer-facing noun and an optional name template (fields: brand, series, position, detail, noun, viscosity, pack_size, capacity; `[...]` dropped if a field is empty).
- `pn_rules.yaml`: part-number prefix to product type per brand (for example ZIP ZA=air filter, ZC=cabin, ZO=oil), used to correct a clearly wrong product_type.

## Gotchas and rules
- Marked DRAFT for owner review in the file headers; category and subcategory names flow into the site (via unify) so renaming them changes site URLs.
- No key may be both a make and a model (checked by `tests/test_harness.py`).
