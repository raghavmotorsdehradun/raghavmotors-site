# scripts/category-art/

Generator for the category and part drawings in `public/cat-art/*.svg` (about 100 files), used by `src/components/home/CategoryArt.astro` and `NoPhoto.astro`. Each is a 200x200 transparent SVG lit from top left with a soft floor shadow, made to sit on dark bands and tiles.

## Files
- `build.py`: `python3 scripts/category-art/build.py`. Writes one SVG per entry of `D`, and deletes `.svg` files in `public/cat-art` that are no longer in `D`. Prints count and total size.
- `drawings.py`: about 139 drawing functions registered with the `@drawing('name')` decorator into dict `D` (engine oil, coolant, filters, brakes, and so on). Each returns SVG body markup in a 200x200 box. Name equals the output file name.
- `lib.py`: shared palette, gradient library (`_cyl`, `_v`, `_h`, `_d`), shape helpers, `defs_for(body)` (includes only the gradients a drawing uses) and `svg(body)` which wraps the body with a lighting filter `#real` while keeping floor shadows outside it.

## Gotchas and rules
- Output files are committed; do not edit the SVGs by hand.
- To add a drawing: add a function with `@drawing('name')`, run `build.py`, then reference `/cat-art/name.svg`.
