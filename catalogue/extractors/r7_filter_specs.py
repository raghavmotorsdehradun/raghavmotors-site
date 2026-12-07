"""r7: enrich filter products that show no specs on the site, using ONLY the makers' own catalogues
(Bosch India PC filter catalogue, MAHLE ANAND e-catalogue, ZIP catalogues). No prices are read or written.

Run from catalogue/:  python3 -I extractors/r7_filter_specs.py
Writes research/r7-filter-specs.jsonl (RawRecord, one per existing product part number).

What is derived, and how:
  fuel            ("for_engines" on the site) = petrol / diesel / CNG that the MAKER prints in the application text of the
                  part. A part gets a fuel value only if EVERY application row printed for it names its engine
                  (word Diesel/Petrol/CNG/LPG, a (D)/(P) marker, or an engine code such as TDI, CRDi, DDiS, dCi, Dicor,
                  a "2.2D"/"1.5 TD" size suffix, or "1.2i" injection-petrol size). One unspecified row -> no fuel.
  filter_design   Bosch product description as printed ("Oil Filter Spin-on", "Fuel Pipe Filter", "Air Filter Element"...),
                  normalised. NOT shown by site_specs() yet.
  media           cabin filters only: Bosch "Activated Carbon" / "Micro Clean" from the product description, or the
                  r5 cabin-leaflet media already in the harness. NOT shown by site_specs() yet.
Dimensions: none of Bosch/Mahle prints them; ZIP prints them only on some tiles and the existing ZIP extractors already
take every one that is printed (checked: 160 of 176 on the March catalogue, 162 of 164 on the cabin catalogue are
assigned; the rest are the luxury cabin page whose products already carry them from the cabin catalogue).
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "research" / "r7-filter-specs.jsonl"

DIESEL = re.compile(
    r"\b(diesel|tdi|crdi|crde|ddis|dci|dicor|tdci|multijet|cdti|jtd|common rail|(?:\d\.\d|\d{4}\s?cc)\s?(?:d|td)|td)\b|\(d\)|\bd\b$",
    re.I)
PETROL = re.compile(r"\b(petrol|gasoline|tsi|fsi|tfsi|mpfi|vvt|i-vtec|vtec|kappa|(?:\d\.\d)\s?i(?:\s?\d+v)?)\b|\(p\)|\(p\+gas\)", re.I)
GAS = re.compile(r"\b(cng|lpg)\b", re.I)


def classify(text: str) -> set[str]:
    """Fuels named in one application row ('' set = unspecified)."""
    t = text.strip()
    out = set()
    d, p, g = DIESEL.search(t), PETROL.search(t), GAS.search(t)
    if d and not p:
        out.add("Diesel")
    if p and not d:
        out.add("Petrol")
    if d and p:  # a row printing both (e.g. "Petrol/Diesel")
        out.update({"Diesel", "Petrol"})
    if g:
        out.add(g.group(1).upper())
    return out


def fuel_of_rows(rows: list[str]) -> str | None:
    if not rows:
        return None
    fuels = set()
    for r in rows:
        c = classify(r)
        if not c:
            return None
        fuels |= c
    order = ["Petrol", "Diesel", "CNG", "LPG"]
    return ", ".join(f for f in order if f in fuels)


def jl(path):
    return [json.loads(l) for l in open(path) if l.strip()]


def target_parts():
    """(brand, part_number) of filter products currently without any site spec."""
    cat = json.load(open(ROOT / "out" / "catalogue.json"))["products"]
    return {(p["brand"], p["part_number"]): p for p in cat if p["subcategory"].endswith("Filters") and not p["specs"]}


DESIGN = [  # (regex on Bosch catalogue description, design, media)
    (r"spin-on", "Spin-on", None),
    (r"pipe filter", "Pipe (inline)", None),
    (r"gasoline injection", "Inline", None),
    (r"element|kit|complete|pre-?filter", None, None),
]


def bosch_design(desc: str, ptype: str) -> tuple[str | None, str | None]:
    d = (desc or "").lower()
    design = media = None
    if "cabin" in ptype:
        if "activated carbon" in d:
            media = "Activated carbon"
        elif "micro clean" in d:
            media = "Micro Clean"
        return None, media
    if "spin-on" in d:
        design = "Spin-on"
    elif "pipe filter" in d:
        design = "Pipe (inline)"
    elif "kit" in d:
        design = "Filter kit"
    elif "element" in d:
        design = "Element"
    return design, None


def main():
    targets = target_parts()
    recs = []
    stats = Counter()

    # ---- Bosch: application rows as printed in the India PC filter catalogue
    rows = defaultdict(list)
    desc = {}
    ref = {}
    for r in jl(ROOT / "research" / "r4-bosch-filters.jsonl"):
        k = (r["brand"], r["part_number"])
        rows[k] += r.get("fitment_raw") or []
        desc[k] = (r["specs"].get("catalogue_description"), r["product_type"])
        ref[k] = r["source_ref"]
    for k, p in targets.items():
        if k[0] != "Bosch" or k not in desc:
            continue
        specs = {}
        d, ptype = desc[k]
        design, media = bosch_design(d, ptype)
        if design:
            specs["filter_design"] = design
        if media:
            specs["media"] = media
        # split each fitment_raw entry into make-model rows on "; " and ", " at depth 0 is unreliable; use the
        # structured models + the raw strings together: any unspecified model -> no fuel
        fr = rows[k]
        models = []
        for e in fr:
            # entries look like "MAKE- model A, model B (D) 48 Kw (2000.02-->)": split models at depth 0 commas
            body = e.split("- ", 1)[1] if "- " in e else e
            depth, cur = 0, ""
            for ch in body:
                if ch in "([":
                    depth += 1
                elif ch in ")]":
                    depth = max(0, depth - 1)
                if ch == "," and depth == 0:
                    models.append(cur)
                    cur = ""
                else:
                    cur += ch
            models.append(cur)
        # a marker such as "(D) 48 Kw" follows the LAST model of a group and applies to the group; propagate it
        # backwards inside one fitment_raw entry
        fuel_rows = []
        for e in fr:
            body = e.split("- ", 1)[1] if "- " in e else e
            parts = []
            depth, cur = 0, ""
            for ch in body:
                if ch in "([":
                    depth += 1
                elif ch in ")]":
                    depth = max(0, depth - 1)
                if ch == "," and depth == 0:
                    parts.append(cur)
                    cur = ""
                else:
                    cur += ch
            parts.append(cur)
            # only trust a trailing group marker for the model it is attached to (no backward propagation): safe side
            fuel_rows += parts
        fuel = fuel_of_rows(fuel_rows)
        if fuel:
            specs["fuel"] = fuel
        if specs:
            recs.append(mk("r7-filters-bosch-pc-catalogue", ref[k], "Bosch", ptype, p, specs,
                           "Bosch India Passenger Car Filters catalogue (application chart). fuel only when every printed application row names its engine; MRP column never read."))
            stats[("Bosch", p["subcategory"], tuple(sorted(specs)))] += 1

    # ---- Mahle: model names as printed in the MAHLE ANAND e-catalogue
    mrows = defaultdict(list)
    mref = {}
    mtype = {}
    for r in jl(ROOT / "research" / "r4-mahle.jsonl"):
        k = (r["brand"], r["part_number"])
        mrows[k] += [f"{f['model']} {f['note'] or ''}" for f in r["fitment"]]
        mref[k] = r["source_ref"]
        mtype[k] = r["product_type"]
    for k, p in targets.items():
        if k[0] != "Mahle" or k not in mrows:
            continue
        fuel = fuel_of_rows(mrows[k])
        if fuel:
            recs.append(mk("r7-filters-mahle-anand-ecatalogue", mref[k], "Mahle", mtype[k], p, {"fuel": fuel},
                           "MAHLE ANAND e-catalogue 2017. Fuel taken from the model names as printed (e.g. 'SWIFT DIESEL'); only when every model printed for the part names its engine."))
            stats[("Mahle", p["subcategory"], ("fuel",))] += 1

    # ---- ZIP: fitment text of the ZIP tiles (label/description as printed)
    zrows = defaultdict(list)
    zref = {}
    ztype = {}
    for f in ("zip-catalogue-2026-03", "zip-cabin-2026-01"):
        for r in jl(ROOT / "raw" / f"{f}.jsonl"):
            k = (r["brand"], r["part_number"])
            zrows[k] += [f"{x['model'] or ''} {x['note'] or ''}" for x in r["fitment"]] + [""] * 0
            zref.setdefault(k, r["source_ref"])
            ztype.setdefault(k, r["product_type"])
    for k, p in targets.items():
        if k[0] != "ZIP" or k not in zrows:
            continue
        rws = [x for x in zrows[k] if x.strip()]
        fuel = fuel_of_rows(rws)
        if fuel:
            recs.append(mk("r7-filters-zip-catalogue", zref[k], "ZIP", ztype[k], p, {"fuel": fuel},
                           "ZIP catalogue tile text (model names as printed, e.g. 'ESTEEM (DIESEL)'); only when every model on the tile names its engine."))
            stats[("ZIP", p["subcategory"], ("fuel",))] += 1

    with open(OUT, "w") as fh:
        for r in recs:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(recs), "records ->", OUT)
    for k, v in sorted(stats.items()):
        print(v, k)


def mk(source, source_ref, brand, ptype, p, specs, note):
    return {
        "source": source, "source_ref": source_ref, "source_type": "pdf", "brand": brand, "product_type": ptype,
        "name_raw": None, "part_number": p["part_number"], "alt_part_numbers": [], "specs": specs, "fitment": [],
        "fitment_raw": [], "fits_all_cars": False, "vehicle_segment": "car", "description_raw": None,
        "image_urls": [], "image_files": [], "confidence": "medium", "notes": note,
    }


if __name__ == "__main__":
    sys.exit(main())
