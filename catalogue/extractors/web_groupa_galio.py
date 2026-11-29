"""Galio India (official Shopify store galioindia.com; robots.txt allows crawling of public product JSON) -> research/galio.jsonl.
Uses /products.json (paged). Price fields are never read. Product images are Galio's own (cdn.shopify.com files of that store).
1 req/s. Run: python3 -I extractors/web_groupa_galio.py"""
import json, re, time, html
from pathlib import Path
import requests
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "research/galio.jsonl"; CACHE = ROOT / "cache/groupa/galio"; CACHE.mkdir(parents=True, exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (compatible; catalogue-bot)"}
out = []; page = 1
while page < 30:
    f = CACHE / f"p{page}.json"
    if f.exists(): items = json.loads(f.read_text())
    else:
        time.sleep(1.1)
        r = requests.get(f"https://galioindia.com/products.json?limit=250&page={page}", headers=UA, timeout=40)
        items = r.json().get("products", []) if r.status_code == 200 else []
        for p in items:  # strip prices before caching
            for v in p.get("variants", []):
                for k in ("price", "compare_at_price"): v.pop(k, None)
        f.write_text(json.dumps(items))
    if not items: break
    for p in items:
        v0 = (p.get("variants") or [{}])[0]
        sku = v0.get("sku") or None
        body = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", p.get("body_html") or ""))).strip()
        title = p["title"]
        tl = (p.get("product_type") or "") + " " + title
        ptype = "car mat" if re.search(r"mat", tl, re.I) else "door visor" if re.search(r"visor", tl, re.I) else (p.get("product_type") or "accessory").lower()
        out.append({"source": "web-galioindia", "source_ref": "https://galioindia.com/products/" + p["handle"], "source_type": "web", "brand": "Galio",
            "product_type": ptype, "name_raw": title, "part_number": sku, "alt_part_numbers": [],
            "specs": {"collection_type": p.get("product_type"), "tags": ", ".join(p.get("tags") if isinstance(p.get("tags"), list) else [p.get("tags") or ""])[:200], "vendor_field": p.get("vendor")},
            "fitment": [], "fitment_raw": [title], "fits_all_cars": bool(re.search(r"universal", title, re.I)), "vehicle_segment": "2w" if re.search(r"scooty|scooter|bike|motorcycle|activa|jupiter|splendor|bullet|pulsar", title, re.I) else "car",
            "description_raw": body[:500] or None, "image_urls": [i["src"] for i in p.get("images", [])[:3]], "image_files": [],
            "confidence": "high" if sku else "medium", "notes": "Official Galio store listing; fitment is in the title/description (parse make/model/year later)."})
    page += 1
with open(OUT, "w") as f:
    for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
import collections
print(len(out), collections.Counter(r["product_type"] for r in out).most_common(8))
