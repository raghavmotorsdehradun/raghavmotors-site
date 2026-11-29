"""Blaupunkt India (official blaupunkt.com/en-in, WooCommerce catalogue; robots.txt allows all) -> research/blaupunkt.jsonl.
Reads product-category listing cards only (url, title, image). Prices on the site are not read. 1 req/s, cached in cache/groupa/blaupunkt/.
Categories: automotive / in-car entertainment, automotive / car accessories. Run: python3 -I extractors/web_groupa_blaupunkt.py"""
import html, json, re, time, hashlib
from pathlib import Path
import requests
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "cache/groupa/blaupunkt"; CACHE.mkdir(parents=True, exist_ok=True)
OUT = ROOT / "research/blaupunkt.jsonl"
UA = {"User-Agent": "Mozilla/5.0 (compatible; catalogue-bot)"}
CATS = {"incar-entertainment-c_ind": "in-car entertainment", "car-accessories-c_ind": "car accessory"}
BASE = "https://www.blaupunkt.com/en-in/product-category/automotive-c_ind-2/"
def get(u):
    f = CACHE / (hashlib.md5(u.encode()).hexdigest() + ".html")
    if f.exists(): return f.read_text()
    time.sleep(1.1); r = requests.get(u, headers=UA, timeout=40)
    if r.status_code != 200: return ""
    f.write_text(r.text); return r.text
CARD = re.compile(r'<div class="product-card.*?data-lazy-src="([^"]*)".*?<a href="(https://www\.blaupunkt\.com/en-in/product/[^"]+)">\s*<h2[^>]*>(.*?)</h2>', re.S)
out, seen = [], set()
for cat, label in CATS.items():
    for pg in range(1, 8):
        h = get(BASE + cat + ("" if pg == 1 else f"/page/{pg}"))
        cards = CARD.findall(h)
        if not cards: break
        for img, url, title in cards:
            if url in seen: continue
            seen.add(url)
            t = html.unescape(re.sub(r"<[^>]+>", "", title)).strip()
            tl = t.lower()
            ptype = ("LED bulb" if re.search(r"\bled\b.*(h4|h7|h11|9005|hb3|bulb|pro)|(h4|h7|9005).*led", tl) else "horn" if "horn" in tl else "dashcam" if "dash" in tl
                     else "amplifier" if re.search(r"\bamp|amplifier", tl) else "speaker" if re.search(r"speaker|woofer|coaxial|component", tl) else "car stereo / head unit"
                     if re.search(r"^[a-z]\d{3}|san andreas|stereo|radio|bluetooth", tl) else label)
            m = re.match(r"^(?:Blaupunkt\s+)?([A-Z0-9][A-Z0-9\-\.]{2,}(?:\s[A-Z0-9]{1,5}){0,2})\s*[–-]", t)
            out.append({"source": "web-blaupunkt-india", "source_ref": url, "source_type": "web", "brand": "Blaupunkt", "product_type": ptype, "name_raw": t,
                "part_number": m.group(1).strip() if m else None, "alt_part_numbers": [], "specs": {"site_category": label}, "fitment": [], "fitment_raw": [],
                "fits_all_cars": True, "vehicle_segment": "car", "description_raw": None, "image_urls": [img] if img.startswith("http") else [], "image_files": [],
                "confidence": "medium", "notes": "Listing card only; open product page for specs. product_type is a keyword guess from the title."})
with open(OUT, "w") as f:
    for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
import collections
print(len(out), collections.Counter(r["product_type"] for r in out))
