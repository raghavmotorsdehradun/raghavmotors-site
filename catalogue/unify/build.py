"""Stage 2 of the catalogue pipeline: review + unify.

    python -m harness run        # stage 1: raw records -> out/products.jsonl
    python -m unify.build        # stage 2: products.jsonl -> out/catalogue.json, key-map.json, review-v2.md

Stage 2 does what the review of the first catalogue asked for:
  * drops everything that is not for a four-wheeler (two-wheelers, three-wheelers, trucks, buses,
    tractors, 24 V parts, drum packs), judged on the text as well as the source's segment flag
  * rebuilds car links from the printed text against the master car list (unify/cars.yaml);
    a make without a model is NOT a link (it would claim every model of that make)
  * gives every product a category (nothing is left out for want of one)
  * rebuilds readable names
  * unifies pack sizes and left/right pairs into ONE product with options (variants)
Every variant keeps its stage-1 `key`, which is what images are linked on.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

from .cars import Cars, Fit, norm
from . import present, clean, review

CAT = Path(__file__).resolve().parent.parent
OUT = CAT / "out"

# --------------------------------------------------------------------------- not a four-wheeler
NON_CAR = re.compile(
    r"\b(2 ?-?wheelers?|two ?-?wheelers?|2w|bikes?|scoot(?:er|y|ers)|motor ?cycles?|moped|royal enfield|bullet|bajaj|"
    r"hero|yamaha|ktm|vespa|tvs (?!girling)|suzuki access|access 125|activa|splendor|pulsar|platina|passion pro|"
    r"hf deluxe|apache|jupiter|unicorn|dream yuga|shine|dio|duet|maestro|glamour|discover|avenger|fz|r15|"
    r"3 ?-?wheelers?|three ?-?wheelers?|3w|auto ?rickshaw|ape|e-?rickshaw|"
    r"commercial vehicles?|trucks?|bus|buses|tractors?|trailer|tipper|hcv|icv|mcv|eicher|swaraj|sonalika|"
    r"bharat ?benz|volvo bus|24 ?v|24v|genset|generator|marine|outboard|chainsaw|lawn|agri\w*|harvester|"
    r"fork oil|chain lube|chain clean\w*|kisan|jai kisan|4t|2t)\b", re.I)
PICKUP_OK = re.compile(r"\b(maxi|mini|profit|pick ?up) truck\b|\bmaxitruck\b", re.I)
HEAVY_MODELS = re.compile(r"\b(mitr|partner|guru|boss|ecomet|1109|1613|407|709|909|1512|lpt|sfc|cargo|ultra|"
                          r"traveller 3350|rhino|kubota|venture bus|starbus|cityride)\b", re.I)
DRUM = re.compile(r"^(\d+(?:\.\d+)?) ?(L|kg)$", re.I)

# --------------------------------------------------------------------------- categories
# (category, subcategory) for products stage 1 could not place, by raw product type + name
SUSP = [
    (r"ball joint|b/joint", "Ball Joints"), (r"tie rod|rack end|rod end", "Tie Rod Ends"),
    (r"control arm|lower arm|upper arm|wishbone|track control|trailing arm(?! bush)", "Control Arms"),
    (r"stabili[sz]er (bar )?link|link rod|anti.?roll.*link", "Stabiliser Links"),
    (r"bush|buffer|bump stop|rubber kit", "Bushes"), (r"mount|bracket", "Mounts"),
    (r"strut kit|suspension kit|repair kit", "Suspension Kits"),
    (r"steering|gear assy|power gear|rack assy|pinion|damper", "Steering Parts"), (r"spring", "Springs"),
]
BRAKE = [
    (r"pad", "Brake Pads"), (r"shoe|lining", "Brake Shoes"), (r"disc|rotor|drum", "Brake Discs"),
    (r"hose|cable|pipe", "Brake Hoses & Cables"), (r"cylinder|caliper|booster|tmc|master|piston|seal kit|repair kit", "Brake Cylinders & Calipers"),
]
LIGHT = [
    (r"\bh/?l\b|head ?l(amp|ight)|\bhla\b", "Headlights"), (r"\bt/?l\b|\br/?c\b|tail|rear comb", "Tail Lights"),
    (r"fog", "Fog Lamps"), (r"lens|glass|reflector|\bref\b", "Lamp Lenses & Reflectors"),
    (r"bulb", "Bulbs"), (r".", "Indicators & Other Lamps"),
]
FALLBACK = {
    "steering/suspension part": ("Suspension & Steering", SUSP, "Suspension Parts"),
    "suspension part": ("Suspension & Steering", SUSP, "Suspension Parts"),
    "brake part": ("Brakes", BRAKE, "Brake Parts"),
    "lighting": ("Lighting", LIGHT, "Indicators & Other Lamps"),
    "warning light": ("Lighting", [], "Indicators & Other Lamps"),
    "universal": ("Car Accessories", [], "Other Accessories"), "car accessory": ("Car Accessories", [], "Other Accessories"),
    "accessory": ("Car Accessories", [], "Other Accessories"), "life style": ("Car Accessories", [], "Other Accessories"),
    "tool": ("Car Accessories", [], "Gadgets & Tools"), "kit": ("Car Accessories", [], "Other Accessories"),
    "car finger guard": ("Car Accessories", [], "Other Accessories"), "desiccant pouch": ("Car Care", [], "Cleaners & Polish"),
    "car care": ("Car Care", [], "Cleaners & Polish"),
    "clutch concentric slave cylinder (csc)": ("Clutch", [], "Clutch Cables & Cylinders"),
    "clutch release cylinder": ("Clutch", [], "Clutch Cables & Cylinders"),
    "in-car entertainment": ("Car Audio", [], "Music Systems"),
    "transmission filter": ("Filters", [], "Other Filters"), "cng filter": ("Filters", [], "CNG Filters"),
    "fuel strainer": ("Filters", [], "Fuel Filters"), "cabin air purifier filter": ("Filters", [], "Cabin Filters"),
    "oil cooler cap": ("Filters", [], "Other Filters"),
}
# product kinds that suit any car (shown for every car in car search; never claimed as "made for")
ANY_CAR_SUBS = {"Engine Oil", "Gear Oil", "Coolant", "Brake Fluid", "Additives & Other Fluids", "Cleaners & Polish",
                "Air Fresheners", "Horns", "Gadgets & Tools", "Other Accessories", "Speakers", "Amplifiers & Subwoofers",
                "Music Systems", "Bulbs", "LED Bulbs", "Wiper Blades", "Fan & Drive Belts", "Timing Belts & Kits"}
FIT_NOTE = {
    "Engine Oil": "Pick the grade your car's manual asks for.", "Gear Oil": "Pick the grade your car's manual asks for.",
    "Coolant": "Suits most cars. Ask us if unsure.", "Brake Fluid": "Match the DOT grade on your car's reservoir cap.",
    "Bulbs": "Match the bulb type to your car's lamp.", "LED Bulbs": "Match the bulb type to your car's lamp.",
    "Wiper Blades": "Match the blade length to your car.", "Fan & Drive Belts": "Match the belt size printed on your old belt.",
    "Timing Belts & Kits": "Match the belt number to your engine.", "Car Batteries": "Ask us for the right battery for your car.",
}
SINGULAR = {
    "Car Batteries": "Car Battery", "Fan & Drive Belts": "Drive Belt", "Timing Belts & Kits": "Timing Belt",
    "Pulleys & Tensioners": "Tensioner", "Brake Cylinders & Calipers": "Brake Cylinder", "Brake Discs": "Brake Disc",
    "Brake Hoses & Cables": "Brake Hose", "Brake Pads": "Brake Pads", "Brake Shoes": "Brake Shoes", "Car Covers": "Car Cover",
    "Floor Mats": "Floor Mats", "Rain Visors": "Rain Visors", "Horns": "Horn", "Air Filters": "Air Filter",
    "Cabin Filters": "Cabin Filter", "Fuel Filters": "Fuel Filter", "Oil Filters": "Oil Filter", "Other Filters": "Filter", "CNG Filters": "CNG Filter",
    "Spark Plugs": "Spark Plug", "Bulbs": "Bulb", "LED Bulbs": "LED Bulb", "Fog Lamps": "Fog Lamp", "Headlights": "Headlight",
    "Tail Lights": "Tail Light", "Indicators & Other Lamps": "Lamp", "Lamp Lenses & Reflectors": "Lamp Lens",
    "Side Mirrors": "Side Mirror", "Ball Joints": "Ball Joint", "Bushes": "Bush", "Control Arms": "Control Arm",
    "Mounts": "Mount", "Shock Absorbers": "Shock Absorber", "Springs": "Spring", "Gas Springs": "Gas Spring", "Drive Shafts": "Drive Shaft", "Stabiliser Links": "Stabiliser Link",
    "Steering Parts": "Steering Part", "Struts": "Strut", "Tie Rod Ends": "Tie Rod End", "Wiper Blades": "Wiper Blade",
    "Suspension Kits": "Suspension Kit", "Suspension Parts": "Suspension Part", "Brake Parts": "Brake Part",
    "Clutch Cables & Cylinders": "Clutch Cylinder", "Silencers": "Silencer", "Sensors": "Sensor",
}

GABRIEL_MAKE = {"MS": "Maruti Suzuki", "TM": "Tata", "MM": "Mahindra", "M&M": "Mahindra", "HY": "Hyundai", "HS": "Honda",
                "TK": "Toyota", "GM": "Chevrolet", "FD": "Ford", "MB": "Mercedes-Benz", "BM": "BMW", "RN": "Renault",
                "VW": "Volkswagen", "AU": "Audi", "HN": "Honda", "FT": "Fiat", "HM": "Hindustan Motors", "NS": "Nissan",
                "SK": "Skoda", "VV": "Volvo", "MT": "Mitsubishi", "LR": "Land Rover", "JG": "Jaguar", "PP": "Premier",
                "DW": "Daewoo", "DT": "Datsun", "KA": "Kia", "OP": "Opel", "JP": "Jeep", "MN": "Mini", "PS": "Porsche",
                "HS-BRIO": "Honda", "KI/HY": "Kia", "STALLION-VW": "Volkswagen"}
# shorthand used by the Gabriel / Lumax / TVS lists -> plain words (only for names)
ABBR = [
    (r"\bSA\b", "Shock Absorber"), (r"\bASSY\b", "Assembly"), (r"\bFR\b|\bFRT\b", "Front"), (r"\bRR\b", "Rear"),
    (r"\bRH\b", "Right"), (r"\bLH\b", "Left"), (r"\bW/O\b|\bWO\b", "without"), (r"\bWT\b|\bW/\b", "with"),
    (r"\bBK\b", "Bracket"), (r"\bNM\b|\bN/M\b", "New Model"), (r"\bO/M\b", "Old Model"), (r"\bDSL\b", "Diesel"),
    (r"\bPET\b", "Petrol"), (r"\bH/L\b|\bHL\b", "Headlight"), (r"\bT/L\b", "Tail Light"), (r"\bR/C\b|\bRC\b", "Tail Light"),
    (r"\bMTR\b", "Motor"), (r"\bUNI\b", "Either Side"), (r"\bDMP\b|\bDAMP\b", "Damper"), (r"\bBP\b", "Brake Pad"),
    (r"\bTYP\b", "Type"), (r"\bSTABLIZER\b|\bSTABLLIZER\b", "Stabilizer"), (r"\bPWR STRNG\b", "Power Steering"),
    (r"\bCOMB\.?\b", "Combination"), (r"\bINDCTR\b", "Indicator"), (r"\bREF\.?\b", "Reflector"), (r"\bHSG\b", "Housing"),
]



def _r5_sources() -> set[str]:
    """Source ids of the round-5 and round-8 research files (research/r5-*.jsonl, r8-*.jsonl): treated like
    round 4 (must name a car)."""
    out: set[str] = set()
    for f in sorted([*CAT.glob("research/r5-*.jsonl"), *CAT.glob("research/r8-*.jsonl")]):
        for line in f.read_text().splitlines():
            if line.strip():
                try:
                    out.add(str(json.loads(line).get("source") or ""))
                except ValueError:
                    pass
    return out


R5_SOURCES = _r5_sources()

def load_raw_index() -> dict:
    """(brand-ish, part number key) and raw name -> raw records, to recover fitment_raw text."""
    idx = defaultdict(list)
    for f in sorted(CAT.glob("raw/*.jsonl")) + sorted(CAT.glob("research/*.jsonl")):
        for line in f.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                r = json.loads(line)
            except ValueError:
                continue
            if not isinstance(r, dict) or "name_raw" not in r:
                continue
            idx[str(r.get("name_raw"))].append(r)
    return idx


def words(p: dict, raws: list[dict]) -> str:
    bits = list(p.get("name_raw") or []) + list(p.get("product_type_raw") or [])
    for r in raws:
        bits += [t for t in (r.get("fitment_raw") or []) if isinstance(t, str)]
    bits += [str(v) for k, v in (p.get("specs") or {}).items() if k in ("listing_category", "liqui_moly_section", "section", "segment", "catalogue_application", "application")]
    return " | ".join(bits)


def drop_reason(p: dict, text: str, fits: list[Fit], cars: Cars) -> str | None:
    seg = p.get("vehicle_segment")
    if seg in ("2w", "3w", "cv", "tractor"):
        return {"2w": "two-wheeler", "3w": "three-wheeler", "cv": "truck or bus", "tractor": "tractor"}[seg]
    t = PICKUP_OK.sub(" ", text)
    if p["brand"] == "TVS Girling":
        t = re.sub(r"\btvs\b", " ", t, flags=re.I)
    t = re.sub(r"activated|active|bullet (?:type|connector)|discover(?:y)", " ", t, flags=re.I)
    m = NON_CAR.search(t)
    if m:
        w = m.group(0).lower()
        if w in ("2w", "4t", "2t") and p["brand"] in ("Gabriel", "Osram", "Uno Minda") and not re.search(r"wheeler", t, re.I):
            m = None            # "2WD"/"2W HD" drive type, lamp base "P26.4t", "4T" piece counts
        elif w == "bus" and re.search(r"\bbus\s*bar\b", t, re.I):
            m = None
        elif w == "bullet" and p["category"] == "Lighting" and not re.search(r"royal|enfield", t, re.I):
            m = None
        elif w in ("hero", "shine", "discover", "glamour", "passion pro", "jupiter", "dio", "duet", "ape", "fz") and fits:
            m = None            # a word inside a car product's marketing text
    if m:
        return f"not a car part ({m.group(0).lower()})"
    if HEAVY_MODELS.search(t) and not fits:
        return "truck or bus"
    if p["brand"] == "Ashok Leyland":
        return "truck or bus"
    if seg == "unknown" and not fits and not p.get("fits_all_cars") and p["brand"] == "Uno Minda":
        return "segment not stated by the source (cannot confirm it is a car part)"
    return None


def pick_rules(rules, text, default):
    for pat, sub in rules:
        if re.search(pat, text, re.I):
            return sub
    return default


def categorise(p: dict) -> tuple[str, str]:
    cat, sub = p.get("category"), p.get("subcategory")
    raw = " ".join(p.get("name_raw") or [])
    if p["brand"] == "Auto Koi" and cat != "Suspension & Steering":      # Auto Koi makes steering and suspension parts only
        return "Suspension & Steering", pick_rules(SUSP, raw, "Suspension Parts")
    if not cat:
        for t in p.get("product_type_raw") or []:
            fb = FALLBACK.get(t.lower().strip())
            if fb:
                return fb[0], pick_rules(fb[1], raw, fb[2])
        return "More Parts", "Other Parts"
    # corrections of stage-1 placements
    if cat == "Suspension & Steering" and sub in ("Steering Parts", "Mounts", "Bushes", "Control Arms"):
        sub2 = pick_rules(SUSP, raw, sub)
        if sub in ("Steering Parts",) or sub2 in ("Ball Joints", "Tie Rod Ends", "Stabiliser Links"):
            sub = sub2
    if cat == "Brakes" and re.search(r"caliper|cylinder|booster|tmc", raw, re.I) and not re.search(r"\bpad\b", raw, re.I):
        sub = "Brake Cylinders & Calipers"
    if cat == "Brakes" and re.search(r"rotor|\bdisc\b", raw, re.I) and not re.search(r"pad", raw, re.I):
        sub = "Brake Discs"
    if cat == "Clutch" and sub == "Clutch Cables & Cylinders":
        pass
    return cat, sub


# --------------------------------------------------------------------------- fitment
def refit(p: dict, raws: list[dict], cars: Cars) -> list[Fit]:
    brand = p["brand"]
    fits: list[Fit] = []
    if brand == "Gabriel":
        for r in raws:
            app = (r.get("specs") or {}).get("catalogue_application") or r["name_raw"]
            app = re.sub(r"^Gabriel \S+ ", "", app)
            app = re.sub(r"\(.*$", "", app)
            pfx = app.split()[0] if app.split() else ""
            f, _ = cars.resolve(app.replace("/", " , "), make_hint=GABRIEL_MAKE.get(pfx), fuzzy=True)
            fits += f
    elif brand == "Lumax":
        for r in raws:
            for t in r.get("fitment_raw") or []:
                t = re.sub(r"^(Maruti|Tata|Hyundai|Mahindra|Honda|Toyota|Mitsubishi|Ford|Fiat|Chevrolet|Nissan|Renault|Skoda|Volkswagen|Force|Hindustan)\b", "", t)
                f, _ = cars.resolve(t.replace("/", " , "), fuzzy=True)
                fits += f
    elif brand == "Auto Koi":
        for r in raws:
            f, _ = cars.resolve(r["name_raw"].replace("/", " , "))
            fits += f
    elif brand == "Uno Minda":
        for r in raws:
            m = re.search(r"\bfor\s+(.+)$", r["name_raw"], re.I)
            if m and not re.search(r"\ball\b|universal", m.group(1)[:20], re.I):
                f, _ = cars.resolve(m.group(1).split("|")[0])
                fits += f
    if not fits:
        for f in p.get("fitments") or []:
            mk = cars.canon_make(f.get("make"))
            if not f.get("model"):
                continue
            got, _ = cars.resolve(f"{f['model']}", make_hint=mk)
            got = [g for g in got if g.model]
            if not got and mk:
                got, _ = cars.resolve(f"{mk} {f['model']}", make_hint=mk)
                got = [g for g in got if g.model]
            note = (f.get("note") or "").strip() or None
            if note and re.fullmatch(r"(?i)car|cars|muv ?/ ?suv|suv|muv|lcv|passenger car", note):
                note = None
            if note and (len(note) > 60 or norm(note) in norm(" ".join(p.get("name_raw") or []))):
                note = None
            for g in got[:1]:
                fits.append(Fit(g.make, g.model, f.get("year_from") or g.year_from, f.get("year_to") or g.year_to, note))
    out, seen = [], set()
    for f in fits:
        if not f.model:
            continue                      # a make alone is not a link
        mo = cars.get(f.make, f.model)
        yf, yt = f.year_from, f.year_to
        if yf and not 1980 <= yf <= 2030:
            yf = None
        if yt and (not 1980 <= yt <= 2030 or (yf and yt < yf)):
            yt = None
        note = f.note
        if note:
            if note.count("(") != note.count(")") or note.count("[") != note.count("]"):
                note = re.sub(r"[\[\]()]", " ", note)
            note = re.sub(r"[\[\]]", " ", note)
            note = re.sub(r"\s+", " ", note).strip(" ,;:-/")
            if len(re.sub(r"[^A-Za-z0-9]", "", note)) < 2:
                note = None
        k = (f.make, f.model, yf, yt, note)
        if mo and k not in seen:
            seen.add(k)
            out.append(Fit(f.make, f.model, yf, yt, note))
    # collapse: if a model has an entry without years/note, the narrower duplicates add nothing
    plain = {(f.make, f.model) for f in out if not f.year_from and not f.year_to and not f.note}
    out = [f for f in out if (not f.year_from and not f.year_to and not f.note) or (f.make, f.model) not in plain]
    return out[:120]


# --------------------------------------------------------------------------- names
def tidy(s: str) -> str:
    s = re.sub(r"\s+", " ", s).strip(" ,-|/")
    return s


def title_case(s: str) -> str:
    keep = {"ABS", "LED", "HID", "CNG", "LPG", "AT", "MT", "EV", "SUV", "DOT", "ATF", "CVT", "DCT", "OE", "PU", "4WD", "2WD", "AWD", "BS4", "BS6"}
    out = []
    for w in s.split():
        if w.upper() in keep or re.search(r"\d", w):
            out.append(w.upper() if w.upper() in keep else w)
        else:
            out.append(w.capitalize())
    return " ".join(out)


def car_label(make: str, model: str) -> str:
    return model if model.split()[0] == make.split()[0] else f"{make} {model}"


def cars_phrase(fits: list[Fit], take: int = 3) -> str:
    by = defaultdict(list)
    for f in fits:
        if f.model not in by[f.make]:
            by[f.make].append(f.model)
    if not by:
        return ""
    parts, count = [], 0
    for mk, models in by.items():
        got = models[: max(0, take - count)]
        if not got:
            break
        first = car_label(mk, got[0])
        parts.append(", ".join([first, *got[1:]]))
        count += len(got)
    total = sum(len(v) for v in by.values())
    return f"for {', '.join(parts)}" + (f" and {total - count} more" if total > count else "")


NAME_MAX = 70
TRAIL = re.compile(r"[\s,;:(/&+-]+(?:with|and|for|of|in|the|a|w)?[\s,;:(/&+-]*$", re.I)


def shorten(s: str, limit: int = NAME_MAX) -> str:
    """Cut a name to the limit at a comma, bracket or word, never mid-word, never ending on a joining word."""
    s = tidy(s)
    while len(s) > limit:
        cut = max(s.rfind(", "), s.rfind("; "), s.rfind(" ("))
        if cut > 25:
            s = s[:cut]
        else:
            s = s[:limit + 1].rsplit(" ", 1)[0]
            break
    prev = None
    while prev != s:
        prev = s
        s = TRAIL.sub("", s)
    if s.count("(") > s.count(")"):
        s = s + ")" if len(s) < limit else s[: s.rfind("(")].rstrip(" ,")
    return s


def compose(base: str, fits: list[Fit], suffix: str = "", with_cars: bool = True) -> str:
    """Name = base + as much of the car list as fits + optional part number, kept under NAME_MAX."""
    tail = f", {suffix}" if suffix else ""
    room = NAME_MAX - len(tail)
    base = shorten(base, room)
    if with_cars and fits:
        for take in (3, 2, 1):
            ph = cars_phrase(fits, take)
            if len(base) + 1 + len(ph) <= room:
                return f"{base} {ph}{tail}"
    return f"{base}{tail}"


AK_KIND = re.compile(r"\b(\d+ (?:Lower|Upper)|Front|Rear|Lower|Upper|Inner|Outer|Tie Rod|Rack End|Ball Joint|Stabili[sz]er|Track Control|"
                     r"Suspension|Strut|Steering|Power Steering|Link|Control Arm|Drag|Idler|Pitman|Cent(?:re|er)|Axle|Wheel|Engine|"
                     r"Shock|Bush|Kit|Arm|Assembly|Cross|Trailing|Sway|Knuckle|Hub|Bearing|Mounting|Rod)\b")
SIDE_WORDS = re.compile(r"\b(LH|RH|L\.H\.?|R\.H\.?|left hand|right hand|left|right)\b", re.I)


def side_of(p: dict, raw: str) -> str | None:
    s = (p.get("specs") or {}).get("side") or ""
    t = f"{s} {raw}"
    if re.search(r"\bLH\s*(&|/|and)\s*RH\b|\bRH\s*(&|/|and)\s*LH\b|L&R|\bset\b|\bpair\b", t, re.I):
        return None
    l = bool(re.search(r"\b(LH|left)\b|-L$|-LH\b", t, re.I))
    r = bool(re.search(r"\b(RH|right)\b|-R$|-RH\b", t, re.I))
    if l and not r:
        return "Left"
    if r and not l:
        return "Right"
    return None


def expand(s: str) -> str:
    for pat, rep in ABBR:
        s = re.sub(pat, rep, s, flags=re.I)
    return s


def base_name(p: dict, sub: str, fits: list[Fit], cars: Cars) -> tuple[str, str | None]:
    """Returns (name without car list and without option label, option label)."""
    brand = p["brand"]
    specs = p.get("specs") or {}
    raw = (p.get("name_raw") or [""])[0]
    kind = SINGULAR.get(sub, sub.rstrip("s"))
    old = re.sub(r"\s+for\s+[A-Z].*$", "", p["name"])           # stage-1 name without its car list
    old = re.sub(r"\s*\((?:[^()]*)\)\s*$", "", old)
    pack = specs.get("pack_size")
    label = None

    if p["category"] in ("Engine Oil & Fluids", "Car Care") or sub in ("Additives & Other Fluids",):
        n = re.sub(r",\s*[\d.]+ ?(?:L|ml|kg|g|pcs)\b.*$", "", p["name"], flags=re.I)
        n = re.sub(r"\bnon coupon\b", "", n, flags=re.I)
        n = re.sub(r"\b(\w+) \1\b", r"\1", n)
        if fits:
            n = re.sub(r"\s+for\s+[A-Z].*$", "", n)
        return tidy(n), pack
    if brand == "Gabriel":
        app = specs.get("catalogue_application") or raw
        words_ = app.split()[1:]
        desc = " ".join(words_)
        q = []
        if re.search(r"\bGAS\b", desc) and not re.search(r"\bGAS SPRING\b", desc):
            q.append("Gas")
        if re.search(r"\bABS\b", desc):
            q.append("with ABS")
        if re.search(r"W/O BK|WO BK", desc):
            q.append("without Bracket")
        elif re.search(r"WT BK", desc):
            q.append("with Bracket")
        if re.search(r"\bDSL\b", desc):
            q.append("Diesel")
        elif re.search(r"\bPET(/CNG)?\b", desc):
            q.append("Petrol")
        if re.search(r"\bAT\b", desc):
            q.append("AT")
        elif re.search(r"\bMT\b", desc):
            q.append("MT")
        gen = re.search(r"\b(?:T|TYPE?|TYP|M|MARK)[- ]?(\d|I{1,3}V?)\b", desc)
        if gen:
            q.append(f"Type {gen.group(1)}")
        if re.search(r"\bOLD\b|O/M", desc):
            q.append("Old Model")
        elif re.search(r"\bNEW\b|\bNM\b|N/M|\bNW\b", desc):
            q.append("New Model")
        pos = "Front " if re.search(r"\bFR\b|FRONT", desc) else "Rear " if re.search(r"\bRR\b|REAR", desc) else ""
        if sub == "Struts":
            kind = "Strut Assembly" if re.search(r"ASSY", desc) else "Strut Damper"
        elif re.search(r"STAB\w*\s+(JOINT|LINK)|\bSTAB\w* ?LNK", desc):
            kind = "Stabilizer Link"
        elif re.search(r"\bKIT\b", desc):
            kind = "Suspension Kit"
        elif re.search(r"TIE RO\w+ END|\bTRE\b", desc):
            kind = "Tie Rod End"
        elif re.search(r"RACK END", desc):
            kind = "Rack End"
        elif re.search(r"BALL (?:SUSP\.? )?JOINT|\bLBJ\b|\bUBJ\b", desc):
            kind = ("Upper " if re.search(r"UPPER|UBJ", desc) else "Lower " if re.search(r"LOWER|LBJ", desc) else "") + "Ball Joint"
        elif re.search(r"\bTCA\b|CONTROL ARM", desc):
            kind = "Track Control Arm"
        elif re.search(r"UPPER", desc):
            kind = "Upper " + kind
        elif re.search(r"LOWER", desc):
            kind = "Lower " + kind
        label = side_of(p, desc)
        n = f"Gabriel {pos}{kind}" + (f", {', '.join(q)}" if q else "")
        if not fits:
            n += f" ({shorten(title_case(expand(desc)), 45)})"
        return tidy(n), label
    if brand in ("Lumax", "TVS Girling", "Auto Koi"):
        d = raw
        d = re.sub(rf"^{brand}\s+\S+\s+", "", d) if brand == "TVS Girling" else d
        label = side_of(p, d + " " + (p.get("part_number") or ""))
        d = expand(d)
        d = SIDE_WORDS.sub(" ", d)
        d = re.sub(r"\(\s*\)|[-–]\s*$|\s-\s*(?=$)", " ", d)
        d = title_case(tidy(re.sub(r"[|$!]+", " ", d)))
        if brand == "Lumax":
            pos = ""
            motor = specs.get("motor")
            n = f"Lumax {kind}"
            if motor and re.search(r"motor", motor, re.I):
                n += ", " + ("with motor" if re.search(r"^with", motor, re.I) else "without motor")
            if not fits or sub in ("Bulbs", "LED Bulbs"):
                d2 = shorten(re.sub(r"\bWith$", "White", d), 50)
                n += f" ({d2})"
            return tidy(n), label
        if brand == "Auto Koi":
            d = re.sub(r"\bSusp\.?(?=\s|$)", "Suspension", d)
            d = re.sub(r"\b(Front|Rear|Kit|Assembly)\.", r"\1", d)
            d = re.sub(r"\bLbj\b", "Lower Ball Joint", d)
            d = re.sub(r"\bUbj\b", "Upper Ball Joint", d)
            d = re.sub(r"\bBrg\b", "Bearing", d)
            d = re.sub(r"\bB/joint\b", "Ball Joint", d, flags=re.I)
            d = re.sub(r"\(o\.e Type\)|\bAs A O\.e\.? Type\b", "(OE Type)", d, flags=re.I)
            d = re.sub(r"\bWagon\W*\s?R\b", "WagonR", d, flags=re.I)
            d = re.sub(r"\s+-\s+(\d{4})\b", r", \1", d)
            d = re.sub(r"\s+-\s+(Set|Pair)\b", r", \1", d)
            if fits:                     # the catalogue prints the car first; the car list is added after the kind
                m = AK_KIND.search(d)
                if m and m.start() > 0 and len(re.sub(r"\b(Assembly|Set|Pair|Kit)\b|[^A-Za-z]", "", d[m.start():])) > 3:
                    d = d[m.start():]
        return tidy(f"{brand} {d}"), label
    if brand == "Optibelt":
        series = "Timing Belt" if sub.startswith("Timing") else "Ribbed Belt" if specs.get("profile") else "Belt"
        return f"Optibelt {series} {p.get('part_number') or ''}".strip(), None
    if brand == "Hella":
        return tidy("Hella " + re.sub(r"\s*-\s*Universal", "", raw)), None
    if brand == "Uno Minda":
        d = re.sub(r"^uno minda\s+", "", raw, flags=re.I)
        pn = p.get("part_number") or ""
        if pn and d.upper().startswith(pn.upper()):
            d = d[len(pn):]
        d = re.split(r"\s+\|\s+|\s+for\s+", d, maxsplit=1, flags=re.I)[0]
        d = re.sub(r"\s*-\s*universal.*$|\.\.\.$", "", d, flags=re.I)
        d = re.sub(r"\bwith optimal efficiency\b|\bhigh capacity\b|\bpremium quality\b", "", d, flags=re.I)
        label = side_of(p, d)
        d = SIDE_WORDS.sub(" ", d)
        d = re.sub(r"[-–]\s*$", "", tidy(d))
        return tidy(f"Uno Minda {title_case(tidy(d))}"[:100]), label
    if brand == "Philips":
        return tidy(old.split(", Type of lamp")[0].split(", LED-")[0]), None
    if brand == "Champion":
        return f"Champion Copper Plus Spark Plug {specs.get('plug_code') or p.get('part_number') or ''}".strip(), None
    if brand == "NGK" and re.search(r"ignition coil|glow plug", " ".join(p.get("product_type_raw") or []), re.I):
        kind = "Glow Plug" if re.search(r"glow", " ".join(p.get("product_type_raw") or []), re.I) else "Ignition Coil"
        return f"NGK {kind}", None
    if brand == "NGK":
        ser = re.sub(r"\s*\(.*\)", "", specs.get("series") or "")
        return tidy(f"NGK {ser} Spark Plug {specs.get('plug_code') or ''}"), None
    old = re.sub(r"\b(\w+) \1\b", r"\1", old)
    return tidy(old), None


def slugify(s: str) -> str:
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")[:90]


def pack_sort(v: str) -> float:
    m = re.match(r"([\d.]+)\s*(ml|l|kg|g)", v or "", re.I)
    if not m:
        return 1e9
    x = float(m.group(1))
    u = m.group(2).lower()
    return x * (0.001 if u in ("ml", "g") else 1)


BULB_TYPE = re.compile(r"\b(H1|H3|H4|H7|H8|H9|H11|H16|H27|HB3|HB4|HIR2|9005|9006|9012)\b", re.I)
BULB_CANON = {"9005": "HB3", "9006": "HB4", "9012": "HIR2"}


def load_bulb_chart(cars: Cars) -> dict:
    """Bulb type -> {(make, model): [positions]} from the Lumax 4W bulb application chart (high-confidence rows only)."""
    out: dict = defaultdict(lambda: defaultdict(list))
    f = CAT / "research" / "r3-bulb-applications.jsonl"
    if not f.exists():
        return out
    for line in f.read_text(encoding="utf-8").splitlines():
        try:
            r = json.loads(line)
        except ValueError:
            continue
        if r.get("model_expansion_confidence") != "high" or not r.get("bulb_type"):
            continue
        mk = cars.canon_make(r.get("make"))
        fits, _ = cars.resolve(f"{mk or ''} {r.get('model') or ''}", make_hint=mk)
        fits = [x for x in fits if x.model]
        if len(fits) != 1:
            continue
        t = BULB_CANON.get(str(r["bulb_type"]).upper(), str(r["bulb_type"]).upper())
        pos = str(r.get("position") or "").strip().capitalize()
        lst = out[t][(fits[0].make, fits[0].model)]
        if pos and pos not in lst:
            lst.append(pos)
    return out


FACT_LABELS = [("oil_type", "Type"), ("viscosity", "Viscosity"), ("api", "API"), ("acea", "ACEA"), ("ilsac", "ILSAC"),
               ("oem_approvals", "Maker approvals"), ("capacity_ah", "Capacity"), ("warranty_months", "Warranty"),
               ("bulb_type", "Bulb type"), ("ece_category", "ECE category"), ("voltage", "Voltage"), ("power", "Power"),
               ("frequency_hz", "Frequency"), ("size_inches", "Size"), ("position", "Position")]
FACT_UNIT = {"capacity_ah": " Ah", "warranty_months": " months", "size_inches": " inch", "frequency_hz": " Hz"}


def facts(p: dict, specs: dict) -> str | None:
    """Plain facts from the maker's data fields. The maker's own sales text is never carried over."""
    out = []
    for k, label in FACT_LABELS:
        v = specs.get(k)
        if v in (None, "", [], {}):
            continue
        v = ", ".join(map(str, v)) if isinstance(v, list) else str(v).strip()
        if len(v) > 90 or re.search(r"loading|test requirements", v, re.I):
            v = "; ".join(x.strip() for x in re.split(r";|,", v) if x.strip() and not re.search(r"loading|requirements", x, re.I))[:90].rsplit(";", 1)[0]
        if not v:
            continue
        unit = FACT_UNIT.get(k, "")
        if unit and not re.search(r"\d\s*$", v):
            unit = ""
        v = v[0].upper() + v[1:] if k == "position" else v
        out.append(f"{label}: {v}{unit}")
    d = (p.get("description") or "").strip()
    if re.match(r"consists of\b", d, re.I) and len(d) < 220:
        out.append("Kit contents: " + re.sub(r"\s+", " ", d[len("consists of"):]).strip(" .").replace("(1n)", "(1)"))
    return ". ".join(out) + "." if out else None


def load_manual() -> dict:
    """Links read by hand from the source text for items the decoder missed (unify/manual_links_*.jsonl)."""
    out = {}
    for f in sorted((CAT / "unify").glob("manual_links_*.jsonl")):
        for line in f.read_text().splitlines():
            if line.strip():
                r = json.loads(line)
                out[r["key"]] = r
    return out


def run() -> dict:
    manual = load_manual()
    rv = review.load()
    old_cat = OUT / "catalogue.json"
    old_slugs = {}
    if old_cat.exists():
        for op in json.loads(old_cat.read_text(encoding="utf-8"))["products"]:
            old_slugs[op["id"]] = op["slug"]
            for v in op.get("variants") or []:
                old_slugs.setdefault(v["key"], op["slug"])
    merged_into: dict[str, str] = {}
    merged_pn: dict[str, str] = {}
    cars = Cars()
    bulb_chart = load_bulb_chart(cars)
    raw_idx = load_raw_index()
    prods = [json.loads(l) for l in (OUT / "products.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
    keymap: dict[str, dict] = {}
    removed = Counter()
    items = []
    for p in prods:
        raws = []
        for n in p.get("name_raw") or []:
            raws += raw_idx.get(n, [])
        raws = [r for r in raws if norm(str(r.get("brand") or "")) in norm(p["brand"]) or norm(p["brand"]) in norm(str(r.get("brand") or "")) or p["brand"] == "Exide"] or raws
        text = words(p, raws)
        fits = refit(p, raws, cars)
        why = drop_reason(p, text, fits, cars)
        ml = manual.get(p["key"])
        if ml and ml["action"] == "drop" and not why:
            why = "not a car part (" + (ml.get("reason") or "truck or other vehicle")[:60] + ")"
        elif ml and ml["action"] == "link" and not fits:
            for l in ml["links"]:
                if cars.get(l["make"], l["model"]):
                    fits.append(Fit(l["make"], l["model"], l.get("year_from"), l.get("year_to"), None))
        r = rv.get(p["key"]) or {}
        if r.get("fits") is not None:
            fits = [Fit(f[0], f[1], f[2] if len(f) > 2 else None, f[3] if len(f) > 3 else None, f[4] if len(f) > 4 else None)
                    for f in r["fits"] if cars.get(f[0], f[1])]
        if not why and r.get("drop"):
            why = "checked: " + r["drop"][:80]
        if not why and r.get("merge_into"):
            merged_into[p["key"]] = r["merge_into"]
            if p.get("part_number"):
                merged_pn[p["key"]] = p["part_number"]
            removed["same part listed twice"] += 1
            continue
        pack = (p.get("specs") or {}).get("pack_size") or ""
        m = DRUM.match(pack)
        if not why and m and float(m.group(1)) > 20:
            why = "drum or bulk pack"
        if not why and p.get("brochure_only"):
            why = None
        if why:
            keymap[p["key"]] = {"removed": why}
            removed[why.split(" (")[0]] += 1
            continue
        cat, sub = categorise(p)
        if r.get("category"):
            cat, sub = r["category"][0], r["category"][1]
        if r.get("side"):
            p["specs"] = {**(p.get("specs") or {}), "side": r["side"]}
        # items that come only from the round-4 web sources must name a car we list, unless they suit any car
        if (not fits and sub not in ANY_CAR_SUBS and sub != "Car Batteries"
                and all(str(s_.get("source") or "").startswith("r4-") or str(s_.get("source") or "") in R5_SOURCES
                        for s_ in p.get("sources") or [])):
            keymap[p["key"]] = {"removed": "new source item with no car we list"}
            removed["new source item with no car we list"] += 1
            continue
        if sub in ("Bulbs", "LED Bulbs") and not fits and sub == "Bulbs":
            sp = p.get("specs") or {}
            m2 = BULB_TYPE.search(" ".join([str(sp.get("bulb_type") or ""), str(sp.get("ece_category") or ""), *(p.get("name_raw") or [])]))
            if m2 and not re.search(r"\bLED\b|\bHID\b", " ".join(p.get("name_raw") or []), re.I):
                t = BULB_CANON.get(m2.group(1).upper(), m2.group(1).upper())
                fits = [Fit(mk, mo, None, None, " and ".join(pos)[:60] or None) for (mk, mo), pos in sorted(bulb_chart.get(t, {}).items())]
        why = clean.two_wheeler(p, fits)
        if why:
            keymap[p["key"]] = {"removed": why}
            removed[why.split(" (")[0]] += 1
            continue
        if fits and all(cars.dropped(f.make) for f in fits):
            why = "fits only luxury imports the shop does not serve"
            keymap[p["key"]] = {"removed": why}
            removed[why] += 1
            continue
        fits = [f for f in fits if not cars.dropped(f.make)]
        # pick-ups, mini trucks and goods/passenger carriers are not cars (garv 2026-12-03); lifestyle pick-ups stay
        if fits and all(cars.commercial(f.make, f.model) for f in fits):
            why = "fits only pick-ups, mini trucks or vans"
            keymap[p["key"]] = {"removed": why}
            removed[why] += 1
            continue
        fits = [f for f in fits if not cars.commercial(f.make, f.model)]
        name, label = base_name(p, sub, fits, cars)
        items.append(dict(p=p, cat=cat, sub=sub, fits=fits, name=name, label=label))

    # ---------------------------------------------------------------- group into products with options
    groups: dict[tuple, list[dict]] = defaultdict(list)
    for it in items:
        p = it["p"]
        fsig = tuple(sorted((f.make, f.model, f.year_from or 0, f.year_to or 0) for f in it["fits"]))
        if it["label"] and (it["cat"] in ("Engine Oil & Fluids", "Car Care")):
            k = ("pack", p["brand"], it["sub"], norm(it["name"]))
        elif it["label"] in ("Left", "Right"):
            k = ("side", p["brand"], it["sub"], norm(it["name"]), fsig)
        else:
            k = ("one", p["key"])
        groups[k].append(it)

    products, used_slugs = [], set()
    for k, its in groups.items():
        if k[0] == "side" and len({i["label"] for i in its}) < 2:
            # a lone left or right part: keep the side in the name instead of as an option
            for i in its:
                i["name"] = f"{i['name']}, {i['label']}"
                i["label"] = None
            split = [[i] for i in its]
        elif k[0] == "side" and len(its) > 2:
            # several lefts/rights that differ only by part number: pair them in order
            # pair by part-number stem (the L/R or LH/RH letter removed), not by listing order (QA 2026-12-07)
            def stem(i):
                pk = re.sub(r"[^A-Z0-9]", "", str(i["p"].get("part_number") or i["p"]["key"]).upper())
                return re.sub(r"(LH|RH|L|R)$", "", pk)
            ls = [i for i in its if i["label"] == "Left"]
            rs = [i for i in its if i["label"] == "Right"]
            split, used_r = [], set()
            for a in ls:
                mate = next((r_ for r_ in rs if id(r_) not in used_r and stem(r_) == stem(a)), None)
                if mate is not None:
                    used_r.add(id(mate)); split.append([a, mate])
                else:
                    split.append([a])
            # whatever has no stem mate pairs in listing order, as before
            lone_l = [g_[0] for g_ in split if len(g_) == 1]
            lone_r = [r_ for r_ in rs if id(r_) not in used_r]
            split = [g_ for g_ in split if len(g_) == 2] + [[a, b] for a, b in zip(lone_l, lone_r)] + \
                [[x] for x in lone_l[len(lone_r):] + lone_r[len(lone_l):]]
            for g in split:
                if len(g) == 1:
                    g[0]["name"] = f"{g[0]['name']}, {g[0]['label']}"
                    g[0]["label"] = None
        else:
            split = [its]
        for g in split:
            if k[0] == "pack":
                g = sorted(g, key=lambda i: pack_sort(i["label"]))
                seen_l, g2 = set(), []
                for i in g:                       # same size listed twice (coupon / non-coupon packs)
                    if i["label"] in seen_l:
                        keymap[i["p"]["key"]] = {"merged_into": None}
                        i["_dup"] = True
                    else:
                        seen_l.add(i["label"])
                    g2.append(i)
                g = g2
            first = g[0]
            p = first["p"]
            fits = first["fits"]
            name = first["name"]
            name = re.sub(rf"^({re.escape(p['brand'])})\s+\1\b", r"\1", name, flags=re.I)
            name = re.sub(r"\b(\w{4,}) \1\b", r"\1", name, flags=re.I)
            rest = name[len(p["brand"]):].strip() if name.lower().startswith(p["brand"].lower()) else None
            if rest:
                w0 = rest.split()[0]
                if w0.isupper() and len(w0) > 4 and w0.isalpha():
                    rest = w0.capitalize() + rest[len(w0):]
                name = f"{p['brand']} {rest[0].upper()}{rest[1:]}"
            with_cars = first["sub"] not in ("Bulbs", "LED Bulbs")
            full = compose(name, fits, with_cars=with_cars)       # old long name: used only to tell products apart
            sspecs = clean.clean_specs(present.site_specs(p, first["sub"], None), first["sub"])
            shown = present.title(name, p, first["sub"], sspecs)
            shown = clean.clean_title(shown, p, first["sub"], fits, cars, [i["p"].get("part_number") for i in g if i["p"].get("part_number")],
                                      sspecs)
            r = rv.get(p["key"]) or {}
            sspecs = review.apply_specs(sspecs, r)
            if shown and r.get("title"):
                shown = r["title"]
            if shown and r.get("tag"):
                shown = f"{shown}, {r['tag']}"
            if shown:
                shown = re.sub(r"\s+,", ",", shown)
            if not shown:                       # no usable product name (a row that is only a car make)
                for i in g:
                    keymap[i["p"]["key"]] = {"removed": "no product name in the source"}
                removed["no product name in the source"] += len(g)
                continue
            slug = None                         # set after look-alikes are told apart (below)
            variants = []
            for i in g:
                if i.get("_dup"):
                    keymap[i["p"]["key"]] = {"product_id": p["key"], "variant_key": next(v["key"] for v in variants if v["label"] == i["label"]), "note": "same size as another listing"}
                    continue
                variants.append({"key": i["p"]["key"], "label": i["label"], "part_number": i["p"].get("part_number")})
                keymap[i["p"]["key"]] = {"product_id": p["key"], "variant_key": i["p"]["key"]}
            multi = len(variants) > 1
            alt = []
            for i in g:
                alt += i["p"].get("alt_part_numbers") or []
            specs = {kk: vv for kk, vv in (p.get("specs") or {}).items()
                     if kk in ("viscosity", "api", "acea", "ilsac", "oil_type", "capacity_ah", "warranty_months", "bulb_type",
                               "ece_category", "size_inches", "voltage", "power", "frequency_hz", "oem_approvals", "position")}
            any_car, universal = clean.general_flags(first["sub"], fits, (first["sub"] in ANY_CAR_SUBS or bool(p.get("fits_all_cars"))) and not fits,
                                                     bool(p.get("fits_all_cars")) and not fits)
            products.append({
                "id": p["key"], "slug": slug, "_grp": len(g) > 1, "name": shown, "_full": full, "_base": name, "_fits": fits, "_cars": with_cars, "brand": p["brand"], "genuine": bool(p.get("genuine")),
                "category": first["cat"], "subcategory": first["sub"],
                "part_number": None if multi else p.get("part_number"),
                "alt_part_numbers": sorted(set(alt))[:10],
                "option_name": ("Pack size" if k[0] == "pack" else "Side") if multi else None,
                "variants": variants if multi else [],
                "single_label": variants[0]["label"] if not multi and variants[0]["label"] and k[0] == "pack" else None,
                "description": present.description(shown, p, first["sub"], sspecs, len(fits)),
                "specs": sspecs,
                "fits": [[f.make, f.model, f.year_from, f.year_to, f.note] for f in fits],
                "any_car": any_car,
                "universal": universal,
                "fit_note": FIT_NOTE.get(first["sub"]) if not fits else None,
                "image_urls": (p.get("image_urls") or [])[:3],
                "sources": sorted({s["source"] for s in p.get("sources") or []}),
                "_raw": [n for i in g for n in (i["p"].get("name_raw") or [])],   # maker's own wording, for tell_apart
            })

    # ---------------------------------------------------------------- no two products with the same name
    counts = Counter(pr["_full"] for pr in products)
    seen_n: Counter = Counter()
    for pr in products:
        if counts[pr["_full"]] > 1:
            seen_n[pr["_full"]] += 1
            if seen_n[pr["_full"]] > 1:
                if not pr["part_number"] and not pr["variants"]:
                    first_id = next(q["id"] for q in products if q["_full"] == pr["_full"])
                    keymap[pr["id"]] = {"product_id": first_id, "variant_key": None, "note": "same product listed by two sources"}
                    pr["_gone"] = True
    products = [pr for pr in products if not pr.get("_gone")]
    for pr in products:
        del pr["_base"], pr["_fits"], pr["_cars"], pr["_full"]

    # ---------------------------------------------------------------- look-alikes get a telling spec; then slugs
    # slugs come from the title before the telling spec is added, so links stay put when specs are filled in later
    base_names = {id(pr): pr["name"] for pr in products}
    alike = review.tell_apart(products, cars)
    review.report(alike, OUT / "look-alikes.md")
    for pr in products:
        pr.pop("_raw", None)
    for pr in products:
        nm = base_names[id(pr)]
        slug = slugify(nm if pr.pop("_grp") or not pr["part_number"] else f"{nm} {pr['part_number']}")
        base, n = slug, 2
        while slug in used_slugs:
            slug = f"{base}-{n}"
            n += 1
        used_slugs.add(slug)
        pr["slug"] = slug

    # ---------------------------------------------------------------- hand-checked merges point at the kept product
    where = {}
    for pr in products:
        where[pr["id"]] = pr["id"]
        for v in pr["variants"]:
            where[v["key"]] = pr["id"]
    for k, tgt in merged_into.items():
        seen = {k}
        while tgt in merged_into and tgt not in seen:
            seen.add(tgt)
            tgt = merged_into[tgt]
        if tgt not in where:
            raise SystemExit(f"review: {k} merges into {tgt}, which is not in the catalogue")
        keymap[k] = {"product_id": where[tgt], "variant_key": tgt if tgt in where and where[tgt] != tgt else None,
                     "note": "same part listed twice (checked)"}
        if k in merged_pn:                  # the dropped listing's number stays findable on the kept product
            kept = next(pr for pr in products if pr["id"] == where[tgt])
            if merged_pn[k] not in kept["alt_part_numbers"] and merged_pn[k] != kept["part_number"]:
                kept["alt_part_numbers"] = sorted(kept["alt_part_numbers"] + [merged_pn[k]])

    # ---------------------------------------------------------------- write
    makes = []
    linked = Counter()
    for pr in products:
        for f in pr["fits"]:
            linked[(f[0], f[1])] += 1
    for mk, d in cars.makes.items():
        if d["dropped"]:
            continue
        makes.append({"name": mk, "slug": slugify(mk), "home": d["home"],
                      "models": [{"name": m.name, "slug": slugify(m.name), "year_from": m.year_from, "year_to": m.year_to,
                                  "segment": m.segment, "aliases": [a for a in m.aliases[1:] if len(a) > 2][:8],
                                  "products": linked.get((mk, m.name), 0)} for m in cars.by_make[mk]]})
    tree: dict[str, Counter] = defaultdict(Counter)
    for pr in products:
        tree[pr["category"]][pr["subcategory"]] += 1
    order = ["Engine Oil & Fluids", "Filters", "Brakes", "Batteries", "Suspension & Steering", "Lighting", "Ignition",
             "Clutch", "Belts & Pulleys", "Wipers", "Electricals", "Mirrors", "Exhaust", "Car Accessories", "Car Audio",
             "Car Care", "More Parts"]
    cats = [{"name": c, "slug": slugify(c), "children": [{"name": s, "slug": slugify(s if s != c else s + " all"), "products": n}
                                                         for s, n in sorted(tree[c].items(), key=lambda x: -x[1])]}
            for c in sorted(tree, key=lambda c: order.index(c) if c in order else 99)]
    brands = sorted({pr["brand"] for pr in products})
    products.sort(key=lambda pr: (pr["category"], pr["subcategory"], pr["brand"], pr["name"]))
    out = {"_note": "Built by catalogue/unify/build.py. No prices. Do not edit by hand.", "makes": makes, "categories": cats,
           "brands": brands, "products": products}
    (OUT / "catalogue.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    moved = review.update_redirects(old_slugs, products, keymap, CAT.parent / "src" / "lib" / "data" / "part-slug-redirects.json")
    (OUT / "key-map.json").write_text(json.dumps(keymap, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")

    n_var = sum(len(pr["variants"]) for pr in products)
    with_fit = sum(1 for pr in products if pr["fits"])
    rep = ["# Catalogue review, stage 2 (unify)", "",
           f"- Stage-1 items read: {len(prods)}",
           f"- Removed: {sum(removed.values())}",
           *[f"  - {k}: {v}" for k, v in removed.most_common()],
           f"- Sellable items kept: {len(items)}",
           f"- Products after unifying options: {len(products)} ({sum(1 for pr in products if pr['variants'])} have options, {n_var} options in all)",
           f"- Products linked to at least one car model: {with_fit}; marked 'any car' (oils, bulbs by type, horns...): {sum(1 for pr in products if pr['any_car'])}; no car link: {sum(1 for pr in products if not pr['fits'] and not pr['any_car'])}",
           f"- Car makes: {len(makes)}; models: {sum(len(m['models']) for m in makes)}; models with at least one product: {len(linked)}",
           "", "## Products per category", "", "| category | subcategory | products |", "|---|---|---|"]
    for c in cats:
        for s in c["children"]:
            rep.append(f"| {c['name']} | {s['name']} | {s['products']} |")
    rep += ["", "## Products per brand", "", "| brand | products | with car link |", "|---|---|---|"]
    bc, bf = Counter(pr["brand"] for pr in products), Counter(pr["brand"] for pr in products if pr["fits"])
    for b, n in bc.most_common():
        rep.append(f"| {b} | {n} | {bf[b]} |")
    (OUT / "review-v2.md").write_text("\n".join(rep) + "\n", encoding="utf-8")
    return {"products": len(products), "removed": dict(removed), "with_fit": with_fit, "variants": n_var,
            "look_alike_groups": len(alike), "redirects_added": moved}


if __name__ == "__main__":
    print(json.dumps(run(), indent=1))
    sys.exit(0)
