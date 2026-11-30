"""Shell LubeMatch India (OATS feed shell-lmc-in): list equipment per make, then fetch equipment details
(recommended Helix product, fill capacity, change interval) -> research/r3-oil-recommendations.jsonl (Shell rows).
Usage: python3 -I extractors/r3_oils_shell_lubematch.py list|fetch YEAR_MIN
"""
import sys, json, re
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
H = ["Accept: application/json"]
F = "https://d126xd59kaz5rr.cloudfront.net/api/proxy/oats/shell-lmc-in"
MAKES = ["maruti suzuki", "tata", "mahindra", "hyundai", "honda", "toyota", "kia", "ford", "renault", "nissan",
         "skoda", "volkswagen", "mg", "chevrolet", "datsun", "isuzu", "jeep", "citroen", "fiat", "mitsubishi",
         "bmw", "mercedes-benz", "audi", "volvo", "force motors"]

def search(q):
    out, page = [], 1
    while True:
        t = fetch(f"{F}/search?q={q.replace(' ', '+')}&page={page}&page_size=100&familygroup=Cars&language=en_GB", headers=H)
        try: d = json.loads(t)
        except Exception: break
        el = d["equipment_list"]
        out += el.get("equipment", [])
        if page * 100 >= el.get("total_matches", 0) or not el.get("equipment"): break
        page += 1
    return out

def equip_list():
    seen, res = set(), []
    for m in MAKES:
        for e in search(m):
            if e["@id"] in seen: continue
            seen.add(e["@id"]); res.append(e)
    return res

if __name__ == "__main__":
    mode = sys.argv[1]
    eq = equip_list()
    print("equipment total", len(eq))
    from collections import Counter
    c = Counter((e["manufacturer"], ) for e in eq); print(c.most_common(40))
    if mode == "fetch":
        ymin = int(sys.argv[2])
        CORE = ["MARUTI SUZUKI", "HYUNDAI", "TATA", "MAHINDRA", "HONDA", "TOYOTA", "KIA", "RENAULT", "FORD", "NISSAN", "SKODA",
                "VOLKSWAGEN", "MG", "CHEVROLET", "JEEP", "CITROEN", "FORCE MOTORS", "ISUZU", "DATSUN", "MITSUBISHI"]
        todo = [e for e in eq if int(e.get("yearfrom") or 0) >= ymin and e["manufacturer"] in CORE and e.get("alt_fueltype") != "Electric"]
        todo.sort(key=lambda e: (-int(e.get("yearfrom") or 0) // 4, CORE.index(e["manufacturer"]), -int(e.get("yearfrom") or 0)))
        print("to fetch", len(todo))
        for n, e in enumerate(todo):
            fetch(F + e["@href"] + "?language=en_GB", headers=H)
            if n % 100 == 0: print(n, flush=True)
