# src/admin/photos/test-harness/uniform

Developer-only parity and edge-case tests for the uniform photo pipeline. Not part of the site build or the Worker bundle, and not run by CI scripts in `package.json`. (The parent folder `test-harness/` only holds this one folder.)

## Files
- `vite.config.mjs`: stand-alone Vite config (dev server on 127.0.0.1:4416, `publicDir` = repo `public/` so `/models/` is served as on the site). Run from repo root: `npx vite -c src/admin/photos/test-harness/uniform/vite.config.mjs`.
- `index.html` and `main.ts`: test page. `main.ts` exposes `window.__u`, an API over `processProductPhoto`, `readWork`, `segmenter`, `decodeFile`, `cutOut`, `setModelBase` for Playwright.
- `run-uniform.cjs`: Playwright (headless Chromium) run of `processProductPhoto` over a folder of parity photos; env `SRC`, `OUT`, `BASE`, `ONLY`. Writes alpha, full and thumb images and `results.json`.
- `run-edge-cases.cjs`: PASS/FAIL checks for `removeBackground=false`, cut-out fallback, undecodable file, model unavailable, Cache API reuse of the model.
- `analyse.py`: compares browser output with the Python pipeline (alpha IoU, method, pixel difference, contact sheet). Env `PARITY`, `OUT`.
- `model-tools/`: Python scripts that made the shipped model. `quant.py` (dynamic uint8 quantisation of the Conv weights, six side-output convs kept float32), `split-model.py` (split under 25 MiB and write `isnet-u8.json` with sha256 into `public/models`), `iou.py` and `iou2.py` (mask IoU of quantised vs the reference model).

## Gotchas and rules
- Default paths point at `/tmp/claude-0/parity/...` from a past session; set `SRC`, `OUT`, `PARITY` yourself. Do not run `playwright install` in this repo's agent setup (use the pre-installed Chromium).
- `model-tools/*.py` reference `catalogue/cache/imagepipe/models/...` and `/tmp/claude-0/parity/src`; they need the catalogue tooling and onnx/onnxruntime Python packages.
- Python files here are tools, not part of any Python package; there is no `llm.md` for `model-tools/` because it is covered above.
