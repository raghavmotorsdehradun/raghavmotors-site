"""r5 hard brands: Auto Koi photo enrichment from the brand's own WordPress media library.

Reads research/auto-koi.jsonl (existing 1367 catalogue records) and the public WP REST media list
(https://www.autokoi.com/wp-json/wp/v2/media, 190 items, 2 pages) and emits image-only enrichment
records for catalogue codes that have a code-named photo but no image_urls yet. No prices.
Other r5 hard brands (Rane, TRW, Monroe, Lemforder, Talbros, Sona, LuK, Exedy, Fenner, Continental,
Optibelt) yielded no usable official data: see research/r5-hard-brands.md.
"""
import json, re, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from r5_common import base, write, ROOT

UA = "Mozilla/5.0 (compatible; catalogue-bot)"
CACHE = ROOT / "cache" / "r5hb"; CACHE.mkdir(parents=True, exist_ok=True)

def media():
    out = []
    for page in (1, 2):
        f = CACHE / f"ak_media_{page}.json"
        if not f.exists():
            u = f"https://www.autokoi.com/wp-json/wp/v2/media?per_page=100&page={page}&_fields=id,slug,source_url"
            subprocess.run(["curl", "-s", "-m", "30", "-A", UA, "-o", str(f), u], check=True); time.sleep(1)
        out += json.load(open(f))
    return out

def main():
    existing = [json.loads(l) for l in open(ROOT / "research" / "auto-koi.jsonl")]
    have = {r["part_number"]: r for r in existing}
    has_img = {r["part_number"] for r in existing if r["image_urls"]}
    recs = []
    for m in media():
        s = m["slug"]
        if not re.fullmatch(r"k[a-z]{3}\d+[a-z0-9-]*", s): continue
        code = s.upper()
        if code in has_img or code not in have: continue   # -2 / pair variants are not catalogue codes
        r = have[code]
        recs.append(base("web-autokoi-media-2026-12", "https://www.autokoi.com/wp-json/wp/v2/media", "web", "Auto Koi",
                         r["product_type"], r["name_raw"], code, vehicle_segment=r["vehicle_segment"],
                         image_urls=[m["source_url"]], confidence="medium",
                         notes="Photo-only enrichment of the catalogue-2025 record with the same code; photo from the brand's own media library, named by code."))
    write(ROOT / "research" / "r5-auto-koi.jsonl", recs)

if __name__ == "__main__":
    main()
