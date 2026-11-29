"""Shared helpers for web_groupb_* extractors (polite fetch + cache + RawRecord writer)."""
import hashlib, json, re, subprocess, time, html
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "cache" / "groupb"
RESEARCH = ROOT / "research"
UA = "Mozilla/5.0 (compatible; catalogue-bot)"
_last = {}

def fetch(url, cookie=None, binary=False, host_delay=1.1):
    """Cached GET. Returns text (or bytes). Max ~1 req/s per host."""
    CACHE.mkdir(parents=True, exist_ok=True)
    p = CACHE / (hashlib.md5(url.encode()).hexdigest() + (".bin" if binary else ".txt"))
    if p.exists() and p.stat().st_size > 0:
        return p.read_bytes() if binary else p.read_text(errors="replace")
    host = url.split("/")[2]
    wait = host_delay - (time.time() - _last.get(host, 0))
    if wait > 0:
        time.sleep(wait)
    cmd = ["curl", "-g", "-sL", "-m", "60", "-A", UA, "--cacert", "/root/.ccr/ca-bundle.crt", "-o", str(p), url]
    if cookie:
        cmd[1:1] = ["-b", cookie]
    subprocess.run(cmd, check=False)
    _last[host] = time.time()
    if not p.exists():
        return b"" if binary else ""
    return p.read_bytes() if binary else p.read_text(errors="replace")

def text_lines(htm):
    t = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", htm, flags=re.S)
    t = html.unescape(re.sub(r"<[^>]+>", "\n", t))
    return [l.strip() for l in t.split("\n") if l.strip()]

def rec(source, source_ref, brand, product_type, name_raw, part_number=None, specs=None,
        image_urls=None, fitment=None, fitment_raw=None, alt=None, segment="car",
        confidence="medium", notes=None, description_raw=None, source_type="web", fits_all=False):
    return {
        "source": source, "source_ref": source_ref, "source_type": source_type, "brand": brand,
        "product_type": product_type, "name_raw": name_raw, "part_number": part_number,
        "alt_part_numbers": alt or [], "specs": {k: v for k, v in (specs or {}).items() if v is not None},
        "fitment": fitment or [], "fitment_raw": fitment_raw or [], "fits_all_cars": fits_all,
        "vehicle_segment": segment, "description_raw": description_raw,
        "image_urls": list(dict.fromkeys(image_urls or [])), "image_files": [], "confidence": confidence, "notes": notes,
    }

def write(brand_slug, records):
    RESEARCH.mkdir(exist_ok=True)
    out = RESEARCH / f"{brand_slug}.jsonl"
    with out.open("w") as f:
        for r in records:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(brand_slug, len(records), "records ->", out)
