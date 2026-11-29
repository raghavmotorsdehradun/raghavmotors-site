"""load -> validate -> normalise -> dedupe/merge -> write out/."""
import csv
import json
import re
from collections import defaultdict
from pathlib import Path

from pydantic import ValidationError

from .dicts import Brands, Cars, Taxonomy
from .models import RawRecord
from .names import disambiguate
from .pipeline_paths import CATALOGUE
from .normalize import FOUR_WHEELER, Tools, identity_key, normalize
from .report import Report, render
from .textutil import cut, has_price_text, pn_key, price_key, slugify

CSV_COLUMNS = ["code", "name", "category", "subcategory", "brand", "part_number", "other_part_numbers", "fits",
               "fits_all_cars", "description", "stock", "featured", "show"]
RANK = {"high": 3, "medium": 2, "low": 1}


def default_files() -> list[Path]:
    return sorted(CATALOGUE.glob("raw/*.jsonl")) + sorted(CATALOGUE.glob("research/*.jsonl"))


# ------------------------------------------------------------------ loading
def price_problem(d: dict) -> str | None:
    """Reason string if the raw object carries a price-like field or a currency amount."""
    for k in d:
        if price_key(k):
            return f"price-like field '{k}'"
    for k in d.get("specs") or {}:
        if price_key(str(k)):
            return f"price-like spec '{k}'"
    texts = [("notes", d.get("notes")), ("description_raw", d.get("description_raw")), ("name_raw", d.get("name_raw"))]
    texts += [(f"specs.{k}", v) for k, v in (d.get("specs") or {}).items()]
    texts += [("fitment_raw", t) for t in (d.get("fitment_raw") or []) if isinstance(t, str)]
    for where, v in texts:
        if isinstance(v, (str, int, float)) and has_price_text(str(v)):
            return f"price or currency amount in {where}"
    return None


def load_records(files: list[Path], rep: Report) -> list[RawRecord]:
    out = []
    for f in files:
        rep.files.append(f.name)
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            src = f.stem
            try:
                d = json.loads(line)
                if not isinstance(d, dict):
                    raise ValueError("line is not a JSON object")
            except ValueError as e:
                rep.loaded[src] += 1
                rep.rejected.append(dict(file=f.name, line=n, reason=f"not valid JSON: {e}"[:200]))
                continue
            src = str(d.get("source") or f.stem)
            rep.loaded[src] += 1
            try:
                if (why := price_problem(d)):
                    raise ValueError(why)
                out.append(RawRecord.model_validate(d))
                rep.valid[src] += 1
            except ValidationError as e:
                msg = "; ".join(f"{'.'.join(map(str, x['loc']))}: {x['msg']}" for x in e.errors()[:3])
                rep.rejected.append(dict(file=f.name, line=n, reason=msg[:200]))
            except ValueError as e:
                rep.rejected.append(dict(file=f.name, line=n, reason=str(e)[:200]))
    return out


# ------------------------------------------------------------------ merge
def spec_sig(v: str) -> str:
    return re.sub(r"[^a-z0-9]", "", v.lower())


def merge(group: list[dict], key: str, rep: Report) -> dict:
    group = sorted(group, key=lambda n: (n["enrich_only"], -RANK[n["confidence"]], -len(n["specs"])))   # brochure-only records enrich, never lead
    best = group[0]
    specs, conflicts = {}, defaultdict(lambda: defaultdict(list))
    for n in group:
        for k, v in n["specs"].items():
            conflicts[k][v].append(n["src"]["source_ref"])
            specs.setdefault(k, v)
    for k, vals in conflicts.items():
        if len({spec_sig(v) for v in vals}) > 1:
            rep.conflicts.append(f"{key}: spec `{k}` " + " vs ".join(f"'{v}' ({', '.join(r)})" for v, r in vals.items()))
    cats = {(n["sub"].category, n["sub"].name) for n in group if n["sub"]}
    if len(cats) > 1:
        rep.conflicts.append(f"{key}: categories differ: {sorted(cats)}")
    fits, fseen = [], set()
    for n in group:
        for f in n["fitments"]:
            t = (f["make"], f["model"], f["year_from"], f["year_to"], f["note"])
            if t not in fseen:
                fseen.add(t); fits.append(dict(zip(("make", "model", "year_from", "year_to", "note"), t)))
    fits.sort(key=lambda f: (f["make"], f["model"] or "", f["year_from"] or 0))
    alts, aseen = [], {best["pn_key"]}
    for n in group:
        for a in n["alts"] + ([n["pn"]] if n["pn"] and n["pn_key"] != best["pn_key"] else []):
            if pn_key(a) not in aseen:
                aseen.add(pn_key(a)); alts.append(a)
    segs = {n["segment"] for n in group}
    four = segs & FOUR_WHEELER
    if four and segs - FOUR_WHEELER:
        rep.conflicts.append(f"{key}: sources disagree on vehicle segment {sorted(segs)}")
    segment = sorted(four)[0] if four else sorted(segs)[0]
    sub = next((n["sub"] for n in group if n["sub"]), None)
    uniq = lambda xs: list(dict.fromkeys(xs))
    return dict(
        key=key, slug="", name=best["name"], name_hint=best["hint"], brand=best["brand"], genuine=best["genuine"],
        category=sub.category if sub else None, subcategory=sub.name if sub else None,
        part_number=best["pn"], part_number_key=best["pn_key"] or None, alt_part_numbers=alts, specs=specs,
        fitments=fits, fitment_unmatched=uniq(u for n in group for u in n["fit_unmatched"]),
        fits_all_cars=any(n["fits_all"] for n in group),
        description=next((n["desc"] for n in group if n["desc"]), None),
        image_urls=uniq(u for n in group for u in n["image_urls"]),
        image_files=uniq(u for n in group for u in n["image_files"]),
        vehicle_segment=segment, confidence=best["confidence"],
        product_type_raw=uniq(n["product_type"] for n in group if n["product_type"]),
        name_raw=uniq(n["name_raw"] for n in group if n["name_raw"]),
        sources=uniq_dicts(n["src"] for n in group), import_=True, not_imported_reason=None,
        nocar=best["nocar"] if all(n["nocar"] for n in group) else None, brochure_only=all(n["enrich_only"] for n in group))


def uniq_dicts(ds):
    seen, out = set(), []
    for d in ds:
        t = tuple(sorted(d.items()))
        if t not in seen:
            seen.add(t); out.append(d)
    return out


# ------------------------------------------------------------------ CSV
def fmt_fit(f: dict) -> str:
    s = " ".join(x for x in (f["make"], f["model"]) if x)
    yf, yt, note = f["year_from"], f["year_to"], f["note"]
    if yf and yt:
        s += f" {yf}" if yf == yt else f" {yf}-{yt}"
    elif yf:
        s += f" {yf}+"
    elif yt:
        note = f"up to {yt}" + (f", {note}" if note else "")
    return s + (f" ({note})" if note else "")


def csv_row(p: dict, rep: Report) -> dict:
    if len(p["part_number"] or "") > 40:
        rep.limits.append(f"{p['key']}: part number over 40 chars, cut")
    if len(p["alt_part_numbers"]) > 10:
        rep.limits.append(f"{p['key']}: {len(p['alt_part_numbers'])} other part numbers, first 10 written")
    return {"code": "", "name": cut(p["name"], 120), "category": p["category"], "subcategory": p["subcategory"],
            "brand": p["brand"] or "", "part_number": (p["part_number"] or "")[:40],
            "other_part_numbers": "; ".join(p["alt_part_numbers"][:10]),
            "fits": "; ".join(fmt_fit(f) for f in p["fitments"]),
            "fits_all_cars": "yes" if p["fits_all_cars"] else "no",
            "description": p["description"] or "", "stock": "on order", "featured": "no", "show": "yes"}


# ------------------------------------------------------------------ run
def run(files: list[Path] | None = None, out_dir: Path | None = None, dict_dir: Path | None = None) -> Report:
    files = default_files() if files is None else files
    out_dir = out_dir or CATALOGUE / "out"
    out_dir.mkdir(parents=True, exist_ok=True)
    rep = Report()
    tools = Tools(Brands(dict_dir), Cars(dict_dir), Taxonomy(dict_dir), rep)
    groups: dict[str, list[dict]] = defaultdict(list)
    for raw in load_records(files, rep):
        n = normalize(raw, tools)
        groups[identity_key(n)].append(n)
    products, used_slugs = [], set()
    for key in sorted(groups):
        p = merge(groups[key], key, rep)
        base = slugify(f"{p['name']} {p['part_number'] or ''}")[:80].strip("-") or key
        slug, i = base, 2
        while slug in used_slugs:
            slug, i = f"{base}-{i}", i + 1
        used_slugs.add(slug)
        p["slug"] = slug
        if p["vehicle_segment"] not in FOUR_WHEELER:
            p["import_"], p["not_imported_reason"] = False, f"segment {p['vehicle_segment']}"
            rep.excluded_segment[p["vehicle_segment"]] += 1
        elif p["nocar"]:
            p["import_"], p["not_imported_reason"] = False, "excluded: not a car product"
            rep.excluded_nocar[p["nocar"]] += 1
        elif p["brochure_only"]:
            p["import_"], p["not_imported_reason"] = False, "brochure only: article not on an India price list"
            rep.brochure_only.append(key)
        elif not p["category"]:
            p["import_"], p["not_imported_reason"] = False, "no category matched"
            rep.not_in_csv.append(f"{key}: no category ({', '.join(p['product_type_raw']) or p['name']})")
        for f in p["image_files"]:
            if not (CATALOGUE / f).exists():
                rep.missing_images.append(f"{key}: {f}")
        products.append(p)
    rep.duplicate_names = disambiguate([p for p in products if p["import_"]])
    with (out_dir / "products.jsonl").open("w", encoding="utf-8") as fh:
        for p in products:
            d = {("import" if k == "import_" else k): v for k, v in p.items()}
            fh.write(json.dumps(d, ensure_ascii=False) + "\n")
    rows = [csv_row(p, rep) for p in products if p["import_"]]
    with (out_dir / "import.csv").open("w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=CSV_COLUMNS)
        w.writeheader()
        w.writerows(rows)
    rep.csv_rows = len(rows)
    rep.products = [{**{("import" if k == "import_" else k): v for k, v in p.items()}} for p in products]
    (out_dir / "report.md").write_text(render(rep), encoding="utf-8")
    return rep
