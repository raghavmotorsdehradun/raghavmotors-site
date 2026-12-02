"""Split a quantised ONNX model into parts under 25 MiB (Cloudflare static asset cap) + a manifest with sha256.
Usage: python3 split-model.py isnet-u8.onnx public/models   -> public/models/isnet-u8.part0.. and isnet-u8.json"""
import hashlib, json, sys, pathlib
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
PART = 16 * 1024 * 1024
data = src.read_bytes()
parts = []
for i in range(0, len(data), PART):
    chunk = data[i:i + PART]
    name = f"isnet-u8.part{i // PART}"
    (out / name).write_bytes(chunk)
    parts.append({"file": name, "size": len(chunk), "sha256": hashlib.sha256(chunk).hexdigest()})
man = {"name": "isnet-general-use uint8 (dynamic quantisation of the Conv weights), Apache-2.0", "total": len(data),
       "sha256": hashlib.sha256(data).hexdigest(), "parts": parts}
(out / "isnet-u8.json").write_text(json.dumps(man, indent=1))
print(man["total"], len(parts), "parts")
