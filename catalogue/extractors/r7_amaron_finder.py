"""r7: crawl the Amaron passenger-car battery finder for makes the earlier crawl did not cover
(DAEWOO, FORCE, HINDUSTAN MOTORS, ISUZU, PREMIER, OPEL (GENERAL MOTORS), PCA Automobiles = Citroen).
Reuses the finder logic of web_groupb_amaron.py. Cache: cache/r7/amaron_finder_r7.json.
Run from catalogue/: python3 extractors/r7_amaron_finder.py [--build]. Prices are not captured."""
import json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.argv = [sys.argv[0]] + [a for a in sys.argv[1:] if a.startswith("--")]
import web_groupb_amaron as m
ROOT = Path(__file__).resolve().parent.parent
C = ROOT / "cache" / "r7"; C.mkdir(parents=True, exist_ok=True)
m.CACHE_F = C / "amaron_finder_r7.json"
m.cache.clear(); m.cache.update(json.loads(m.CACHE_F.read_text()) if m.CACHE_F.exists() else {})
m.MAKES = ["DAEWOO", "FORCE", "HINDUSTAN MOTORS", "ISUZU", "PREMIER", "OPEL (GENERAL MOTORS)", "PCA Automobiles India Private Limited"]
LAB = {"FORCE": "Force", "HINDUSTAN MOTORS": "Hindustan Motors", "OPEL (GENERAL MOTORS)": "Opel", "PCA Automobiles India Private Limited": "Citroen"}
def build():
    prods = {}
    for key, items in m.cache.items():
        mk, mo, fu = key.split("|")
        for it in items: prods.setdefault(it["item_code"], {"it": it, "fit": []})["fit"].append((mk, mo, fu))
    # only enrich codes already in our catalogue (BL1000/BL100 are truck-size Black models, skipped as in r4)
    have = {json.loads(l)['part_number'] for l in open(ROOT / 'out' / 'products.jsonl') if json.loads(l)['brand'] == 'Amaron'}
    out = []
    for code, p in prods.items():
        if code not in have: continue
        it = p["it"]; fit = []; raw = []
        for mk, mo, fu in sorted(set(p["fit"])):
            if mk == 'PREMIER': continue  # Premier models are trucks/tippers/vans; their names make the harness drop the whole battery
            base = re.sub(r"\s*\(.*?\)", "", mo).strip()
            yf = re.search(r"From (\d{4})", mo); yt = re.search(r"Upto (\d{4})", mo)
            fit.append({"make": LAB.get(mk, mk.title()), "model": base, "year_from": int(yf.group(1)) if yf else None, "year_to": int(yt.group(1)) if yt else None, "note": fu})
            raw.append(f"{LAB.get(mk, mk.title())} {mo} ({fu})")
        out.append({"source": "r7-amaron-finder", "source_ref": m.PAGE + " (battery finder form, makes not in the earlier crawl)", "source_type": "web", "brand": "Amaron",
                    "product_type": "battery", "name_raw": f"Amaron {it['series']} {it['model']}", "part_number": code, "alt_part_numbers": [],
                    "specs": {k: v for k, v in {"series": it["series"], "model_code": it["model"], "capacity_ah": it["ah"], "cca": it["cca"], "voltage": it["v"],
                              "dimensions_lxbxh_mm": it["dim"], "warranty_months": it["war"]}.items() if v},
                    "fitment": fit, "fitment_raw": raw, "fits_all_cars": False, "vehicle_segment": "car", "description_raw": None, "image_urls": [], "image_files": [],
                    "confidence": "high", "notes": "Amaron finder result (makes crawled in r7). Prices dropped."})
    (ROOT / "research" / "r7-amaron-finder.jsonl").write_text("".join(json.dumps(o) + "\n" for o in out))
    print(len(out), "records")
if __name__ == "__main__":
    if "--build" not in sys.argv: m.collect()
    build()
