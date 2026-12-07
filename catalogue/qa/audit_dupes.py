"""QA: find likely duplicate products in out/catalogue.json (site products) and out/products.jsonl (stage 1)."""
import json, re, collections, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
cat = json.load(open(ROOT / "out/catalogue.json"))["products"]
def k(s): return re.sub(r"[^A-Z0-9]", "", (s or "").upper())
out = []
# 1. same brand + normalised part number on two site products (incl. variants and alt numbers)
own = collections.defaultdict(set); alt = collections.defaultdict(set)
for p in cat:
    pns = [p["part_number"]] + [v.get("part_number") for v in p.get("variants", [])]
    for pn in pns:
        if pn: own[(p["brand"], k(pn))].add(p["id"])
    for a in p.get("alt_part_numbers", []):
        alt[(p["brand"], k(a))].add(p["id"])
same_pn = {key: ids for key, ids in own.items() if len(ids) > 1}
cross = {}
for key, ids in alt.items():
    if key in own:
        other = own[key] - ids
        if other: cross[key] = (sorted(ids), sorted(other))
# 2. same brand, part numbers equal after dropping a trailing suffix of letters (e.g. ZO-1023 vs ZO-1023A) - only report
# 3. same brand + same name + same specs + same fits
sig = collections.defaultdict(list)
for p in cat:
    s = (p["brand"], p["name"].lower(), json.dumps(p["specs"], sort_keys=True), json.dumps(sorted(map(str,p["fits"]))))
    sig[s].append(p["id"])
same_all = {s: ids for s, ids in sig.items() if len(ids) > 1}
# 4. same name only
nm = collections.defaultdict(list)
for p in cat: nm[(p["brand"], p["name"].lower())].append(p["id"])
same_name = {s: ids for s, ids in nm.items() if len(ids) > 1}
print(f"products {len(cat)}")
print(f"same brand+part number on >1 product: {len(same_pn)}")
for key, ids in list(same_pn.items())[:40]: print("  ", key, sorted(ids))
print(f"alt number of one = own number of another (same brand): {len(cross)}")
for key, v in list(cross.items())[:40]: print("  ", key, v)
print(f"same brand+name+specs+fits: {len(same_all)} groups, {sum(len(v) for v in same_all.values())} products")
for key, ids in list(same_all.items())[:30]: print("  ", key[0], key[1], ids)
print(f"same brand+name (any specs): {len(same_name)} groups")
json.dump(dict(same_pn={"|".join(k): sorted(v) for k, v in same_pn.items()},
               cross={"|".join(k): v for k, v in cross.items()},
               same_all=[ids for ids in same_all.values()]), open(ROOT / "qa/dupes.json", "w"), indent=1)
