# src/admin/photos

The browser-side photo pipeline for the admin. It takes a phone photo and returns the shop's studio look: background removed, trimmed, defringed, framed on a square light backdrop with a soft 3D shadow, encoded as two square files (1200 and 400 px). This is the "upload an image and the background is removed and a shadow is added" feature; it runs locally in the browser, no server and no paid API.

## Files
- `pipeline.ts`: public entry used by screens. Re-exports `processProductPhoto` and types `ProcessResult` (= `UniformResult`) and `ProcessStage` (= `UniformStage`). Used by `screens/product/Photos.tsx` and `screens/PhotoQueue.tsx`.
- `uniform.ts`: orchestrator. `processProductPhoto(file, { removeBackground?, onProgress? })` runs stages `decode -> model -> cutout -> compose -> encode`. Returns `{ full, thumb, width, height, ext, cleaned, method, note, timings }`. If removal is off, or the cut-out looks wrong (too small, covers nearly everything, flat blank, throws), the photo is kept as is, fitted on the same backdrop (`containOnBackdrop`) and `note` says why. Also `readWork` (downscale to work size) and `segmenter` (lazy-loads the model module).
- `process.ts`: low-level pure pipeline (no Preact): `decodeFile` (createImageBitmap, then `<img>`, then lazy `heic2any` for HEIC), `makeWorking`, `stepSizes` (halving steps for iOS canvas limits), `cropRect`/`clampCrop`, `encodePhoto` (WebP via canvas, else WASM WebP from `@jsquash/webp`, else JPEG; a byte ladder keeps files under the 400 KB storage bucket limit, soft target 200 KB), `PhotoError` (`unreadable | heic | too-detailed | canvas`), constants `FULL_SIZE=1200`, `THUMB_SIZE=400`, `MAX_CANVAS_PIXELS`. Dependencies can be injected (`PipelineDeps`) so each fallback is testable. Spec: `database/storage.md` steps 2 to 5.
- `storage.ts`: ALL photo storage I/O: `BUCKET = 'product-images'`, `put(path, blob, contentType)`, `remove(paths)` (best effort), `sitePath`, `bucketPath`. Swapping storage (for example to R2) should only touch this file.

## How it fits together
Editor or queue -> `processProductPhoto` -> `{ full, thumb }` blobs held as "pending" in the draft -> on Save, `store.photos.upload(productId, full, thumb, ext)` (in `store/make.ts`/`supabase.ts`) -> `storage.put` at `shop/<productId>/<uuid>-1200|400.<ext>` -> site path `/img/product-images/...` served by `pages/img/[...path].ts`. The user can choose "Keep original background" per photo, which reruns with `removeBackground: false`. The look numbers all come from `src/lib/photo-style.json`, shared with the Python catalogue pipeline so shop photos match catalogue photos.

## Gotchas and rules
- The cut-out model (IS-Net "isnet-general-use", uint8 quantised, about 46 MB) is self-hosted in `public/models/` as `isnet-u8.json` (manifest with sha256) and `isnet-u8.part0..2` (under the 25 MiB Cloudflare asset cap), plus onnxruntime-web wasm in `public/models/ort/`. It downloads once on first use, is checked by sha256, cached in the Cache API (`rm-isnet-v1`) and loaded only through dynamic `import()`. CSP needs `wasm-unsafe-eval`.
- The TypeScript is a port of `catalogue/imagepipe` (Python). When changing a step, keep both in agreement and re-run the parity harness.
- Heavy libs (`heic2any`, `@jsquash/webp`, `onnxruntime-web`) must stay lazy so the admin's first load stays small.
- Photos must be square 1:1 (project rule).

## Subfolders
- `uniform/`: the cut-out, filters, compose and model code, see [uniform/llm.md](uniform/llm.md)
- `test-harness/`: Playwright and Vite parity tests, not part of the build, see [test-harness/uniform/llm.md](test-harness/uniform/llm.md)
