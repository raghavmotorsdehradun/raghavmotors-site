"""Uno Minda aftermarket (official e-catalogue unomindakart.com, operated by Uno Minda) -> research/uno-minda.jsonl.
Reads listing pages (server-rendered): product URL, image, title (e.g. 'Uno Minda HL-5592MA Head Light for Maruti Suzuki Eeco').
Prices / MRP / stock badges that appear on the cards are NOT read or stored. Polite: 1 req/s, cached under cache/groupa/unominda/.
Run: python3 -I extractors/web_groupa_unominda.py"""
import html, json, re, time, hashlib, urllib.parse
from pathlib import Path
import requests
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "cache/groupa/unominda"; CACHE.mkdir(parents=True, exist_ok=True)
OUT = ROOT / "research/uno-minda.jsonl"
UA = {"User-Agent": "Mozilla/5.0 (compatible; catalogue-bot)"}
BASE = "https://unomindakart.com/product-listing/"
# slug -> (product_type, max pages)
SLUGS = {"head-light": ("headlamp", 6), "tail-light": ("tail lamp", 3), "fog-light": ("fog lamp", 2), "front-fog-lamp": ("fog lamp", 2),
 "disc-horn": ("horn", 2), "trumpet-horn": ("horn", 2), "reverse-horn": ("horn", 1), "rear-view-mirror-assembly": ("side mirror", 3),
 "halogen-bulb": ("halogen bulb", 2), "led-bulbs": ("LED bulb", 2), "wedge-bulb": ("wedge bulb", 1), "incandescent-bulb": ("bulb", 1),
 "car-wipers": ("wiper blade", 2), "car-mats": ("car mat", 2), "car-brake-pad": ("brake pads", 2), "car-battery": ("battery", 1),
 "cabin-air-filter": ("cabin air filter", 1), "engine-air-filter": ("air filter", 1), "ignition-coil": ("ignition coil", 1),
 "indicator": ("indicator lamp", 1), "front-and-side-indicator": ("indicator lamp", 1), "synthetic": ("engine oil", 1), "semi-synthetic": ("engine oil", 1),
 "glass-visor": ("door visor", 1), "car-care": ("car care", 1)}
CAR = re.compile(r"maruti|suzuki|hyundai|tata|mahindra|honda (city|amaze|jazz|brio|civic|wr)|toyota|kia|nissan|renault|ford|chevrolet|skoda|volkswagen|swift|alto|wagon|dzire|innova|bolero|scorpio|xuv|eeco|etios|i10|i20|creta|verna|santro|city|amaze|sumo|indica|nano|safari|ritz|zen|omni|esteem|baleno|ertiga|fortuner|thar|ecosport|figo|duster|kwid|\bcar\b|universal", re.I)
TWO = re.compile(r"bajaj|hero|tvs|royal enfield|pulsar|splendor|activa|shine|yamaha|ktm|scooter|bike|motorcycle|\b2w\b|\bcd ?100\b|platina|passion|apache|jupiter|access|maestro|xl ?100", re.I)

def get(url):
    f = CACHE / (hashlib.md5(url.encode()).hexdigest() + ".html")
    if f.exists():
        return f.read_text()
    time.sleep(1.1)
    r = requests.get(url, headers=UA, timeout=30)
    if r.status_code != 200:
        return ""
    f.write_text(r.text)
    return r.text

CARD = re.compile(r'<a href="(https://unomindakart\.com/product/[^"]+)">.*?<img[^>]*src="([^"]+)"[^>]*alt="([^"]*)".*?<h6[^>]*card-title[^>]*>\s*(.*?)\s*</h6>', re.S)
def main():
    recs, seen = [], set()
    for slug, (ptype, maxp) in SLUGS.items():
        maxp = 8 if slug == "head-light" else max(maxp, 6)
        for p in range(1, maxp + 1):
            # show_out_of_stock=1: the store hides items it has no stock of; we want its catalogue data, not its stock.
            url = BASE + slug + "?show_out_of_stock=1" + (f"&page={p}" if p > 1 else "")
            h = get(url)
            if p == 1:
                mt = re.search(r"(\d+) Products Found", h)
                if mt: maxp = min(maxp, -(-int(mt.group(1)) // 12))
            cards = CARD.findall(h)
            if not cards:
                break
            for purl, img, alt, h6 in cards:
                if purl in seen: continue
                seen.add(purl)
                title = html.unescape(alt).strip() if alt.strip() and not alt.strip().lower().startswith(('metal','silicone')) else html.unescape(re.sub(r'<[^>]+>', '', h6)).strip()
                if not title: title = html.unescape(alt).strip()
                m = re.match(r"Uno ?Minda\s+(\S+)\s+(.*)", title, re.I)
                fm = re.search(r"productImages/([^/]+)/", img)
                if m and (re.search(r"\d", m.group(1)) or not fm):
                    pn, rest = m.group(1), m.group(2)
                elif m and fm:
                    pn, rest = urllib.parse.unquote(fm.group(1)).replace(" ", ""), title
                elif fm:  # titles of newer items carry no part number: the product-image folder is the product code
                    pn, rest = fm.group(1), title
                else:
                    continue
                fit = None
                if re.search(r"\bfor\b", rest, re.I):
                    fit = re.split(r"\bfor\b", rest, maxsplit=1, flags=re.I)[1].strip()
                text = title
                if TWO.search(text) and not re.search(r"maruti|suzuki|hyundai|tata|mahindra|toyota|kia|nissan|renault|\bcar\b", text, re.I):
                    seg = "2w"
                elif CAR.search(text):
                    seg = "car"
                else:
                    seg = "unknown"
                recs.append({"source": "web-unomindakart", "source_ref": purl, "source_type": "web", "brand": "Uno Minda",
                    "product_type": ptype, "name_raw": title, "part_number": pn, "alt_part_numbers": [],
                    "specs": {k: v for k, v in {"listing_category": slug, "size": (re.search(r"(\d{2})(?:\"| ?[Ii]nch)", title).group(0) if ptype == "wiper blade" and re.search(r"(\d{2})(?:\"| ?[Ii]nch)", title) else None)}.items() if v}, "fitment": [], "fitment_raw": [fit] if fit else [],
                    "fits_all_cars": bool(fit and re.search(r"universal", fit, re.I)), "vehicle_segment": seg,
                    "description_raw": None, "image_urls": [] if "assets/front/img" in img else [img.replace(" ", "%20")], "image_files": [],
                    "confidence": "high" if fit else "medium", "notes": "Title from official Uno Minda e-catalogue listing; photo is official."})
    with open(OUT, "w") as f:
        for r in recs: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    import collections
    print(len(recs), collections.Counter(r["vehicle_segment"] for r in recs), collections.Counter(r["product_type"] for r in recs))
if __name__ == "__main__":
    main()
