"""Hand-checked corrections to the catalogue, and the pass that keeps look-alike products apart.

Corrections live in catalogue/unify/review/*.jsonl, one file per product family, one JSON object per line:

    {"key": "<stage-1 key>",                      # required: the product's key in out/products.jsonl
     "specs": {"capacity": "35 Ah", "terminal": null},   # set (or with null remove) site spec fields
     "title": "Amaron Black Car Battery 35Ah",    # replace the customer title outright (rare)
     "tag": "Right positive",                     # short qualifier added to the title: "<title>, <tag>"
     "fits": [["Maruti Suzuki", "Swift", 2012, null, "Petrol"]],   # replace the car links
     "merge_into": "<other key>",                 # same part listed twice: drop this one, its link goes to the other
     "side": "Left",                              # Left/Right from the maker's text: pairs it with its other side as one product
     "category": ["Lighting", "Fog Lamps"],       # move to another category/subcategory (names from taxonomy.yaml)
     "drop": "reason",                            # not a car part / not sold / bad row
     "source": "https://maker.example/page",      # where the fact was checked (required for specs, fits, merge)
     "note": "free text"}

Only facts checked against the maker's own catalogue or site go in (nothing guessed). Lines starting with
"//" and blank lines are ignored. A key may appear in only one file.

tell_apart() runs after the titles are built: when several products still share one title, it adds the first
spec that differs between them (terminal side, capacity, position, size ...) to each title, so a customer can
see the difference in a list. Groups that still look the same (only the part number differs) are written to
out/look-alikes.md for the next review.
"""
from __future__ import annotations

import json
import os
import re
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
REVIEW_DIR = HERE / "review"

FIELDS = {"key", "specs", "title", "tag", "fits", "merge_into", "drop", "source", "note", "confidence", "side", "category"}


def load() -> dict[str, dict]:
    out: dict[str, dict] = {}
    where: dict[str, str] = {}
    if not REVIEW_DIR.exists():
        return out
    only = {x.strip() for x in os.environ.get("REVIEW_FILES", "").split(",") if x.strip()}
    for f in sorted(REVIEW_DIR.glob("*.jsonl")):
        if f.stem == "image-holds":          # photo holds, read by export_site.py
            continue
        if only and f.stem not in only:      # REVIEW_FILES=brakes,belts builds with those files only
            continue
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            line = line.strip()
            if not line or line.startswith("//"):
                continue
            try:
                r = json.loads(line)
            except json.JSONDecodeError as e:
                raise SystemExit(f"{f.name}:{n}: bad JSON ({e})")
            k = r.get("key")
            if not k:
                raise SystemExit(f"{f.name}:{n}: no key")
            extra = set(r) - FIELDS
            if extra:
                raise SystemExit(f"{f.name}:{n}: unknown fields {sorted(extra)}")
            if k in out:
                if where[k] != f.name:
                    raise SystemExit(f"{f.name}:{n}: key {k} is also in {where[k]}")
                # same file: later lines add to earlier ones
                prev = out[k]
                specs = {**(prev.get("specs") or {}), **(r.get("specs") or {})}
                prev.update(r)
                if specs:
                    prev["specs"] = specs
                continue
            out[k] = r
            where[k] = f.name
    return out


def apply_specs(specs: dict, r: dict | None) -> dict:
    if not r or not r.get("specs"):
        return specs
    s = dict(specs)
    for k, v in r["specs"].items():
        if v is None or v == "":
            s.pop(k, None)
        else:
            s[k] = str(v)
    return s


# --------------------------------------------------------------------------- telling look-alikes apart

# Spec fields that tell two otherwise identical products apart, most useful to a buyer first.
TELL = ["terminal", "capacity", "model", "position", "side", "engine", "for_engines", "engine_size", "version", "transmission", "seats", "type",
        "size", "length", "teeth", "width", "ribs", "plug_type", "bulb_type", "power", "technology", "colour", "material",
        "pieces", "battery_size", "range", "dimensions", "warranty"]

TERMINAL_TAG = {"Left": "Left positive", "Right": "Right positive"}


def _short(key: str, v: str) -> str:
    v = str(v).strip()
    if key == "terminal":
        return TERMINAL_TAG.get(v, v)
    if key == "capacity":
        return v.replace(" ", "")
    if key == "warranty":
        m = re.match(r"(\d+)\s*months?", v)
        return f"{m.group(1)}-month warranty" if m else v
    if key == "teeth":
        return f"{v} teeth" if v.isdigit() else v
    if key == "ribs":
        return f"{v} ribs" if v.isdigit() else v
    if key == "width":
        return f"{v} wide"
    return v


# Phase 2 (QA 2026-12-07): when specs cannot tell look-alikes apart, use the words that differ in the maker's own
# product line (e.g. KK "Tail Lamp Assy. Maruti Swift Type IV LED" vs "... Swift N/M"). Abbreviations are expanded,
# car names, part numbers and words every look-alike shares are left out. Nothing is invented: only printed words.
ABBR = {
    "N/M": "New Model", "NM": "New Model", "O/M": "Old Model", "OM": "Old Model", "LH": "Left", "RH": "Right",
    "L/H": "Left", "R/H": "Right", "FR": "Front", "FRT": "Front", "RR": "Rear", "BK": "Black", "BLK": "Black",
    "CRM": "Chrome", "CHR": "Chrome", "WT": "With", "W/O": "Without", "WO": "Without", "MTR": "Motor",
    "HV": "High Variant", "LV": "Low Variant", "T-I": "Type 1", "T-II": "Type 2", "T-III": "Type 3", "T-IV": "Type 4",
    "T1": "Type 1", "T2": "Type 2", "T3": "Type 3", "T4": "Type 4", "T-1": "Type 1", "T-2": "Type 2", "T-3": "Type 3",
    "T-4": "Type 4", "I": "1", "II": "2", "III": "3", "IV": "4", "V": "5", "DSL": "Diesel", "PTRL": "Petrol",
    "YLW": "Yellow", "YEL": "Yellow", "WHT": "White", "SMK": "Smoked", "REFR": "Refresh", "VRNT": "Variant",
    "BLB": "Bulb", "CONCTR": "Connector", "WIRE": "Wire", "OS": "Oversize", "1ST": "1st", "2ND": "2nd",
    "GEN": "Gen", "SPRT": "Sport", "ASSY": "", "ASSY.": "", "ASSEMBLY": "", "UNIT": "", "AND": "", "&": "",
}
STOP = {"FOR", "CAR", "CARS", "THE", "WITH", "OF", "A", "TO", "UNIVERSAL", "ALL", "WHEELER", "4", "LAMP", "LIGHT",
        "HEAD", "TAIL", "FOG", "PARKING", "INDICATOR", "SIDE", "FRONT", "REAR", "BRAKE", "PAD", "PADS", "DISC", "DISCS",
        "FILTER", "AIR", "CABIN", "OIL", "BUSH", "KIT", "MOUNT", "STRUT", "SPRING", "GAS", "ARM", "CONTROL", "TRACK",
        "SHOCK", "ABSORBER", "SA", "HORN", "BULB", "COMB", "COMBINATION", "MASTER", "CYLINDER", "BOOSTER", "TMC", "CMC",
        "HOSE", "MAKE", "MODEL"}


ROMAN = {"I": "1", "II": "2", "III": "3", "IV": "4", "V": "5", "VI": "6"}
# Only these printed words may become a title tag (anything else in the maker's line is ignored).
VOCAB = {
    "N/M": "New Model", "NM": "New Model", "NEW": "New Model", "O/M": "Old Model", "OM": "Old Model", "OLD": "Old Model",
    "LED": "LED", "DRL": "DRL", "PROJECTOR": "Projector", "HALOGEN": "Halogen", "XENON": "Xenon",
    "BK": "Black", "BLK": "Black", "BLACK": "Black", "CRM": "Chrome", "CHROME": "Chrome", "SMOKED": "Smoked", "SMK": "Smoked",
    "WHITE": "White", "WHT": "White", "YELLOW": "Yellow", "YLW": "Yellow", "YEL": "Yellow", "RED": "Red", "CLEAR": "Clear",
    "AMBER": "Amber", "GREY": "Grey", "SILVER": "Silver",
    "HV": "High Variant", "LV": "Low Variant", "TOP": "Top Variant", "BASE": "Base Variant",
    "DIESEL": "Diesel", "DSL": "Diesel", "PETROL": "Petrol", "PTRL": "Petrol", "CNG": "CNG", "LPG": "LPG", "EV": "EV",
    "SPORT": "Sport", "SPRT": "Sport", "REFRESH": "Refresh", "REFR": "Refresh", "FACELIFT": "Facelift", "ABS": "ABS",
    "BS4": "BS4", "BS-IV": "BS4", "BS6": "BS6", "BS-VI": "BS6", "BS-6": "BS6", "4WD": "4WD", "2WD": "2WD", "AT": "Automatic",
    "AMT": "AMT", "TURBO": "Turbo", "HOLDER": "Holder", "GLASS": "Glass", "ROOF": "Roof", "CORNER": "Corner",
    "GLX": "GLX", "GLS": "GLS", "VXI": "VXi", "LXI": "LXi", "ZXI": "ZXi", "ELITE": "Elite", "ACTIVE": "Active",
    "OVERSIZE": "Oversize", "OS": "Oversize", "WOODEN": "Wooden", "PU": "PU", "TWIN": "Twin", "POT": "Pot",
    "VENTILATED": "Ventilated", "SOLID": "Solid", "EPK": "Elastic", "DPK": "Double-sided",
    "MOTOR": "Motor", "MTR": "Motor", "WIRE": "Wire", "BULB": "Bulb", "BLB": "Bulb", "CONNECTOR": "Connector", "CONCTR": "Connector",
    "WITH": "With", "WT": "With", "W/": "With", "W/O": "Without", "WITHOUT": "Without",
}


def _words(raw: str, drop: set[str]) -> list[str]:
    t = raw.upper()
    t = re.sub(r"\bTYPE[\s.-]*([IVX]+|\d)\b", lambda m: f" TYPE{ROMAN.get(m.group(1), m.group(1))} ", t)
    t = re.sub(r"\bT[-\s]?([IVX]+|[1-6])\b", lambda m: f" TYPE{ROMAN.get(m.group(1), m.group(1))} ", t)
    t = re.sub(r"\b(1ST|2ND|3RD|4TH|5TH|6TH)\s*GEN\b", lambda m: f" GEN{m.group(1)} ", t)
    t = re.sub(r"[(),;:+]", " ", t)
    out = []
    for w in t.split():
        w = w.strip(".-")
        if not w or w in drop:
            continue
        m = re.fullmatch(r"TYPE(\d)", w)
        g = re.fullmatch(r"GEN(\d)(ST|ND|RD|TH)", w)
        if m:
            out.append(f"Type {m.group(1)}")
        elif g:
            out.append(f"{g.group(1)}{g.group(2).lower()} Gen")
        elif re.fullmatch(r"(19[89]\d|20[0-3]\d)", w):
            out.append(w)
        elif w in VOCAB:
            out.append(VOCAB[w])
    # "With"/"Without" only make sense before something; a fitting word only after "With"/"Without"
    res = []
    for i, w in enumerate(out):
        if w in ("With", "Without") and (i + 1 >= len(out) or out[i + 1] in ("With", "Without")):
            continue
        if w in ("Motor", "Wire", "Bulb", "Connector") and (not res or res[-1] not in ("With", "Without", "Bulb")):
            continue
        if res and w == res[-1]:
            continue
        res.append(w)
    return res


def _raw_tags(ps: list[dict], cars) -> list[str]:
    """One short tag per product from the words only it has in the maker's line, or '' when none."""
    drop: set[str] = set()
    for p in ps:
        drop |= {w.upper() for w in re.split(r"[\s,]+", p["name"]) if w}
        drop |= {p["brand"].upper(), *p["brand"].upper().split()}
        for pn in [p.get("part_number")] + [v.get("part_number") for v in p.get("variants") or []]:
            if pn:
                drop |= {pn.upper(), re.sub(r"[^A-Z0-9]", "", pn.upper())}
        for f in p.get("fits") or []:
            drop |= {w.upper() for w in re.split(r"[\s-]+", f"{f[0]} {f[1] or ''}") if w}
            if cars is not None:
                mo = cars.get(f[0], f[1]) if f[1] else None
                for a in (mo.aliases if mo else []):
                    drop |= {w.upper() for w in re.split(r"[\s-]+", a) if w}
        drop |= {"MARUTI", "SUZUKI", "MAHINDRA", "M&M", "MM", "TATA", "TM", "MS", "HYUNDAI", "HY", "TOYOTA", "TY", "HONDA",
                 "FORD", "CHEVROLET", "GM", "RENAULT", "NISSAN", "SKODA", "VW", "KIA", "MG", "FIAT", "DT", "MT", "MB"}
    per = []
    for p in ps:
        ws: list[str] = []
        for raw in p.get("_raw") or []:
            for w in _words(raw, drop):
                if w not in ws:
                    ws.append(w)
        per.append(ws)
    common = set(per[0]).intersection(*map(set, per[1:])) if per else set()
    tags = []
    for ws in per:
        title_l = ps[0]["name"].lower()
        own = [w for w in ws if w not in common and w.lower() not in title_l]
        if any(x in title_l for x in ("motor", "wire")):
            own = [w for w in own if w not in ("With", "Without", "Motor", "Wire")]
        if own and own[-1] in ("With", "Without"):
            own = own[:-1]
        tag = " ".join(own).replace("New Old", "").strip()
        tags.append(tag[:40].strip() if 0 < len(own) <= 5 else "")
    return tags


def tell_apart(products: list[dict], cars=None) -> list[dict]:
    """Add a differing spec to titles that several products share. Returns groups still alike (for the report)."""
    by_name: dict[str, list[dict]] = defaultdict(list)
    for p in products:
        by_name[p["name"]].append(p)
    alike = []
    for name, ps in by_name.items():
        if len(ps) < 2:
            continue
        added = [[] for _ in ps]
        rest = list(range(len(ps)))
        for key in TELL:
            vals = [(ps[i].get("specs") or {}).get(key) for i in rest]
            if len(set(vals)) < 2:
                continue
            if any(v is not None and _short(key, v).lower() in name.lower() for v in vals):
                continue
            for i in rest:
                v = (ps[i].get("specs") or {}).get(key)
                if v is not None:
                    added[i].append(_short(key, v))
            # keep going only for products still sharing title + tags
            sig = Counter(tuple(added[i]) for i in rest)
            rest = [i for i in rest if sig[tuple(added[i])] > 1]
            if len(rest) < 2:
                break
        for i, p in enumerate(ps):
            if added[i]:
                p["name"] = f"{name}, {', '.join(added[i])}"
        # phase 2: still the same title and the same cars -> the maker's own differing words
        still = defaultdict(list)
        for p in ps:
            still[(p["name"], json.dumps(p["fits"]))].append(p)
        for (n2, _), same in still.items():
            if len(same) < 2 or not any(p.get("_raw") for p in same):
                continue
            tags = _raw_tags(same, cars)
            if len({t for t in tags}) < 2:
                continue
            for p, t in zip(same, tags):
                if t:
                    p["name"] = f"{n2}, {t}"
        # what is left: same title and the same specs
        left = defaultdict(list)
        for p in ps:
            left[p["name"]].append(p)
        for n2, same in left.items():
            if len(same) > 1:
                fsig = {json.dumps(p["fits"]) for p in same}
                alike.append({"name": n2, "products": same, "fits_differ": len(fsig) == len(same)})
    return alike


def report(alike: list[dict], path: Path) -> None:
    rows = ["# Look-alike products", "",
            "Products that still share one title and the same specs. Where the car list differs, the list tiles",
            "tell them apart by \"Fits ...\". The rest differ only by part number: they need a maker's spec",
            "(catalogue/unify/review/*.jsonl) or are the same part listed twice (merge_into).", ""]
    same_fit = [a for a in alike if not a["fits_differ"]]
    rows.append(f"- Groups: {len(alike)} ({sum(len(a['products']) for a in alike)} products)")
    rows.append(f"- Groups where the car list is also the same: {len(same_fit)} ({sum(len(a['products']) for a in same_fit)} products)")
    rows.append("")
    by_fam = Counter()
    for a in same_fit:
        p = a["products"][0]
        by_fam[(p["brand"], p["subcategory"])] += len(a["products"])
    rows += ["| brand | subcategory | products alike, same cars |", "|---|---|---|"]
    rows += [f"| {b} | {s} | {n} |" for (b, s), n in by_fam.most_common()]
    rows += ["", "## Groups (same cars)", ""]
    for a in sorted(same_fit, key=lambda a: (a["products"][0]["brand"], a["name"])):
        pns = ", ".join(str(p["part_number"] or p["id"]) for p in a["products"][:12])
        rows.append(f"- {a['name']}: {pns}")
    path.write_text("\n".join(rows) + "\n", encoding="utf-8")


# --------------------------------------------------------------------------- old links keep working

def update_redirects(old_slugs: dict[str, str], products: list[dict], keymap: dict, path: Path) -> int:
    """old_slugs: product id -> slug before this build. Adds old -> new slug for every page that moved or merged."""
    new_by_id = {}
    for p in products:
        new_by_id[p["id"]] = p["slug"]
        for v in p.get("variants") or []:
            new_by_id.setdefault(v["key"], p["slug"])
    live = {p["slug"] for p in products}
    red = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    added = 0
    for pid, old in old_slugs.items():
        new = new_by_id.get(pid)
        if not new:
            m = keymap.get(pid) or {}
            tgt = m.get("product_id")
            new = new_by_id.get(tgt) if tgt else None
        if new and new != old and old not in live:
            if red.get(old) != new:
                red[old] = new
                added += 1
    # follow chains and drop entries that now point at nothing or shadow a live page
    for k in list(red):
        if k in live:
            del red[k]
            continue
        seen = {k}
        t = red[k]
        while t in red and t not in seen:
            seen.add(t)
            t = red[t]
        red[k] = t
        if t not in live:
            del red[k]
    path.write_text(json.dumps(dict(sorted(red.items())), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return added
