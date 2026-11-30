"""Motul Oil Advisor (gateway-apim.motul.com/oil-advisor, the API the website's selector calls) -> rows cached in
cache/r3-oils/motul-advisor.jsonl. The India locale (en-IN/BU=IN) returns vehicles but an empty recommendation list,
so recommendations are read with the UK locale parameters (en-GB/BU=GB): product names are the UK catalogue.
Usage: python3 -I extractors/r3_oils_motul_advisor.py"""
import sys, re, json
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
G = "https://gateway-apim.motul.com/oil-advisor"
Q = "locale=en-GB&BU=GB"
BRANDS = ["Tata", "Mahindra", "Suzuki", "MG", "Isuzu"]

def years(s):
    m = re.search(r"\((\d{4})\s*-\s*(\d{4})?\s*\)\s*$", s or "")
    return (int(m.group(1)), int(m.group(2)) if m.group(2) else None) if m else (None, None)

def run():
    b = json.loads(fetch(f"{G}/vehicle-brands?categoryId=CAR&{Q}"))["brands"]
    rows = []
    for bn in BRANDS:
        br = next(x for x in b if x["name"] == bn)
        for mo in json.loads(fetch(f"{G}/vehicle-models?vehicleBrandId={br['id']}&{Q}"))["models"]:
            ty = json.loads(fetch(f"{G}/vehicle-types?vehicleModelId={mo['id']}&{Q}")).get("types", [])
            for t in ty:
                try: d = json.loads(fetch(f"{G}/recommendations?vehicleTypeId={t['id']}&{Q}"))
                except Exception: continue
                v = d.get("vehicle", {})
                for comp in v.get("components", []):
                    cat = comp.get("category", {})
                    if (cat.get("name") or "").lower() != "engine": continue
                    cap = "; ".join(c.get("label", "") for c in comp.get("capacities", []))
                    for rec_ in comp.get("recommendations", []):
                        cond = rec_.get("conditions", {})
                        for p in rec_.get("products", []):
                            rows.append({"brand": "Motul", "make": bn if bn != "Suzuki" else "Suzuki", "model": mo["name"], "variant": t["name"],
                                         "engine_code": cat.get("code"), "capacity": cap, "usage": cond.get("usage"), "mileage": cond.get("mileage"),
                                         "emg": p.get("emg"), "recommended_product": p.get("name"), "temperature": p.get("temperatureName"),
                                         "year_from": years(t["name"])[0] or years(mo["name"])[0], "year_to": years(t["name"])[1] if years(t["name"])[0] else years(mo["name"])[1],
                                         "source_ref": f"https://www.motul.com/en-GB/lubricants/recommendations/{t['id']}"})
        print(bn, len(rows), flush=True)
    with open(CACHE / "motul-advisor.jsonl", "w") as f:
        for r in rows: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print("rows", len(rows))
if __name__ == "__main__": run()
