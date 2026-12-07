# catalogue/imagecheck/

Independent review of photos built by `imagepipe`. It deliberately shares no code with imagepipe. Run `python -m imagecheck [--jobs 4] [--limit N] [--no-ocr]` from `catalogue/`.

## Files
- `__main__.py`: three kinds of evidence. 1) pixels: size, plain backdrop, margins, centring, sharpness (`pixel_checks`); 2) text: OCR of the finished photo (rapidocr) rejects a foreign brand name or price/offer text (`read_text`, `find_brands`, `grade_mismatch`); 3) links: a photo may serve several products only inside ONE brand and its source must be that brand's own site (`source_allowed`). Reads `out/images/assets.json`, `out/products.jsonl`, `out/key-map.json`; writes `out/image-review.json` and `out/image-review.md`. Verdicts: pass, review (held back), reject.
- `rules.yaml`: hand-edited thresholds (canvas size, border share, margins, long-side share, off-centre, sharpness) and `brand_sources` (brand to allowed URL prefixes or local `imagepipe/raw/...` folders). The builder never reads it.
- `__init__.py`: docstring only.

## How it fits together
`imagepipe assets` builds, `imagecheck` reviews, a visual review (`out/image-visual-review.json`, made outside code) adds rejects, then `imagepipe publish` writes `out/images.json` from the verdicts.

## Gotchas and rules
- New brands need an entry in `brand_sources` or all their photos fail the link check.
- The backdrop expectation is recomputed from `src/lib/photo-style.json`; if that file changes, thresholds may need retuning.
- Tests: `tests/test_imagecheck.py`.
