# catalogue/unify/review/

Hand-checked corrections applied by `unify/review.py` during `python -m unify.build`. Data only, no code.

## Files
- `<family>.jsonl` (brakes, filters, belts, suspension, batteries-plugs-wipers, lighting-other, r5-bosch-hydraulics, qa-lookalikes, qa-r7, image-holds, lead-decisions): one JSON object per line, field set and meaning documented in the docstring of `unify/review.py` (`key`, `specs`, `title`, `tag`, `fits`, `merge_into`, `side`, `category`, `drop`, `source`, `note`). A key may appear in only one file; lines starting `//` are ignored.
- `<family>.md`, `cleanup-a.md`, `cleanup-b.md`, `SUMMARY.md`: human-readable reports of each review.

## Gotchas and rules
- Only facts checked against the maker's own catalogue or site go in. `source` is required for specs, fits and merges.
- `image-holds.jsonl` is read by `unify/export_site.py` (`load_image_holds`) to hide specific photos.
