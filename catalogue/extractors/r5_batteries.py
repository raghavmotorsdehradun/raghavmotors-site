"""r5 batteries: fills gaps. Usage:
  python extractors/r5_batteries.py crawl-amaron | crawl-exide   (resumable; cache/r5/*.json, 3 s between requests)
  python extractors/r5_batteries.py build                        (writes research/r5-batteries.jsonl)
Reuses the finder logic of web_groupb_amaron / web_groupb_exide but with its own cache and NEVER writes their outputs.
Gap rule: emit a record only for a battery code that (a) has no car fitment in research/amaron.jsonl / exide.jsonl, or
(b) is new. Prices on the finder pages are never read."""
import json, re, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
C = ROOT / "cache" / "r5"
C.mkdir(parents=True, exist_ok=True)
OUT = ROOT / "research" / "r5-batteries.jsonl"


def crawl(which):
    sys.argv = sys.argv[:1]   # web_groupb_amaron reads argv[1] as a make list
    if which == "amaron":
        import web_groupb_amaron as M
        f = C / "amaron_finder.json"
    else:
        import web_groupb_exide as M
        f = C / "exide_finder.json"
    import time as _t
    class _T:   # polite but quicker than the 3 s used in round 2: 1.1 s between requests per host
        sleep = staticmethod(lambda x: _t.sleep(min(x, 1.1)))
        time = staticmethod(_t.time)
    M.time = _T
    M.CACHE_F = f
    M.cache = json.loads(f.read_text()) if f.exists() else {}
    M.collect()


def load(p):
    return [json.loads(l) for l in open(ROOT / p)]


def build():
    sys.argv = sys.argv[:1]
    import web_groupb_amaron as A
    import web_groupb_exide as E
    out = []
    # ---- Amaron
    fa = C / "amaron_finder.json"
    A.cache = json.loads(fa.read_text()) if fa.exists() else {}
    have = {r["part_number"]: r for r in load("research/amaron.jsonl")}
    r4 = {r["part_number"]: r for r in load("research/r4-amaron.jsonl")}
    prods = {}
    for key, items in A.cache.items():
        mk, mo, fu = key.split("|")
        for it in items:
            p = prods.setdefault(it["item_code"], {"it": it, "fit": []})
            p["fit"].append((mk, mo, fu))
    for code, p in prods.items():
        if code in have and have[code]["fitment"] and code in r4:
            continue
        it = p["it"]
        fit, raw = [], []
        for mk, mo, fu in sorted(set(p["fit"])):
            base = re.sub(r"\s*\(.*?\)", "", mo).strip()
            yf = re.search(r"From (\d{4})", mo); yt = re.search(r"Upto (\d{4})", mo)
            fit.append({"make": A.MAKE_LABEL.get(mk, mk.title()), "model": base, "year_from": int(yf.group(1)) if yf else None,
                        "year_to": int(yt.group(1)) if yt else None, "note": fu})
            raw.append(f"{mk.title()} {mo} ({fu})")
        if code in have and have[code]["fitment"]:
            continue
        specs = {"series": it["series"], "model_code": it["model"], "capacity_ah": it["ah"], "cca": it["cca"], "voltage": it["v"],
                 "dimensions_lxbxh_mm": it["dim"], "warranty_months": it["war"], "free_warranty_months": it["free"],
                 "prorata_warranty_months": it["pro"]}
        if code in r4 and r4[code]["specs"].get("terminal"):
            specs["terminal"] = r4[code]["specs"]["terminal"]
        out.append(dict(source="r5-amaron-finder", source_ref=A.PAGE + " (battery finder form)", source_type="web", brand="Amaron",
                        product_type="car battery", name_raw=f"Amaron {it['series']} {it['model']}", part_number=code,
                        alt_part_numbers=[], specs={k: v for k, v in specs.items() if v}, fitment=fit, fitment_raw=raw,
                        fits_all_cars=False, vehicle_segment="car", description_raw=None, image_urls=[], image_files=[],
                        confidence="high", notes="Car fitment from Amaron's battery finder for a code that had no fitment yet."))
    # ---- Exide
    fe = C / "exide_finder.json"
    E.cache = json.loads(fe.read_text()) if fe.exists() else {}
    have = {r["part_number"]: r for r in load("research/exide.jsonl")}
    r4 = {r["part_number"]: r for r in load("research/r4-exide.jsonl")}
    prods = {}
    for key, items in E.cache.items():
        if not items:
            continue
        mk, mo, fu = key.split("|")
        for it in items:
            p = prods.setdefault(it["code"], dict(it, fit=[]))
            p["fit"].append((mk, mo, fu))
    allv = {}
    for key in E.cache:
        mk_, mo_, fu_ = key.split("|")
        allv.setdefault((mk_, E.norm_model(mo_)), []).append(mo_)
    for code, p in prods.items():
        if code in have and have[code]["fitment"]:
            continue
        groups, raw = {}, []
        for mk, mo, fu in sorted(set(p["fit"])):
            raw.append(f"{E.LABEL.get(mk, mk)} {mo} ({fu})")
            groups.setdefault((mk, E.norm_model(mo), fu), []).append(mo)
        fit = [{"make": E.LABEL.get(mk, mk.title()), "model": E.pretty_model(allv.get((mk, nm), v)), "year_from": None, "year_to": None, "note": fu}
               for (mk, nm, fu), v in sorted(groups.items())]
        specs = {"series": p["series"], "warranty_months": p["warranty"]}
        if code in r4:
            for k in ("capacity_ah", "terminal", "cca", "dimensions_mm", "weight_kg"):
                if r4[code]["specs"].get(k):
                    specs[k] = r4[code]["specs"][k]
        out.append(dict(source="r5-exide-finder", source_ref=E.FORM + " (battery finder form)", source_type="web", brand="Exide",
                        product_type="car battery", name_raw=f"Exide {p['series']} {code}", part_number=code, alt_part_numbers=[],
                        specs={k: v for k, v in specs.items() if v}, fitment=fit, fitment_raw=raw, fits_all_cars=False,
                        vehicle_segment="car", description_raw=None, image_urls=[p["img"]] if p["img"] else [], image_files=[],
                        confidence="high", notes="Car fitment from Exide Care battery finder for a code that had no fitment yet."))
    with open(OUT, "w") as f:
        for r in out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(out), "records")


if __name__ == "__main__":
    a = sys.argv[1]
    if a == "crawl-amaron": crawl("amaron")
    elif a == "crawl-exide": crawl("exide")
    else: build()
