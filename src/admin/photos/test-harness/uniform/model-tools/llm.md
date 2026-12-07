# src/admin/photos/test-harness/uniform/model-tools

Python scripts used once to build and check the cut-out model that ships in `public/models/`. Developer tools, not part of any build.

## Files
- `quant.py`: dynamic uint8 quantisation of the IS-Net "isnet-general-use" ONNX model; the six side-output convs stay float32 (this lifted the worst photo's mask IoU from 0.89 to 0.95). Output `isnet-u8x.onnx`.
- `split-model.py`: `python3 split-model.py <model.onnx> public/models` splits the model into 16 MiB parts (Cloudflare static assets cap files at 25 MiB) and writes `isnet-u8.json`, the manifest with part sizes and sha256 that `admin/photos/uniform/model.ts` checks.
- `iou.py`, `iou2.py`: compare the quantised model's masks with the reference float model by IoU over sample photos.

## Gotchas and rules
- Paths are hard-coded to a past session (`catalogue/cache/imagepipe/models/...`, `/tmp/claude-0/parity/src`). Needs Python packages `onnx`, `onnxruntime`, `numpy`, `Pillow`.
- `iou2.py` runs the top of `iou.py` through `exec(open('iou.py')...)`, so run it from this folder.
- After producing a new model, update the manifest and bump the cache name in `model.ts` (`rm-isnet-v1`).
