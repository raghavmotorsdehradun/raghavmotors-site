"""RawRecord -> normalised intermediate dict (one per raw record, before dedupe)."""
import re
from dataclasses import dataclass, field

from .dicts import Brands, Cars, Sub, Taxonomy
from .fitment import parse_fitment_text
from .report import Report
from .textutil import (compact, cut, norm_capacity, norm_pack, norm_viscosity, pn_key, short_hash, slugify,
                       smart_title, stem_words)

FOUR_WHEELER = {"car", "suv", "lcv", "unknown"}
FORBIDDEN = re.compile(r"\bcounters?\b|\bsourc(?:e|ed|es|ing)\b|\border(?:ed)? in\b|\bdistributors?\b|\bvendors?\b|"
                       r"\bnot on the shelf\b|\bwe(?:'ll| will) get\b", re.I)
POSITIONS = {"front": "Front", "rear": "Rear", "left": "Left", "right": "Right"}
SERIES_KEYS = ("series", "product_line", "line", "range")
DETAIL_KEYS = ("bulb_type", "detail", "grade", "jis_size", "size")
FUEL_WORDS = {"petrol", "diesel", "cng", "lpg", "cap", "type"}
JUNK_WORDS = {"set", "pair", "pcs", "pc", "kit", "of", "ltr", "ltrs", "litre", "litres", "liter", "ml", "l", "pack",
              "genuine", "original", "new"}


@dataclass
class Tools:
    brands: Brands
    cars: Cars
    tax: Taxonomy
    rep: Report = field(default_factory=Report)


def canon_specs(specs: dict[str, str]) -> dict[str, str]:
    out = {}
    for k, v in specs.items():
        k = re.sub(r"[^a-z0-9]+", "_", k.lower()).strip("_")
        if k.startswith("viscosity") or k == "grade_sae":
            v = norm_viscosity(v)
        elif k in ("pack_size", "pack", "volume", "quantity_l"):
            k, v = "pack_size", norm_pack(v)
        elif k in ("capacity_ah", "capacity", "ah"):
            k, v = "capacity_ah", re.sub(r"\D*(\d+(?:\.\d+)?).*", r"\1", v)
        out[k] = re.sub(r"\s+", " ", v).strip()
    return out


def first(d: dict, keys) -> str | None:
    return next((d[k] for k in keys if d.get(k)), None)


def render(template: str, vals: dict[str, str | None]) -> str:
    def opt(m):
        fields = re.findall(r"\{(\w+)\}", m.group(1))
        return m.group(1) if all(vals.get(f) for f in fields) else ""
    t = re.sub(r"\[([^\]]*)\]", opt, template)
    t = re.sub(r"\{(\w+)\}", lambda m: vals.get(m.group(1)) or "", t)
    return re.sub(r"\s+", " ", t).replace(" ,", ",").strip(" ,")


def find_position(name_raw: str | None, specs: dict) -> str | None:
    p = (specs.get("position") or "").lower()
    if p in POSITIONS:
        return POSITIONS[p]
    m = re.search(r"\b(front|rear)\b", (name_raw or ""), re.I)
    if m:
        return POSITIONS[m.group(1).lower()]
    m = re.search(r"\b(lh|rh)\b", (name_raw or ""), re.I)
    return {"lh": "Left", "rh": "Right"}[m.group(1).lower()] if m else None


def derive_series(name: str, brand, pnkeys: set[str], kw: str | None, vals: dict, tools: Tools) -> str | None:
    """Product line from the printed name, only when it is short and clean (else None).
    A sub with an empty noun ("use the printed name") keeps all its words, up to 8."""
    name = re.split(r"\bfor\b", name, flags=re.I)[0]
    for k in pnkeys:       # remove part numbers however the spaces and dashes were printed
        if len(k) >= 3:
            name = re.sub(r"(?<![A-Za-z0-9])" + r"[\s\-./]*".join(map(re.escape, k)) + r"(?![A-Za-z0-9])", " ", name, flags=re.I)
    keep_all = not vals.get("noun")
    drop_words = set() if keep_all else set(stem_words(" ".join(filter(None, [kw, vals.get("noun")]))).split())
    brand_words = set()
    if brand:
        for a in [brand.name, *brand.aliases]:
            brand_words |= {compact(w) for w in a.split()}
    keep = []
    for w in name.split():
        w = w.strip("-,()")
        c = compact(w)
        if not c or c in brand_words or c.upper() in pnkeys or c in JUNK_WORDS or c in POSITIONS or c in ("lh", "rh"):
            continue
        if stem_words(w) in drop_words or c == compact(vals.get("viscosity") or "~") or c == compact(vals.get("capacity") or "~"):
            continue
        if re.fullmatch(r"\d+(?:\.\d+)?(?:l|ltr|ml|kg|g|ah|pcs)?|\d+x\d+(?:l|ml)?", c):
            continue
        if w.isupper() and len(w) > 3 and re.fullmatch(r"[A-Z]+", w) and re.search("[AEIOUY]", w):
            w = w.capitalize()      # de-shout words like INDUSTRIAL, keep GTX / MP3
        keep.append(w)
    oil = bool(vals.get("viscosity"))
    if not 1 <= len(keep) <= (8 if keep_all else 4 if oil else 3):
        return None
    if not keep_all:   # strict: no punctuation, fuel words or car names (oils may carry "ECO" etc.)
        for w in keep:
            if not re.fullmatch(r"[A-Za-z0-9+\-']+", w) or (not oil and c_is_car(w, tools)):
                return None
    return " ".join(keep)


def c_is_car(w: str, tools: Tools) -> bool:
    return w.lower() in FUEL_WORDS or bool(tools.cars.scan([w.lower()]))


def build_name(raw, brand, sub: Sub | None, kw, specs, pnkeys, tools: Tools) -> str:
    name_clean = smart_title(raw.name_raw or "")
    vals = {"brand": brand.name if brand else None, "noun": sub.noun if sub else None,
            "viscosity": specs.get("viscosity"), "pack_size": specs.get("pack_size"),
            "capacity": f"{specs['capacity_ah']}Ah" if specs.get("capacity_ah") else None,
            "position": find_position(raw.name_raw, specs), "detail": first(specs, DETAIL_KEYS)}
    series = first(specs, SERIES_KEYS)
    series = smart_title(series) if series else derive_series(name_clean, brand, pnkeys, kw, vals, tools)
    if series and vals["noun"]:
        series = re.sub(re.escape(vals["noun"]), "", series, flags=re.I).strip()
    vals["series"] = series
    if sub:
        name = render(sub.template, vals)
    else:   # no category: keep the cleaned printed name, with the brand in front
        name = name_clean
        if brand and compact(brand.name) not in compact(name):
            name = f"{brand.name} {name}"
    return cut(name or (raw.part_number or ""), 120)


def clean_description(text: str | None, rep: Report, ref: str) -> str | None:
    if not text:
        return None
    text = re.sub(r"\s+", " ", text).strip()
    if FORBIDDEN.search(text):
        rep.text_scrubbed.append(f"{ref}: description dropped (sourcing / vendor wording)")
        return None
    if len(text) > 600:
        text = cut(text, 600)
    return text


def fitments_for(raw, tools: Tools) -> tuple[list[dict], list[str]]:
    """Structured fitment first; free text too when there is none or part of it did not resolve.
    Report noise (leftovers, unmatched text) is only collected for four-wheeler records."""
    items, unmatched, rep = [], [], tools.rep
    track = raw.vehicle_segment in FOUR_WHEELER

    def note(left, amb):
        if track:
            rep.leftover_fitment.update(left)
            rep.ambiguous_fitment.update(amb)

    structured_ok = bool(raw.fitment)
    for f in raw.fitment:
        text = " ".join(x for x in (f.make, f.model) if x)
        found, left, amb, _ = parse_fitment_text(text, tools.cars)
        if not found:
            structured_ok = False
            unmatched.append(" ".join(x for x in (text, str(f.year_from or ""), str(f.note or "")) if x).strip())
            continue
        for it in found:
            if f.year_from or f.year_to:
                it["year_from"], it["year_to"] = f.year_from, f.year_to
            if f.note:
                it["note"] = f.note
        items += found
        note(left, amb)
    if not structured_ok:
        for t in raw.fitment_raw:
            found, left, amb, unm = parse_fitment_text(t, tools.cars)
            items += found
            unmatched += unm
            note(left, amb)
    if track:
        for u in unmatched:
            rep.unmatched_fitment.setdefault(u, raw.source_ref)
    return items, unmatched


def normalize(raw, tools: Tools) -> dict:
    rep = tools.rep
    brand = tools.brands.match(raw.brand)
    if not brand and not raw.brand and raw.name_raw:
        brand = tools.brands.match(" ".join(raw.name_raw.split()[:2])) or tools.brands.match(raw.name_raw.split()[0])
    if not brand:
        rep.unmatched_brands[raw.brand or "(blank)"] += 1
    brand_name = brand.name if brand else (smart_title(raw.brand) if raw.brand else None)
    hit = tools.tax.classify(raw.product_type, raw.name_raw)
    sub, kw = hit if hit else (None, None)
    if not sub:
        rep.unmatched_categories[raw.product_type or raw.name_raw or "(blank)"] += 1
    specs = canon_specs(raw.specs)
    pn = raw.part_number
    pk = pn_key(pn)
    alts, seen = [], {pk}
    for a in raw.alt_part_numbers:
        if pn_key(a) and pn_key(a) not in seen:
            seen.add(pn_key(a)); alts.append(a.strip())
    fits, unmatched = fitments_for(raw, tools)
    ref = f"{raw.source_ref}"
    name = build_name(raw, brand, sub, kw, specs, seen, tools)
    if FORBIDDEN.search(name):
        rep.text_scrubbed.append(f"{ref}: name contains sourcing / vendor wording: {name}")
    return dict(brand=brand_name, brand_known=bool(brand), genuine=bool(brand and brand.genuine), sub=sub, pn=pn, pn_key=pk,
                alts=alts, name=name, specs=specs, fitments=fits, fit_unmatched=unmatched,
                fits_all=raw.fits_all_cars, desc=clean_description(raw.description_raw, rep, ref),
                image_urls=list(raw.image_urls), image_files=list(raw.image_files), segment=raw.vehicle_segment,
                confidence=raw.confidence, product_type=raw.product_type, name_raw=raw.name_raw,
                src=dict(source=raw.source, source_ref=raw.source_ref, source_type=raw.source_type))


def identity_key(n: dict) -> str:
    """Brand + part number; else brand + name + specs."""
    b = slugify(n["brand"] or "") or "unbranded"
    if n["pn_key"] and n["brand"]:
        return f"{b}-{n['pn_key'].lower()}"
    spec_sig = "|".join(f"{k}={compact(v)}" for k, v in sorted(n["specs"].items()))
    return f"{b}-{slugify(n['name'])[:40].strip('-')}-{short_hash(n['name'], spec_sig)}"
