# catalogue/qa/web-check/

Data only: a web spot-check (round 7, 2026-12-07) of 10 random products per source against the maker's own page or PDF page.

## Files
- `README.md`: result table per source and the main issue (Lumax PV lighting catalogue pages with a mirrored text layer parsed with the wrong make, 23 products linked to Mitsubishi).
- `findings.jsonl`: 22 findings. No code lives here.

## Gotchas and rules
- The Lumax wrong-make issue is a known open item to fix in `extractors/r5_lumax.py` or by hand.
