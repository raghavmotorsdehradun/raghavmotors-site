"""Make customer-facing names distinct. Runs after the merge, on importable products only.

When two products share a name, add the most distinguishing fact, one level at a time, and only a fact that
actually differs inside the group: series/model is already in the name; then spec facts (Ah, JIS size, terminal,
bulb type, wattage, ...), then the main fitment ("for Maruti Suzuki Swift, Dzire"), then its years and note.
The part number is never added."""
import re
from collections import defaultdict

from .textutil import compact, cut

# (spec key, how to show it). First match wins at its level; each key is its own level.
SPEC_FACTS = [
    ("capacity_ah", lambda v: f"{v}Ah"), ("jis_size", str), ("din_size", str),
    ("warranty_months", lambda v: f"{v}-month warranty"),
    ("terminal", lambda v: {"L": "Left terminal", "R": "Right terminal", "L/R": "Left or right terminal"}.get(v.upper(), f"{v} terminal")),
    ("bulb_type", str), ("wattage", lambda v: v if re.search(r"[A-Za-z]", v) else f"{v}W"), ("voltage", lambda v: v if re.search(r"[A-Za-z]", v) else f"{v}V"),
    ("nominal_wattage", str), ("lamp_base", lambda v: f"{v} base"), ("colour", str), ("cap", lambda v: f"{v} cap"), ("motor", lambda v: v.lower().replace("w/o", "without")),
    ("fuel_type", str.capitalize), ("label_variant", str), ("viscosity", str), ("pack_size", str),
    ("api", lambda v: v if v.upper().startswith("API") else f"API {v}"), ("acea", lambda v: v if v.upper().startswith("ACEA") else f"ACEA {v}"),
    ("kit_type", str), ("size", str), ("power_input", str), ("diameter", str),
    ("dimensions_mm", lambda v: f"{v} mm"), ("media", str),
]


def _spec_level(key, fmt):
    def level(p):
        v = p["specs"].get(key)
        if not v:
            return None
        text = fmt(v)
        return text if compact(text) not in compact(p["name"]) else None
    return level


def _hint(p) -> str | None:
    """The clean part of the printed name, minus words the name already has."""
    have = {compact(w) for w in p["name"].replace(",", " ").split()}
    words = [w for w in (p.get("name_hint") or "").split() if compact(w) not in have]
    return " ".join(words) or None


def _fit_models(p) -> str | None:
    if p["fits_all_cars"] or not p["fitments"]:
        return None
    make = p["fitments"][0]["make"]
    models = list(dict.fromkeys(f["model"] for f in p["fitments"] if f["make"] == make and f["model"]))[:3]
    return "for " + " ".join(filter(None, [make, ", ".join(models)]))


def _fit_years(p) -> str | None:
    if p["fits_all_cars"] or not p["fitments"]:
        return None
    f = p["fitments"][0]
    yrs = (f"{f['year_from']}-{f['year_to']}" if f["year_to"] and f["year_to"] != f["year_from"] else
           f"{f['year_from']}+" if f["year_from"] and not f["year_to"] else str(f["year_from"] or ""))
    bits = [b for b in (yrs, f["note"]) if b]
    return "(" + ", ".join(bits) + ")" if bits else None


def disambiguate(products: list[dict]) -> list[str]:
    """Edits p['name'] in place. Returns 'name xN' strings for names that are still shared."""
    levels = [(_hint, ", ")] + [(_spec_level(k, f), ", ") for k, f in SPEC_FACTS] + [(_fit_models, " "), (_fit_years, " ")]
    for fn, sep in levels:
        groups = defaultdict(list)
        for p in products:
            groups[p["name"]].append(p)
        for members in groups.values():
            if len(members) < 2:
                continue
            extras = [fn(p) for p in members]
            if len(set(extras)) < 2:
                continue                              # this fact does not tell them apart
            for p, e in zip(members, extras):
                if e:
                    p["name"] = cut(f"{p['name']}{sep}{e}", 120)
    counts = defaultdict(int)
    for p in products:
        counts[p["name"]] += 1
    return [f"{n} x{c}" for n, c in sorted(counts.items(), key=lambda kv: -kv[1]) if c > 1]
