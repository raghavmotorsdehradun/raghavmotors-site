"""Waxpol (car care, fluids, greases) from the official site www.waxpol.com (listing + detail pages).
Leaflet inputs/r5/waxpol-product-leaflet-2025-QR.pdf (image-only) was read by eye to confirm pack sizes/range.
Writes research/r5-waxpol.jsonl. No prices. Cache: cache/r5-oils/waxpol/."""
import hashlib, json, re, subprocess, sys, time, html
from pathlib import Path
from urllib.parse import quote
ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "cache" / "r5-oils" / "waxpol"; CACHE.mkdir(parents=True, exist_ok=True)
BASE = "https://www.waxpol.com/"
UA = "Mozilla/5.0 (compatible; catalogue-bot)"
_last = [0.0]

def get(page):
    p = CACHE / (re.sub(r"[^A-Za-z0-9._-]", "_", page))
    if p.exists() and p.stat().st_size > 500:
        return p.read_text(errors="replace")
    w = 1.1 - (time.time() - _last[0])
    if w > 0: time.sleep(w)
    subprocess.run(["curl", "-sL", "-m", "30", "-A", UA, "--cacert", "/root/.ccr/ca-bundle.crt", "-o", str(p), BASE + quote(page)], check=False)
    _last[0] = time.time()
    return p.read_text(errors="replace") if p.exists() else ""

def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()

# (listing page) -> sections to keep; skip lists by name keyword (non-car items)
LISTINGS = ["polishes-n-cleaners.html", "lubricants.html", "sponges.html", "headlight-restoration.html", "home-hardware.html"]
SKIP_SECTIONS = {"Tractor & Off Highway", "Light Commercial & 3 Wheeers", "Disinfectant", "Home Care", "Hardware"}
SKIP_NAMES = ["Scooter Polish", "Super 2T", "Backhoe", "Tractor", "CD Diesel Pump", "Diesel Pump Set", "Hydrol", "Gun Oil",
              "Ultra Heavy Duty Diesel", "Auto & E-Rickshaw", "Sanitizer", "Disinfectant", "Floor", "Shoe", "Furniture",
              "Metal Polish", "Silver", "Conservation", "Heavy Duty Differential"]
# listing hrefs on the site that point at the wrong page: use the correct detail page
# listing entries whose link points at another product's page (duplicate/wrong target on the old site): dropped
DROP_EXACT = {"All purpose & dashboard polish", "Tyre Polish Quick Shine"}
EXTRA = [("Kit", "car-household-kit-16-pcs.html", "Car & Household Kit 16 pcs")]
HREF_FIX = {"Engine D Greaser": "engine-d-greaser.html"}
NON_CAR_SEG = {"XDH Plus SAE 15W-40 Engine Oil CH4": "unknown", "XDH 20W-40 Engine Oil CF": "unknown",
               "CNG 20W 50 Engine Oil": "unknown", "Auto Max SAE 15W-40 CH4": "unknown"}

def ptype(sec, name):
    n = name.lower()
    if "brake" in n: return "brake fluid"
    if "coolant" in n and "wind" not in n: return "coolant"
    if "power steering" in n: return "power steering fluid"
    if "atq" in n or "dex" in n: return "atf"
    if "gear oil" in n: return "gear oil"
    if "grease" in n and "d greaser" not in n and "d-greaser" not in n: return "grease"
    if "engine oil" in n and "saver" not in n: return "engine oil"
    if sec == "Engine Speciality": return "additive"
    if "sponge" in n: return "car care accessory"
    if "kit" in n: return "car care kit"
    if "wash" in n and "wind" not in n or "shampoo" in n: return "car wash"
    if "glass" in n or "wind shield" in n or "rain repellent" in n: return "glass care"
    if "rubbing" in n or "scratch" in n or "swirl" in n or "x-cut" in n or "x -cut" in n: return "rubbing compound"
    if "tyre" in n: return "tyre care"
    if "wax" in n: return "wax"
    if "cleaner" in n or "greaser" in n or "protectol" in n: return "car cleaner"
    return "car polish"

def parse_listing(page):
    t = get(page); items = []; sec = None
    for m in re.finditer(r'<div class="contact-head">([^<]*)</div>|<div class="txt1"><a href="([^"]+)">([^<]*)</a>', t):
        if m.group(1) is not None: sec = clean(m.group(1))
        else: items.append((sec, m.group(2), clean(m.group(3))))
    return items

def parse_detail(page):
    t = get(page)
    i = t.find('class="product"')
    if i < 0: return None
    seg = t[i:t.find("About Us end", i)]
    head = clean(re.search(r'<div class="contact-head">(.*?)</div>', t, re.S).group(1)) if 'contact-head' in t else None
    img = re.search(r'<img src="([^"]+)"', seg)
    blocks = {}; cur = None
    for m in re.finditer(r'<div class="product-btxt"\s*>(.*?)</div>|<p>(.*?)</p>|<li>(.*?)</li>', seg, re.S):
        if m.group(1) is not None:
            if clean(m.group(1)): cur = clean(m.group(1)).rstrip(":")
        else:
            tx = clean(m.group(2) or m.group(3))
            if tx and cur: blocks.setdefault(cur, []).append(tx)
    return head, (BASE + quote(img.group(1))) if img else None, blocks

def main():
    out = []; seen = set(); log = []
    for lp in LISTINGS:
        for sec, href, name in parse_listing(lp) + (EXTRA if lp == "sponges.html" else []):
            if sec in SKIP_SECTIONS or href == "#" or any(k.lower() in name.lower() for k in SKIP_NAMES): continue
            if lp == "headlight-restoration.html": continue  # duplicates of other pages
            if lp == "home-hardware.html":
                if "WRX" not in name: continue
            href = HREF_FIX.get(name, href)
            if name in DROP_EXACT: continue
            if (href, name) in seen: continue
            seen.add((href, name))
            d = parse_detail(href)
            if not d: log.append(f"no detail: {name} {href}"); continue
            head, img, blocks = d
            norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
            matches = norm(head or "") in norm(name) or norm(name) in norm(head or "") or norm(head or "")[:10] == norm(name)[:10]
            if not matches: log.append(f"title mismatch: listing '{name}' vs page '{head}' ({href})")
            specs = {}
            pack = " ".join(blocks.pop("Packing", []) or blocks.pop("Packaging", []))
            if pack: specs["pack_sizes"] = pack
            desc = " ".join(blocks.get("Description", []))[:500] or None
            for k, v in blocks.items():
                if k.lower().startswith("spec"): specs["specification"] = " ".join(v)[:200]
            seg = NON_CAR_SEG.get(name, "car")
            r = {"source": "web-waxpol-com-r5", "source_ref": BASE + quote(href), "source_type": "web", "brand": "Waxpol",
                 "product_type": ptype(sec, name), "name_raw": ("Waxpol " + name) if not name.lower().startswith("waxpol") else name,
                 "part_number": None, "alt_part_numbers": [], "specs": specs, "fitment": [], "fitment_raw": [],
                 "fits_all_cars": seg == "car", "vehicle_segment": seg, "description_raw": desc,
                 "image_urls": [img] if img else [], "image_files": [],
                 "confidence": "medium" if matches else "low",
                 "notes": f"Waxpol site section: {sec}. Pack sizes as listed for the product line on waxpol.com (and leaflet 2025)." + ("" if matches else " Listing/page title mismatch on the site: check name vs photo.")}
            out.append(r)
    with (ROOT / "research" / "r5-waxpol.jsonl").open("w") as f:
        for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(out), "records"); print("\n".join(log))

if __name__ == "__main__":
    main()
