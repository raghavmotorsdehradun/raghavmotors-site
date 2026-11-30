"""Shared helpers for r3_oils_* extractors: polite cached fetch (<=1 req/s/host), RawRecord builder."""
import hashlib, json, re, subprocess, time, html
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "cache" / "r3-oils"
RESEARCH = ROOT / "research"
UA = "Mozilla/5.0 (compatible; catalogue-bot)"
_last = {}

def fetch(url, cookie=None, binary=False, headers=None, data=None, delay=1.1):
    CACHE.mkdir(parents=True, exist_ok=True)
    key = url + (("|" + data) if data else "")
    p = CACHE / (hashlib.md5(key.encode()).hexdigest() + (".bin" if binary else ".txt"))
    if p.exists() and p.stat().st_size > 0:
        return p.read_bytes() if binary else p.read_text(errors="replace")
    host = url.split("/")[2]
    w = delay - (time.time() - _last.get(host, 0))
    if w > 0: time.sleep(w)
    cmd = ["curl", "-g", "-sL", "-m", "60", "-A", UA, "--cacert", "/root/.ccr/ca-bundle.crt", "-o", str(p)]
    if cookie: cmd += ["-b", cookie]
    for h in (headers or []): cmd += ["-H", h]
    if data: cmd += ["--data-raw", data]
    cmd.append(url)
    subprocess.run(cmd, check=False)
    _last[host] = time.time()
    if not p.exists(): return b"" if binary else ""
    return p.read_bytes() if binary else p.read_text(errors="replace")

def rec(source, ref, brand, ptype, name, specs=None, images=None, desc=None, pn=None,
        conf="medium", notes=None, fitment_raw=None, segment="car"):
    return {"source": source, "source_ref": ref, "source_type": "web", "brand": brand,
        "product_type": ptype, "name_raw": name, "part_number": pn, "alt_part_numbers": [],
        "specs": {k: v for k, v in (specs or {}).items() if v}, "fitment": [],
        "fitment_raw": fitment_raw or [], "fits_all_cars": False, "vehicle_segment": segment,
        "description_raw": (desc[:500] if desc else None), "image_urls": list(dict.fromkeys(images or [])),
        "image_files": [], "confidence": conf, "notes": notes}

def write(slug, records):
    out = RESEARCH / f"{slug}.jsonl"
    with out.open("w") as f:
        for r in records: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(slug, len(records), "->", out)

def jget(url, headers=None):
    import json as _j
    t = fetch(url, headers=headers or [])
    try: return _j.loads(t)
    except Exception: return None
