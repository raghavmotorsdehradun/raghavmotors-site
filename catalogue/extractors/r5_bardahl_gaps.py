"""Bardahl India (ELVI Bardahl India official site) car-care / maintenance articles missing from r4-bardahl.jsonl.
Pages: https://www.elvibardahl.com/subcategory/after-market-retail/{auto-care,mechanical-maintenance,accessories}
(r4 covered motor-oils, additives, radiator-coolants). One record per India product number + pack size (r4 convention).
Chain Lube / Chain Cleaner (motorbike chains) are left out. Writes research/r5-bardahl-gaps.jsonl."""
import json, re, subprocess, time, html
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "cache" / "r5-oils" / "bardahl"; CACHE.mkdir(parents=True, exist_ok=True)
BASE = "https://www.elvibardahl.com/subcategory/after-market-retail/"
PAGES = {"auto-care": "car care", "mechanical-maintenance": "maintenance spray", "accessories": "car care accessory"}
SKIP = {"Chain Lube", "Chain Cleaner"}
TYPE = {"Proshine": "polish compound", "Carnauba": "wax", "DRY WASH": "car wash", "RustGuard": "underbody protection",
        "GLASS": "glass care", "MULTI POLISH": "car polish", "Moto Shine": "car polish", "E60": "lubricant spray",
        "ECKlene": "contact cleaner", "Battery": "battery care", "Rust Out": "lubricant spray", "Lube It": "lubricant spray",
        "Brake": "brake cleaner", "Throttle": "throttle body cleaner", "EGR": "intake cleaner", "ELVI Wipex": "car care accessory"}
UA = "Mozilla/5.0 (compatible; catalogue-bot)"
_last = [0.0]
def get(slug):
    p = CACHE / f"{slug}.html"
    if p.exists() and p.stat().st_size > 1000: return p.read_text(errors="ignore")
    w = 1.1 - (time.time() - _last[0])
    if w > 0: time.sleep(w)
    subprocess.run(["curl", "-sL", "-m", "30", "-A", UA, "--cacert", "/root/.ccr/ca-bundle.crt", "-o", str(p), BASE + slug], check=False)
    _last[0] = time.time(); return p.read_text(errors="ignore")
def clean(t): return re.sub(r"\s+", " ", html.unescape(t)).strip()
def cards(h):
    h = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S); out = {}
    for m in re.finditer(r'<img src="([^"]*?/images/product/[^"]+)" alt="([^"]*)"[^>]*>(.*?)(?=<img src="[^"]*?/images/product/|Latest news|$)', h, flags=re.S):
        img, alt, body = m.groups()
        lines = [clean(x) for x in re.sub(r"<[^>]+>", "\n", body).split("\n")]
        lines = [x for x in lines if x and x not in ("View Details", "X", "Read More", "Close", "Features", "FEATURES", "Elvi Bardahl", "-")]
        if alt in out: out[alt][1].extend(lines)
        else: out[alt] = [img, lines]
    return out
def norm_pack(x):
    m = re.match(r"([\d.]+)\s*(ltr|l|ml|gms|g|x)\b\s*(.*)", x.strip(), re.I); n, u, rest = m.groups(); u = u.lower()
    if u == "x": return x.strip().replace(" X ", " x ")
    if u in ("ltr", "l"): return f"{n} L"
    if u == "ml": return f"{float(n)/1000:g} L" if float(n) >= 1000 else f"{n} ml"
    return f"{n} g"
def main():
    recs = []
    for slug, ptype in PAGES.items():
        for alt, (img, lines) in cards(get(slug)).items():
            if alt in SKIP: continue
            body = [l for l in lines if l != alt]
            tag = body[0] if body else None
            pt = next((v for k, v in TYPE.items() if alt.lower().startswith(k.lower())), ptype)
            for l in body:
                m = re.match(r"^([A-Z]*\d+[A-Z]?)\s*/\s*(.+)$", l)
                if not m: continue
                code, pack = m.group(1), norm_pack(m.group(2))
                seg = "unknown" if alt.startswith("Moto Shine") else "car"
                recs.append({"source": "web-elvibardahl-r5", "source_ref": BASE + slug, "source_type": "web", "brand": "Bardahl",
                    "product_type": pt, "name_raw": f"Bardahl {alt.title() if alt.isupper() else alt}", "part_number": code,
                    "alt_part_numbers": [], "specs": {"pack_size": pack}, "fitment": [], "fitment_raw": [],
                    "fits_all_cars": seg == "car", "vehicle_segment": seg, "description_raw": (tag[:500] if tag else None),
                    "image_urls": [img], "image_files": [], "confidence": "medium",
                    "notes": f"ELVI Bardahl India site, section {slug}. India product number and pack as printed."
                             + (" Site text says 'your vehicle' without naming cars or bikes." if seg == "unknown" else "")})
    with (ROOT / "research" / "r5-bardahl-gaps.jsonl").open("w") as f:
        for r in recs: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(recs), "records")
if __name__ == "__main__": main()
