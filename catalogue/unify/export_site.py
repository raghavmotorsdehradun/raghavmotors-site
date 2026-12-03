"""out/catalogue.json -> src/lib/data/catalogue.gen.json (compact arrays, bundled into the site).

    python -m unify.export_site
Row layout (see src/lib/data/catalogue.ts, which reads it):
  specs = {key: display value} from unify/present.py (null fields left out); labels live in src/lib/specs.ts
  product = [id, slug, name, brandIdx, subIdx, partNumber, altPartNumbers, optionName, [[label, partNumber]...],
             description, flags(1 any car, 2 fits all cars, 4 genuine), fitNote, [[modelIdx, yearFrom, yearTo, note]...], singleLabel,
             photo, specs]   photo = null or [fullUrl, thumbUrl, 1 if the photo is shared by a product family else 0]
Photos come from out/images.json (written by the image thread); only verified entries are used.
"""
import json
from pathlib import Path

CAT = Path(__file__).resolve().parent.parent
SITE = CAT.parent / "src" / "lib" / "data" / "catalogue.gen.json"


# Photos held back after a spot check, treated as unverified until fixed. Edit freely.
HOLD_BRANDS: set[str] = set()   # TVS Girling and Blaupunkt released 2026-12-02: line drawings and price badges are now rejected by the reviews
HOLD_ASSETS = {"70380fb55644",                      # Bosch wiper with a leftover white backing patch
               "eff5763e43d8",                      # Galio photo with banner text on it
               "7cac8bc7d774"}                      # Liqui Moly ghosted double image


# Photo held back from some products only (the photo does not show that product): unify/review/image-holds.jsonl,
# one JSON object per line: {"asset": "<12-hex asset id>", "products": ["<product id>", ...] or "all", "reason": "...", "source": "..."}
# A held photo is skipped for those products; the next verified photo (often the family photo) is used instead.
def load_image_holds() -> dict[str, set | str]:
    f = CAT / "unify" / "review" / "image-holds.jsonl"
    out: dict[str, set | str] = {}
    if not f.exists():
        return out
    for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("//"):
            continue
        try:
            r = json.loads(line)
        except json.JSONDecodeError as e:
            raise SystemExit(f"image-holds.jsonl:{n}: bad JSON ({e})")
        a, ps = r.get("asset"), r.get("products")
        if not a or not ps or not r.get("reason"):
            raise SystemExit(f"image-holds.jsonl:{n}: needs asset, products and reason")
        if ps == "all" or out.get(a) == "all":
            out[a] = "all"
        else:
            out.setdefault(a, set()).update(ps)
    return out


def run():
    holds = load_image_holds()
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
    man_file = CAT / "out" / "images.json"
    manifest = json.loads(man_file.read_text(encoding="utf-8")) if man_file.exists() else {}
    manifest = manifest.get("products", manifest) if isinstance(manifest, dict) else {}

    def url(u):
        u = str(u)
        u = u[len("public"):] if u.startswith("public/") else u
        return u if u.startswith(("/", "http")) else "/" + u

    def photo(p):
        if p["brand"] in HOLD_BRANDS:
            return None
        for k in [p["id"], *[v["key"] for v in p["variants"]]]:
            e = manifest.get(k)
            if isinstance(e, dict) and e.get("verified") and e.get("images"):
                for im in e["images"]:
                    h = holds.get(im.get("asset"))
                    if h == "all" or (h and p["id"] in h):
                        continue
                    if im.get("verified", True) and im.get("full") and im.get("thumb") and im.get("asset") not in HOLD_ASSETS:
                        return [url(im["full"]), url(im["thumb"]), 1 if (im.get("scope") or e.get("scope")) == "family" else 0]
        return None
    with_photo = 0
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
                      [[midx[(f[0], f[1])], f[2], f[3], f[4]] for f in p["fits"]], p.get("single_label"), photo(p),
                      p.get("specs") or {}])
        with_photo += 1 if prods[-1][14] else 0
    out = {"makes": makes, "cats": cats, "brands": brands, "notes": notes, "products": prods}
    SITE.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{SITE.name}: {len(prods)} products, {SITE.stat().st_size / 1e6:.2f} MB, {with_photo} with a verified photo")


if __name__ == "__main__":
    run()
