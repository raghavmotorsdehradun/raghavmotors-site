# src/admin/photos/uniform

The image-processing core of the studio look. Pure typed-array code (no DOM except `model.ts`), ported step by step from `catalogue/imagepipe` (Python), so it also runs in Node tests.

## Files
- `config.ts`: `STYLE` (the JSON from `src/lib/photo-style.json`, type `Style`), `CUTOUT` tunables (work max side 1600, white threshold 238, white border share 0.92, min and max foreground share 0.03 and 0.93), `MODEL_SIDE = 1024`.
- `filters.ts`: `Plane = Float32Array` and replacements for scipy/PIL calls: `gaussian`, `gaussian1d` (box-blur approximation), `dilate`, `erode`, `minFilter3`, `label` (connected components), `resizePlane` (`lanczos` or `bilinear`).
- `cutout.ts`: background removal. `cutOut(img, segment)` returns a `Cutout` (alpha plane, flags, `method`). Order: the photo's own alpha (`alpha`), else a clean white background matte (`whiteMatte`, method `white`), else the ML model via the supplied `Segmenter` (`model`, cleaned by `modelClean`). Helpers: `fgShare`, `largestParts`, `nearSolid`, `dropInsets`, `propagate`, `dropLines`. Types `CutMethod`, `Cutout`, `WorkImage`, `Segmenter`.
- `compose.ts`: `placeProduct(cutout, size)` (trim and frame by the style's `frame` shares), `defringe` (edge pixels take colour of nearest solid pixels, no halo), `shadowLayer` (soft 3D shadow; the contact line under the product is smoothed per segment with `smoothBySegment(v, sigma, jump)` so a step in the lowest edge, such as two parts or pads side by side, does not draw a vertical streak), `backdrop(size)` (vertical gradient, light spot, vignette), `compose(placed)` (final RGBA with small dither against banding), `containOnBackdrop(photo, size)` (keep the photo, no cut-out and no shadow).
- `model.ts`: loaded only by dynamic import from `../uniform.ts`. `loadModelBytes(onProgress)` (manifest fetch, part download with progress, sha256 check, Cache API, join), `getSession` (one onnxruntime-web `InferenceSession` per page), `releaseModel`, `segment(img, progress)` (rembg DisSession pre/post-processing: 1024 Lanczos, normalise, run, min-max, resize back), `setModelBase(url)` (tests point it elsewhere; default `/models/`).

## Gotchas and rules
- Every visual constant belongs in `photo-style.json`, not here, so Python and the browser agree.
- `Plane` data is row-major, one plane per channel; keep allocations bounded (phones have little memory; see `releaseCanvas`/`releaseModel`).
- Changing the model file requires a new manifest (`split-model.py` in the harness) and a new cache name.
