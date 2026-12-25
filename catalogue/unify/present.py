"""How a product is presented to customers: a clean title, a flat specs object and a short description.

Rules (Raghav, 2026-12-01):
- Title = brand + product + one key spec only when it means something to a buyer (battery capacity,
  oil grade, bulb type, belt size, wiper length, spark plug type). No car list, no shop part numbers,
  no dimensions or pack sizes: those live in the specs or the "Fits" list.
- The part number is shown only on the product page. The RM shop code is never shown.
- Specs are a flat JSON object {key: "display value"}; the site prints every non-empty field with a
  label (src/lib/specs.ts). Only facts read from the maker's data go in; nothing is guessed.
- The description is one or two plain sentences: what the part is and what it does. No sales talk.
"""
import re

# --------------------------------------------------------------------------- specs

def _clean(v) -> str | None:
    if v is None:
        return None
    if isinstance(v, (list, tuple)):
        v = ", ".join(str(x) for x in v if str(x).strip())
    if isinstance(v, dict):
        return None
    s = re.sub(r"\s+", " ", str(v)).strip(" ,;")
    if s in ("", "-", "–", "NA", "N/A", "n/a", "none", "None", "0"):
        return None
    return s


def _unit(v: str | None, unit: str) -> str | None:
    """'12' -> '12 V'; '12V' -> '12 V'; '12 V and 24 V' stays."""
    if not v:
        return None
    m = re.fullmatch(r"([\d.,/-]+)\s*(?:" + re.escape(unit.strip()) + r")?", v, re.I)
    return f"{m.group(1)} {unit.strip()}" if m else v


def _cap(s: str | None) -> str | None:
    if not s:
        return s
    return s[0].upper() + s[1:] if not s[:2].isupper() or len(s) < 3 or not s.isupper() else s.capitalize()


def _dims(v: str | None) -> str | None:
    if not v:
        return None
    nums = re.findall(r"\d+(?:\.\d+)?", v)
    if len(nums) == 3:
        return " × ".join(nums) + " mm"
    if len(nums) == 2:
        return " × ".join(nums) + " mm"
    return v


def _terminal(v: str | None) -> str | None:
    if not v:
        return None
    t = v.strip().upper()
    return {"L": "Left", "LEFT": "Left", "R": "Right", "RIGHT": "Right", "L/R": "Left or right"}.get(t, _cap(v.lower()))


def _strip_label(v: str | None, *labels: str) -> str | None:
    if not v:
        return v
    for lb in labels:
        if not lb:
            continue
        v = re.sub(rf"\b{lb}\b\s*", "", v, flags=re.I)
    return _clean(v)


def _join_std(v: str | None, label: str) -> str | None:
    """'API SP; API SN PLUS' -> 'SP, SN PLUS' (the label is already the field name)."""
    v = _strip_label(v, label)
    if not v:
        return None
    parts = [x.strip(" .") for x in re.split(r";|,(?!\d)", v) if x.strip(" .") and not re.search(r"requirement|\btest\b", x, re.I)]
    out = []
    for x in parts:
        if x not in out:
            out.append(x)
    s = ", ".join(out)
    return s if len(s) <= 120 else s[:120].rsplit(",", 1)[0]


def _oil_type(v: str | None) -> str | None:
    if not v:
        return None
    s = v.lower()
    if "semi" in s:
        return "Semi synthetic"
    if "synthetic" in s:
        return "Full synthetic"
    if "mineral" in s:
        return "Mineral"
    return None


def _engines(v: str | None) -> str | None:
    if not v:
        return None
    bits = [b.strip() for b in re.split(r"[,/;]| and ", v.lower()) if b.strip()]
    nice = {"cng": "CNG", "cng/gas": "CNG", "lpg": "LPG", "gas": "CNG", "gasoline": "Petrol"}
    out = []
    for b in bits:
        b = nice.get(b, b.capitalize())
        if b not in out:
            out.append(b)
    return ", ".join(out) or None


def _pieces(v: str | None, sub: str | None = None) -> str | None:
    if not v:
        return None
    s = v.lower()
    m = re.search(r"\b(?:set|pack) of (\d+)", s)
    if m:
        return "Single" if m.group(1) == "1" else f"Set of {m.group(1)}"
    if "pair" in s or re.search(r"\b2\b", s) or "driver + passenger" in s:
        return "Set of 2"
    if s.startswith("set"):
        # a wiper or horn "set" is a pair; a spark plug "set" does not say how many (QA 2026-12-07)
        return "Set" if sub == "Spark Plugs" else "Set of 2"
    if s.startswith("single"):
        return "Single"
    return None


def site_specs(p: dict, sub: str, option_name: str | None) -> dict:
    """Flat {key: display string} from the maker's data fields. Order matters: it is the display order."""
    s = {k: _clean(v) for k, v in (p.get("specs") or {}).items()}
    brand = p["brand"]
    out: dict[str, str | None] = {}

    def put(key, val):
        if val and key not in out:
            out[key] = val

    # range / series first
    rng = s.get("range") or s.get("family") or (s.get("series") if brand not in ("NGK", "Optibelt", "Hella") else None)
    if rng and brand in ("Champion",):
        rng = None
    if rng and brand == "Bosch" and sub == "Horns":
        rng = None
    if rng:
        rng = re.sub(r"\s*\(.*?\)\s*", " ", rng).strip()
        put("range", rng if not rng.isupper() or len(rng) <= 4 else rng.title())
    if brand == "NGK" and s.get("series"):
        put("type", re.sub(r"\s*\(.*\)", "", s["series"]))
    if s.get("laser_iridium_type"):
        put("electrode", re.sub(r"^Laser Iridium\s*-\s*", "", s["laser_iridium_type"]))

    if sub == "Car Batteries":
        # the maker's battery model (Exide ML38B20L, Uno Minda ER-3800L) tells same-range batteries apart; the
        # title rule allows the battery model. Amaron's long AAM- codes are shop part numbers, not models.
        pn = (p.get("part_number") or "").strip()
        put("model", s.get("model_code") or (pn if brand in ("Exide", "Uno Minda", "SF Sonic") and pn and len(pn) <= 16 else None))
        put("capacity", _unit(s.get("capacity_ah"), "Ah"))
        put("voltage", _unit(s.get("voltage"), "V"))
        put("cold_cranking", _unit(s.get("cca"), "A"))
        put("battery_size", s.get("jis_size") or s.get("din_size"))
        put("terminal", _terminal(s.get("terminal") or s.get("terminal_layout")))
        put("dimensions", _dims(s.get("dimensions_lxbxh_mm") or s.get("dimensions_lxwxh_mm")))
        put("weight", s.get("weight"))
        put("warranty", _unit(s.get("warranty_months"), "months"))
        return {k: v for k, v in out.items() if v}

    # oils and fluids
    put("viscosity", s.get("viscosity"))
    put("oil_type", _oil_type(s.get("oil_type")))
    put("grade", s.get("grade") if (s.get("grade") or "").upper().startswith("DOT") else None)
    put("grade", s.get("standard") or (s.get("spec") if (s.get("spec") or "").upper().startswith("DOT") else None))
    put("api", _join_std(s.get("api"), "API"))
    put("acea", _join_std(s.get("acea"), "ACEA"))
    put("ilsac", _join_std(s.get("ilsac"), "ILSAC"))
    put("jaso", _join_std(s.get("jaso"), "JASO"))
    put("for_engines", _engines(s.get("fuel") or s.get("engine_type") or s.get("fuel_type")))
    appr = s.get("oem_approvals")
    if appr and len(appr) <= 200 and not re.search(r"approved for|approved by|genuine", appr, re.I):
        put("approvals", _join_std(appr, ""))

    # lighting
    bt = s.get("bulb_type") or s.get("designation")
    if bt:
        bt = re.sub(r"^LED-HL\s*", "", bt).strip("[]~ ")
        bt = bt.replace("[~", "").replace("]", "").replace("~", "")
    ece = s.get("ece_category")
    put("bulb_type", bt or (ece if ece and ece != "-" else None))
    put("use", _cap(s.get("application")) if sub in ("Bulbs", "LED Bulbs") and s.get("application") and len(s["application"]) < 40 else None)
    put("technology", s.get("technology") if s.get("technology") and s["technology"].upper() in ("LED", "HALOGEN", "XENON", "HID") else None)
    put("base", s.get("base") or s.get("cap") or s.get("lamp_base"))
    put("power", _unit(s.get("wattage") or s.get("nominal_wattage") or s.get("power"), "W"))
    put("colour_temperature", _unit(s.get("colour_temperature_k") or s.get("color_temperature"), "K"))
    put("light_output", _unit(s.get("lumens") or s.get("nominal_luminous_flux"), "lm"))
    put("life", (s.get("life_hours") or "").replace("hrs", "hours") or None)
    put("colour", _cap((s.get("colour") or "").lower()) or None)
    motor = s.get("motor")
    if motor and re.search(r"motor", motor, re.I):
        put("levelling_motor", "No" if re.search(r"w/?o|without", motor, re.I) else "Yes")

    # horns
    put("horn_type", _cap(s.get("horn_type")))
    put("tone", _unit(s.get("frequency_hz") or s.get("tone_hz"), "Hz"))
    put("sound_level", _unit(s.get("sound_level_dba"), "dB(A)"))
    dia = s.get("diameter") or (s.get("diameter_mm") and f"{s['diameter_mm']} mm") or (s.get("diameter_cm") and f"{s['diameter_cm']} cm")
    put("diameter", dia)
    put("current", s.get("current"))
    if sub != "Car Batteries":
        put("voltage", _unit(s.get("voltage") or s.get("nominal_voltage") or s.get("voltage_current"), "V"))
    put("pieces", _pieces(s.get("pieces") or s.get("set_or_single") or (s.get("pack_size") if brand == "Bosch" and sub in ("Horns", "Wiper Blades", "Spark Plugs") else None), sub))

    # wipers
    size_in = s.get("size_inches") or s.get("length")
    if sub == "Wiper Blades" and size_in:
        put("length", re.sub(r'"', "", size_in).strip() + " inch" if not re.search(r"inch|mm", size_in, re.I) else size_in)
    if sub == "Wiper Blades" and s.get("size_mm"):
        put("length", f"{s['size_mm']} mm")
    if s.get("size") and sub in ("Wiper Blades", "Speakers", "Music Systems"):
        put("size", re.sub(r'\s*"$', " inch", s["size"].replace("Inch", "inch")))

    # spark plugs
    if sub == "Spark Plugs":
        put("plug_type", s.get("plug_code"))
        mat = s.get("plug_material_series")
        put("electrode", mat if mat and len(mat) < 30 else None)

    # belts
    if brand == "Optibelt":
        if s.get("profile"):
            put("profile", s["profile"])
        put("ribs", s.get("ribs"))
        put("length", _unit(s.get("effective_length_mm"), "mm"))

    # suspension, brakes, clutch
    pos = s.get("position") or s.get("axle")
    put("position", _cap(pos.lower()) if pos else None)
    if s.get("damper_type"):
        put("damper", _cap(s["damper_type"]) + (" filled" if s["damper_type"].lower() == "gas" else ""))
    # round 7 (QA): the maker's own printed words for brakes, suspension and filters
    if s.get("model_version") and not s.get("version"):
        put("version", _cap(s["model_version"]))
    put("strut_type", _cap(s.get("strut_type")))
    put("kit_type", _cap(s.get("kit_type")))
    put("bearing", _cap(s.get("bearing")))
    put("material", _cap(s.get("material")))
    put("pad_type", _cap(s.get("pad_type")))
    put("friction_material", _cap(s.get("friction_material")))
    put("wear_indicator", _cap(s.get("wear_indicator")))
    put("abs", _cap(s.get("abs")))
    put("booster_size", s.get("booster_size"))
    put("gas_spring_type", _cap(s.get("gas_spring_type")))
    put("fitted_to", _cap(s.get("fitted_to")))
    put("steering", _cap(s.get("steering")))
    if sub.endswith("Filters"):
        put("filter_design", _cap(s.get("filter_design")))
        put("media", _cap(s.get("media")))
    for k, lab in (("width_mm", "width"), ("height_mm", "height"), ("thickness_mm", "thickness")):
        if s.get(k):
            put(lab, _unit(s[k], "mm"))

    # filters
    if sub.endswith("Filters"):
        put("dimensions", _dims(s.get("dimensions_mm")))
        if s.get("kit_contents"):
            put("contents", s["kit_contents"].replace(" x", " ×"))
    else:
        put("dimensions", _dims(s.get("dimensions_mm")))

    put("warranty", _unit(s.get("warranty_months"), "months"))
    if "position" not in out and sub not in NO_POSITION:
        put("position", _name_position(p.get("name") or ""))
    return {k: v for k, v in out.items() if v}


# round 9 (QA): position read from the maker's own product name when the data has no position field
NO_POSITION = {"Engine Oil", "Gear Oil", "Coolant", "Brake Fluid", "Additives & Other Fluids", "Cleaners & Polish",
               "Car Batteries", "Spark Plugs", "Bulbs", "LED Bulbs", "Floor Mats", "Car Covers", "Music Systems"}


def _name_position(n: str) -> str | None:
    n = " " + re.sub(r"[()\[\],/&-]", " ", n.lower()) + " "
    fr = [w for w in ("front", "rear") if f" {w} " in n]
    lr = [w for w, pats in (("left", (" left ", " lh ", " l h ")), ("right", (" right ", " rh ", " r h "))) if any(x in n for x in pats)]
    if len(fr) != 1 and len(lr) == 0:
        return None
    a = fr[0].title() if len(fr) == 1 else None
    b = None if not lr else ("left and right" if len(lr) == 2 else lr[0])
    if a and b:
        return f"{a}, {b}"
    return a or (b[0].upper() + b[1:] if b else None)


# --------------------------------------------------------------------------- titles

def _drop_codes(t: str, codes: list[str]) -> str:
    for c in sorted({c for c in codes if c and len(c) >= 3}, key=len, reverse=True):
        t = re.sub(r"(?<![\w-])" + re.escape(c) + r"(?![\w-])", " ", t, flags=re.I)
        compact = re.sub(r"[\s-]", "", c)
        if len(compact) >= 5:
            t = re.sub(r"(?<![\w-])" + r"[\s-]?".join(map(re.escape, compact)) + r"(?![\w-])", " ", t, flags=re.I)
    return t


def _tidy(t: str) -> str:
    t = re.sub(r"\(\s*\)", " ", t)
    t = re.sub(r"\s+,", ",", t)
    t = re.sub(r",\s*,+", ",", t)
    t = re.sub(r"\s{2,}", " ", t)
    t = re.sub(r"[\s,;:/(\-–|]+$", "", t.strip())
    t = re.sub(r"^\W+", "", t)
    if t.count("(") > t.count(")"):
        t = t[: t.rfind("(")].rstrip(" ,")
    return t.strip()


KEEP_CAPS = {"LED", "HID", "ABS", "OFC", "CCA", "ATF", "CVT", "DCT", "AGM", "EFB", "DPF", "DFI", "CNG", "LPG", "SUV", "MPV", "TUV", "XUV", "GFX", "USB", "AUX", "WIFI"}


def _decap(t: str, brand: str) -> str:
    """'Industrial GREASE' -> 'Industrial Grease'; short codes and known abbreviations stay."""
    def fix(m):
        w = m.group(0)
        return w if w in KEEP_CAPS or w.lower() in brand.lower() else w.capitalize()
    return re.sub(r"\b[A-Z]{5,}\b", fix, t)


def title(base: str, p: dict, sub: str, specs: dict, side: str | None = None) -> str:
    """Clean customer title from the stage-2 base name (already without the car list)."""
    brand = p["brand"]
    s = p.get("specs") or {}
    pn = p.get("part_number") or ""
    codes = [pn, *(p.get("alt_part_numbers") or []), *(p.get("name_raw") or [])[:0]]
    t = base

    # Batteries: brand + range + "Car Battery" + capacity (or the battery's own model name)
    if sub == "Car Batteries":
        rng = specs.get("range")
        rng = re.sub(r"\b(battery|batteries)\b", "", rng or "", flags=re.I).strip()
        rng = rng.title() if rng.isupper() else rng
        rng = re.sub(rf"^{re.escape(brand)}\s+", "", rng, flags=re.I)
        name = f"{brand} {rng} Car Battery" if rng and rng.lower() != brand.lower() else f"{brand} Car Battery"
        if brand == "Uno Minda":
            name = "Uno Minda Energie Car Battery"
        key = specs.get("capacity", "").replace(" ", "") or specs.get("model") or (re.search(r"\b(\d{2,3}[A-Z]\d{2}[LR]?)\b", base) or [None, None])[1]
        if not key and brand == "Amaron" and specs.get("warranty"):
            key = None
        return _tidy(f"{name} {key or ''}")

    # oils: keep range + grade, drop pack sizes and printed standards
    if p.get("category") in ("Engine Oil & Fluids",) or sub in ("Engine Oil", "Gear Oil"):
        t = re.sub(r",\s*(API|ACEA|ILSAC)\b.*$", "", t)
        t = re.sub(r"\s*[-–]?\s*\b\d+(\.\d+)?\s?(L|Ltr|ml|kg|KG|g)\b", " ", t)
        t = re.sub(r"\bOIL\b", "Oil", t)
        t = re.sub(r"\bDot\b", "DOT", t)
        t = _drop_codes(t, codes)
        return _tidy(t)

    t = _drop_codes(t, codes if sub not in ("Spark Plugs", "Fan & Drive Belts", "Timing Belts & Kits") else [])

    # dimensions, pack counts, "single/set" noise and repeated "Universal"
    t = re.sub(r",?\s*\d{2,4}\s*[x×]\s*\d{1,4}(\s*[x×]\s*\d{1,4})?\s*mm\b", " ", t, flags=re.I)
    t = re.sub(r"\bset of (\d) pcs\b", r"Set of \1", t, flags=re.I)
    if brand == "Gabriel":
        t = re.sub(r"\s*\([^()]*\)\s*$", "", t)
    k = t.lower().rfind(brand.lower())
    if k > 0:                                   # a source row with the name pasted twice
        t = brand + t[k + len(brand):]
    t = re.sub(r"\s*[-–]?\s*\b\d+(\.\d+)?\s?(ml|l|ltr|g|kg)\b", " ", t, flags=re.I)
    t = re.sub(r"(?<!of )\b1 pc\b|(?<!of )\b\d+ pcs?\b", " ", t)
    t = re.sub(r"\s+Universal\b", " ", t)
    t = re.sub(r",\s*single\b", "", t, flags=re.I)
    t = re.sub(r",\s*set\b(?! of)", ", Set", t)
    t = re.sub(r"\bSuspesion\b", "Suspension", t)

    if sub == "Spark Plugs":
        if brand == "Bosch":
            m = re.search(r"Bosch (\w+) Spark Plug.*?\b([A-Z]{2,}[A-Z0-9 -]*\d[A-Z0-9-]*)\b", t)
            kind = re.search(r"Bosch (\w+) Spark Plug", t)
            mat = re.search(r"\b(Nickel|Platinum|Iridium|Double Platinum|Double Iridium)\b", t)
            code = m.group(2).strip() if m else ""
            t = f"Bosch {mat.group(1) if mat else (kind.group(1) if kind else '')} Spark Plug {code}"
        return _tidy(t)

    if brand == "Hella" and sub == "Horns":
        kind = "Disc Horn" if re.search(r"disc", t, re.I) else "Horn"
        tone = specs.get("tone")
        pieces = "Set" if specs.get("pieces") == "Set of 2" or re.search(r"set of 2|2 x", base, re.I) else ""
        t = f"Hella {kind}{', ' + pieces if pieces else ''}{', ' + tone if tone else ''}"
        return _tidy(t)

    if sub == "Wiper Blades" and specs.get("length") and "inch" not in t.lower() and '"' not in t:
        t = f"{t}, {specs['length']}"
    if sub == "Cabin Filters" or sub == "Air Filters":
        t = re.sub(r"\bEngine Air Filter\b", "Air Filter", t)

    if brand == "Lumax" and sub in ("Bulbs", "LED Bulbs"):
        m = re.search(r"\((.*)\)", t)
        inner = re.sub(r"\s+", " ", re.sub(r"\(.*?\)|\b12V\b,?|Flb\b", " ", m.group(1))).strip(" ,") if m else ""
        bt = specs.get("bulb_type")
        if bt and sub == "Bulbs":
            t = f"Lumax {bt} Bulb" + (f", {specs['power'].replace(' ', '')}" if specs.get("power") else "")
        elif inner:
            inner = re.sub(r"\bPsx\b", "PSX", inner)
            t = f"Lumax {inner}" if re.search(r"bulb|kit", inner, re.I) else f"Lumax {inner} Bulb"
        return _tidy(t)
    if brand == "Uno Minda" and sub == "LED Bulbs":
        t = re.sub(r"\s*White Light\b", "", t.split(",")[0])
        if re.fullmatch(r"H\d+[A-Z]?|9\d{3}|HB\d", pn or ""):
            t = f"{t} {pn}"
        return _tidy(t.replace("Premium Car LED", "Premium LED"))
    t = t.replace("[~", "").replace("]", "")
    t = re.sub(r"\bLED (\S+(?: \S+)?) LED Bulb\b", r"LED \1 Bulb", t)
    # Lumax descriptions in brackets: keep the meaning, drop raw codes and voltages
    t = re.sub(r"\(Flb ", "(", t)
    t = re.sub(r"\b12V\b,?\s*", "", t) if sub in ("Bulbs", "LED Bulbs") and brand == "Lumax" else t
    t = re.sub(r"\(\s*([^()]*?)\s*\(([^()]*)\)\s*([^()]*)\)", r"(\1 \3)", t)

    t = _decap(t, brand)
    if t.strip().lower() == brand.lower():
        t = f"{brand} Battery" if brand == "Amaron" else f"{brand} {sub.rstrip('s')}"
    # Galio / Uno Minda colour suffixes " - Beige" -> ", Beige"
    t = re.sub(r"\s+-\s+(?=[A-Z][a-z]+$)", ", ", t)
    return _tidy(t)


# --------------------------------------------------------------------------- description

WHAT = {
    "Car Batteries": "Starts the engine and powers the car's electricals when the engine is off.",
    "Engine Oil": "Lubricates and protects the engine's moving parts.",
    "Gear Oil": "Lubricates the gearbox or differential.",
    "Coolant": "Keeps the engine at the right temperature and protects the cooling system from corrosion.",
    "Brake Fluid": "Carries pedal pressure to the brakes. Use the DOT grade printed on your car's reservoir cap.",
    "Additives & Other Fluids": None,
    "Air Filters": "Cleans the air going into the engine.",
    "Cabin Filters": "Cleans the air that comes into the cabin through the AC and heater vents.",
    "Fuel Filters": "Stops dirt and water in the fuel from reaching the engine.",
    "Oil Filters": "Removes dirt from the engine oil. Usually changed with every oil change.",
    "Other Filters": None,
    "Brake Pads": "Grip the brake disc to slow the car. Usually replaced as a set for one axle.",
    "Brake Shoes": "Press against the drum to slow the car on drum brakes.",
    "Brake Discs": "The rotor the brake pads grip to stop the wheel.",
    "Brake Cylinders & Calipers": "Turns brake fluid pressure into the force that applies the brakes.",
    "Brake Hoses & Cables": "Carries brake fluid or the handbrake pull to the wheel.",
    "Brake Parts": None,
    "Clutch Cables & Cylinders": "Part of the clutch system that connects the pedal to the clutch.",
    "Fan & Drive Belts": "Drives the alternator, AC and other engine accessories. Match the size printed on your old belt.",
    "Timing Belts & Kits": "Keeps the engine's camshaft and crankshaft in time.",
    "Spark Plugs": "Lights the fuel in a petrol or CNG engine.",
    "Bulbs": "Match the bulb type to the one in your car's lamp.",
    "LED Bulbs": "Match the bulb type to the one in your car's lamp.",
    "Headlights": "Complete headlight unit.",
    "Tail Lights": "Complete tail light unit.",
    "Fog Lamps": "Low-mounted lamp for fog, rain and dusty roads.",
    "Indicators & Other Lamps": None,
    "Shock Absorbers": "Controls the bounce of the springs for a steady ride and grip.",
    "Struts": "Holds the car up on its spring and controls the bounce in one unit.",
    "Ball Joints": "The pivot between the suspension arm and the wheel hub.",
    "Tie Rod Ends": "Connects the steering to the wheel. Worn ones cause loose steering and uneven tyre wear.",
    "Stabiliser Links": "Connects the anti-roll bar to the suspension to cut body roll in corners.",
    "Control Arms": "Links the wheel hub to the car body and lets the wheel move up and down.",
    "Bushes": "Rubber or PU cushion in the suspension that absorbs knocks and noise.",
    "Mounts": "Holds a part to the body and soaks up vibration.",
    "Springs": None,
    "Gas Springs": "Gas-filled strut that lifts and holds the bonnet or tailgate open.",
    "Drive Shafts": "Carries drive from the gearbox to the wheel through its CV joints.",
    "Steering Parts": None,
    "Suspension Kits": "A set of suspension parts for one car.",
    "Suspension Parts": None,
    "Horns": None,
    "Wiper Blades": "Clears rain from the windscreen. Match the blade length to your car.",
    "Side Mirrors": None,
    "Floor Mats": "Protects the car's floor from dirt and water.",
    "Car Covers": "Protects the car's paint from dust, sun and rain when parked.",
}


# round 9 (QA): what the part is, read from the product name, for mixed subcategories that have no single sentence.
# First match wins; plain facts only.
KIND = [
    (r"\babs\b|ehcu|modulator", "Anti-lock brake unit that stops the wheels locking under hard braking."),
    (r"master cyl", "Turns pedal pressure into brake fluid pressure for the brakes."),
    (r"booster", "Uses engine vacuum to make the brake pedal lighter to press."),
    (r"wheel cyl", "Pushes the brake shoes against the drum on drum brakes."),
    (r"caliper", "Holds the brake pads and presses them onto the disc."),
    (r"slave cyl|clutch cyl", "Works the clutch from the pedal through hydraulic pressure."),
    (r"brake hose|hose", "Flexible line that carries fluid to the wheel."),
    (r"sliding pin|guide pin|carrier kit|hardware kit|anti.?rattle|clip|spring kit", "Small fitting parts that keep the brakes quiet and sliding freely. Usually replaced with the pads or shoes."),
    (r"repair kit|seal kit|cup kit|rubber kit", "Seals and small parts to rebuild a worn unit."),
    (r"valve", "Valve that controls brake fluid pressure."),
    (r"sensor", "Sensor that reports to the car's control unit."),
    (r"power steering|steering pump", "Part of the power steering that makes the steering light to turn."),
    (r"steering rack|rack and pinion|rack assy|steering gear", "Turns the steering wheel's movement into the wheels' movement."),
    (r"rack end|inner tie rod|axial", "Inner steering joint between the steering rack and the tie rod end."),
    (r"steering column|intermediate shaft|steering shaft", "Shaft that connects the steering wheel to the steering rack."),
    (r"evaporator", "The AC's cooling coil behind the dashboard."),
    (r"condenser", "The AC's radiator at the front of the car that releases the heat."),
    (r"compressor", "Pumps refrigerant around the AC system."),
    (r"blower", "Fan that pushes air through the AC and heater vents."),
    (r"expansion valve|receiver.?drier|\bdrier", "Part of the AC system that controls and cleans the refrigerant."),
    (r"alternator", "Charges the battery and powers the electricals while the engine runs."),
    (r"starter", "Turns the engine over to start it."),
    (r"clutch (?:kit|set)|clutch plate|pressure plate|release bearing", "Clutch parts that connect and disconnect the engine from the gearbox."),
    (r"piston ring|\brings?\b", "Seals the piston in the cylinder to keep compression and control oil."),
    (r"piston", "Moves in the cylinder and turns combustion into motion."),
    (r"side repeater|repeater", "Side indicator lamp on the wing or mirror."),
    (r"indicator|blinker|turn (?:signal|lamp|light)", "Flashing turn indicator lamp."),
    (r"parking (?:lamp|light)", "Front parking and position lamp."),
    (r"reverse lamp|reversing", "Lights up behind the car when reverse is selected."),
    (r"number plate|licen[cs]e", "Lights the rear number plate."),
    (r"brake light|stop lamp|high mount", "Extra stop lamp that lights when braking."),
    (r"drl|day ?time", "Daytime running lamp."),
    (r"reflector", "Reflector that makes the car visible in other cars' lights."),
    (r"side mirror|rear view mirror|\bmirror\b|orvm", "Outside rear view mirror."),
    (r"horn", "Electric horn."),
    (r"wiper", "Clears rain from the windscreen. Match the blade length to your car."),
    (r"music system|stereo|receiver|media player|head unit", "In-dash music system for the car."),
    (r"speaker|tweeter", "Car speaker."),
    (r"amplifier|subwoofer|woofer", "Adds power and bass to the car's sound system."),
    (r"camera", "Camera that shows the view behind the car on a screen."),
    (r"charger|usb", "In-car charger that runs from the car's 12 V socket."),
    (r"fuel system|injector clean|fuel additive|petrol|diesel (?:purge|treat|additive)", "Fuel additive that keeps the fuel system clean."),
    (r"engine flush|oil flush", "Cleans out old oil deposits before an oil change."),
    (r"oil (?:treat|additive|stop|leak)|engine (?:treat|protect)|ceratec|mos2", "Additive mixed into the engine oil."),
    (r"radiator|cool(?:ant|ing) system|leak stop", "Additive or cleaner for the cooling system."),
    (r"grease", "Grease for lubricating joints, bearings and contacts."),
    (r"wash|shampoo", "Car wash shampoo for the paint."),
    (r"polish|wax|shine|gloss", "Polish or wax that cleans and protects the paint."),
    (r"dashboard|interior|upholster|leather|plastic", "Cleans and refreshes the interior."),
    (r"tyre|tire", "Cleans and shines the tyres."),
    (r"glass|windscreen|screen wash", "Keeps the glass clean and clear."),
    (r"brake clean|parts clean|contact clean|degreas|cleaner", "Spray cleaner for parts and surfaces."),
    (r"rust|penetrat|multi.?purpose spray|lubricant spray", "Spray that loosens rust and lubricates."),
    (r"spring", "Spring that carries the car's weight and soaks up bumps."),
    (r"air freshener|perfume|fragrance", "Air freshener for the cabin."),
    (r"seat cover", "Covers and protects the seats."),
    (r"steering cover", "Grip cover for the steering wheel."),
    (r"cushion|pillow", "Comfort cushion for the seat."),
    # round 10 (QA): kinds that still had no description
    (r"back plate", "The plate the drum brake's shoes and wheel cylinder are mounted on."),
    (r"brake assembly", "Complete brake unit for one wheel, ready to fit."),
    (r"reservoir cap|cap reservoir", "Cap for the brake fluid reservoir."),
    (r"grommet", "Rubber seal between the fluid reservoir and the master cylinder."),
    (r"reservoir filter", "Strainer inside the brake fluid reservoir."),
    (r"fluid level", "Warns on the dashboard when the brake fluid runs low."),
    (r"reservoir", "Holds the fluid for the brake master cylinder."),
    (r"column assembly|i.?shaft", "Shaft that connects the steering wheel to the steering rack."),
    (r"drag link|idler arm|toe bar", "Steering linkage that passes the steering movement to the wheels."),
    (r"steering (?:manual )?assembly|gear assembly", "Turns the steering wheel's movement into the wheels' movement."),
    (r"\bboot\b", "Protective boot that keeps dirt and water out."),
    (r"lamp lens", "Replacement lens for the lamp."),
    (r"tail light|back lamp", "Complete tail light unit."),
    (r"headlight", "Complete headlight unit."),
    (r"room lamp|roof lamp", "Cabin light inside the car."),
    (r"combination lamp", "Front lamp unit that combines the parking light and indicator."),
    (r"transmission filter", "Filters the automatic gearbox fluid."),
    (r"steering oil filter", "Filters the power steering fluid."),
    (r"cng filter", "Removes oil and dirt from the CNG before it reaches the engine."),
    (r"glow plug", "Heats the combustion chamber so a diesel engine starts easily when cold."),
    (r"ignition coil", "Makes the high voltage the spark plugs need."),
    (r"cooling fan", "Pulls air through the radiator to cool the engine."),
    (r"\brelay\b", "Electrical switch that lets a small current control a larger one."),
    (r"fuse holder", "Holds an inline fuse to protect the wiring."),
    (r"door edge guard", "Strip that protects the door edge from chips and knocks."),
    (r"bumper corner", "Guards the bumper corners against scratches."),
    (r"finger guard", "Protects the paint behind the door handle from fingernail scratches."),
    (r"tissue box", "Tissue box made for the car."),
    (r"dustbin|garbage", "Small bin for the car."),
    (r"ashtray", "Ashtray for the car."),
    (r"rca", "Signal cable between the music system and the amplifier."),
    (r"gauge .*cable", "Power cable for a car amplifier."),
    (r"damping sheet", "Sound-deadening sheet that cuts panel vibration and road noise."),
    (r"air purifier filter", "Replacement filter for the car air purifier."),
    (r"air purifier", "Cleans the air inside the cabin."),
    (r"dashcam", "Records the road ahead while you drive."),
    (r"rear seat entertainment", "Screen for rear seat passengers."),
    (r"microfib", "Soft cloth for cleaning and drying without scratching."),
    (r"de-?mister|anti-?fog", "Stops the windscreen fogging up."),
    (r"\brat\b", "Spray that keeps rats away from the wiring and hoses."),
    (r"throttle body", "Cleans the throttle body."),
    (r"silicon", "Lubricates and protects rubber and plastic parts."),
    (r"copper paste|ceramic paste", "Anti-seize paste for bolts and brake parts."),
    (r"tar remover", "Removes tar spots from the paint."),
    (r"adblue|\bdef\b", "For cars that use diesel exhaust fluid (AdBlue)."),
    (r"stop leak", "Additive that helps seal small leaks."),
    (r"smoke", "Additive that cuts exhaust smoke."),
    (r"octane", "Raises the petrol's octane rating."),
    (r"lifter", "Additive that quietens noisy hydraulic tappets."),
    (r"pedal rubber", "Rubber pad for the pedal."),
    (r"silencer rubber", "Rubber hanger that holds the silencer and soaks up vibration."),
    (r"wheel seal", "Seal that keeps grease in and dirt out at the wheel hub."),
    (r"fuel tank cap", "Cap for the fuel tank."),
]


def _kind(name: str) -> str | None:
    n = name.lower()
    for pat, text in KIND:
        if re.search(pat, n):
            return text
    return None


def description(name: str, p: dict, sub: str, specs: dict, n_fits: int) -> str | None:
    bits = []
    what = WHAT.get(sub)
    if not what and sub not in ("Car Batteries", "Engine Oil", "Gear Oil"):
        what = _kind(name)
    if sub == "Oil Filters" and re.search(r"steering|transmission|gear", name, re.I):
        what = _kind(name) if re.search(r"steering oil filter", name, re.I) else None
    if sub == "Brake Cylinders & Calipers" and re.search(r"master|booster", name, re.I):
        what = "Turns your push on the brake pedal into fluid pressure that works the brakes."
    if what:
        bits.append(what)
    w = specs.get("warranty")
    if w:
        bits.append(f"Comes with the maker's {w.replace(' months', '-month')} warranty.")
    if p.get("genuine"):
        bits.append("Genuine part.")
    return " ".join(bits) or None
