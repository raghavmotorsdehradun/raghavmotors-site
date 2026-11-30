"""out/catalogue.json -> src/lib/data/catalogue.gen.json (compact arrays, bundled into the site).

    python -m unify.export_site
Row layout (see src/lib/data/catalogue.ts, which reads it):
  product = [id, slug, name, brandIdx, subIdx, partNumber, altPartNumbers, optionName, [[label, partNumber]...],
             description, flags(1 any car, 2 fits all cars, 4 genuine), fitNote, [[modelIdx, yearFrom, yearTo, note]...], singleLabel]
"""
import json
from pathlib import Path

CAT = Path(__file__).resolve().parent.parent
SITE = CAT.parent / "src" / "lib" / "data" / "catalogue.gen.json"


def run():
    d = json.loads((CAT / "out" / "catalogue.json").read_text(encoding="utf-8"))
    models, midx = [], {}
    makes = []
    for mk in d["makes"]:
        ms = []
        for m in mk["models"]:
            midx[(mk["name"], m["name"])] = len(models)
            models.append(1)
            ms.append([m["name"], m["slug"], m["year_from"], m["year_to"], m["aliases"], m["products"]])
        makes.append([mk["name"], mk["slug"], 1 if mk["home"] else 0, ms])
    subs, sidx, cats = [], {}, []
    for c in d["categories"]:
        kids = []
        for s in c["children"]:
            sidx[(c["name"], s["name"])] = len(subs)
            subs.append(1)
            kids.append([s["name"], s["slug"], s["products"]])
        cats.append([c["name"], c["slug"], kids])
    brands = d["brands"]
    notes, nidx = [], {}
    prods = []
    for p in d["products"]:
        fn = p.get("fit_note")
        if fn and fn not in nidx:
            nidx[fn] = len(notes)
            notes.append(fn)
        flags = (1 if p["any_car"] else 0) | (2 if p.get("universal") else 0) | (4 if p["genuine"] else 0)
        prods.append([p["id"], p["slug"], p["name"], brands.index(p["brand"]), sidx[(p["category"], p["subcategory"])],
                      p["part_number"], p["alt_part_numbers"], p["option_name"],
                      [[v["label"], v["part_number"]] for v in p["variants"]], p["description"], flags,
                      nidx[fn] if fn else None,
                      [[midx[(f[0], f[1])], f[2], f[3], f[4]] for f in p["fits"]], p.get("single_label")])
    out = {"makes": makes, "cats": cats, "brands": brands, "notes": notes, "products": prods}
    SITE.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{SITE.name}: {len(prods)} products, {SITE.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    run()
