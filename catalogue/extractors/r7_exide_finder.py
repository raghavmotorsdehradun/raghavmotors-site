"""r7: crawl the Exide Care car battery finder for makes the earlier crawl skipped
(CHEVROLET, DAEWOO, FIAT, MITSUBISHI MOTORS, ISUZU MOTORS, FORCE MOTORS, HM, PREMIER).
Resumable cache: cache/r7/exide_finder_r7.json. Output: research/r7-exide-finder.jsonl.
Run from catalogue/: python3 extractors/r7_exide_finder.py [--build]
No prices are captured. 3 s between requests."""
import json, re, sys, time, html
from pathlib import Path
import requests
ROOT = Path(__file__).resolve().parent.parent
C = ROOT / "cache" / "r7"; C.mkdir(parents=True, exist_ok=True)
CF = C / "exide_finder_r7.json"
BASE = "https://www.exidecare.com"; FORM = BASE + "/find-exide/batteries-for-car-suv-muv"; EP = BASE + "/find-exide/getProductData.aspx"
MAKES = {"CHEVROLET": "Chevrolet", "DAEWOO": "Daewoo", "FIAT": "Fiat", "MITSUBISHI MOTORS": "Mitsubishi", "ISUZU MOTORS": "Isuzu",
         "FORCE MOTORS": "Force", "HM": "Hindustan Motors", "PREMIER": "Premier"}
FUEL = {"01": "Petrol", "1": "Petrol", "02": "Diesel", "2": "Diesel", "03": "LPG", "3": "LPG", "04": "Electric", "4": "Electric", "05": "CNG", "5": "CNG"}
s = requests.Session(); s.headers["User-Agent"] = "Mozilla/5.0 (compatible; catalogue-bot)"; s.verify = "/root/.ccr/ca-bundle.crt"
cache = json.loads(CF.read_text()) if CF.exists() else {}
def get(url, **kw):
    time.sleep(3.0)
    for a in range(3):
        try: return s.get(url, timeout=40, **kw)
        except Exception: time.sleep(3)
    raise RuntimeError(url)
def hidden():
    t = get(FORM).text
    return {k: html.unescape(v) for k, v in re.findall(r'<input type="hidden" name="([^"]+)" id="[^"]*" value="([^"]*)"', t)}
def parse(h):
    items = []
    for li in re.findall(r"<li>\s*<article>(.*?)</article>\s*</li>", h, flags=re.S):
        m = re.search(r"<h3>(.*?)<samp>\((.*?)\)</samp>", li, flags=re.S)
        if m: items.append({"series": re.sub(r"<[^>]+>", "", m.group(1)).strip(), "code": m.group(2).strip()})
    return items
def collect():
    for mk in MAKES:
        r = get(EP, params={"sid": "3", "segment": "CAR/SUV/MUV", "ManufactureName": mk, "fnName": "populateModel"})
        parts = r.text.split("~~~")
        models = [html.unescape(x) for x in re.findall(r"<option value='([^']*)'", parts[0])]
        fmap = {}
        for e in (parts[1].split("^") if len(parts) > 1 else []):
            if "***" in e:
                mo, f = e.split("***"); fmap.setdefault(mo, set()).add(FUEL.get(f.strip(), f.strip()))
        print(mk, len(models), "models", flush=True)
        for mo in models:
            for fu in sorted(fmap.get(mo, [])):
                key = f"{mk}|{mo}|{fu}"
                if key in cache: continue
                d = hidden(); d.update(__EVENTTARGET="btnGetIt", DDLManufacture=mk, DDLModel=mo, DDLStartType=fu, HiddenFieldModel=mo, HiddenFieldStartType=fu)
                time.sleep(3.0)
                try:
                    r = s.post(FORM, data=d, allow_redirects=False, timeout=40)
                    loc = r.headers.get("location")
                    cache[key] = parse(get(BASE + loc).text) if loc and "battery-for" in loc else None
                except Exception as e: print("err", key, e)
        CF.write_text(json.dumps(cache))
def build():
    prods = {}
    for key, items in cache.items():
        if not items: continue
        mk, mo, fu = key.split("|")
        for it in items: prods.setdefault(it["code"], []).append((mk, mo, fu))
    have = {json.loads(l)['part_number'] for l in open(ROOT / 'out' / 'products.jsonl') if json.loads(l)['brand'] == 'Exide'}
    out = []
    for code, fits in prods.items():
        if code not in have or code.startswith('EKO'): continue  # EKO60R is a three-wheeler series, not ours
        fit = []; raw = []
        for mk, mo, fu in sorted(set(fits)):
            if mk == 'PREMIER': continue  # Premier models are trucks/tippers/vans (would trigger the commercial-vehicle drop)
            fit.append({"make": MAKES[mk], "model": mo.title() if mo.isupper() else mo, "year_from": None, "year_to": None, "note": fu})
            raw.append(f"{MAKES[mk]} {mo} ({fu})")
        out.append({"source": "r7-exide-finder", "source_ref": FORM + " (battery finder form, makes not in the earlier crawl)", "source_type": "web", "brand": "Exide",
                    "product_type": "battery", "name_raw": code, "part_number": code, "alt_part_numbers": [], "specs": {}, "fitment": fit, "fitment_raw": raw,
                    "fits_all_cars": False, "vehicle_segment": "car", "description_raw": None, "image_urls": [], "image_files": [], "confidence": "high",
                    "notes": "Exide Care battery finder result for this code (makes crawled in r7). Model names as printed. No prices captured."})
    (ROOT / "research" / "r7-exide-finder.jsonl").write_text("".join(json.dumps(o) + "\n" for o in out))
    print(len(out), "records")
if __name__ == "__main__":
    if "--build" not in sys.argv: collect()
    build()
