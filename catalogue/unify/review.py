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


def tell_apart(products: list[dict]) -> list[dict]:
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
