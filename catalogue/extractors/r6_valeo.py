"""r6 Valeo Service India (valeoservice.in -> FlippingBook flipbooks on valeoservice.cld.bz): official Valeo catalogues.
  * VS India Electrical Catalogue 2025 : PC alternator + PC starter cross-reference tables (Valeo assembly no., OES refs, engine, volts, amps)
  * VS India Thermal Catalogue 2024-25 : blower motor, AC compressor, condenser, condenser fan, evaporator, radiator fan
-> research/r6-valeo.jsonl.   No prices exist in these books.
Run (from catalogue/):  python3 -I extractors/r6_valeo.py fetch     (<=1 req/s; cache under inputs/r6/valeo/, uses extractors/web_valeo_sign.cjs for the signed SVG url)
                        python3 -I extractors/r6_valeo.py build
Reads the per-page SVG vector layers (positioned text) via the existing helper web_valeo_svgtext (read-only import)."""
import sys, re, json, time, subprocess, pathlib, collections
ROOT = pathlib.Path(__file__).resolve().parents[1]
D = ROOT / "inputs/r6/valeo"
OUT = ROOT / "research/r6-valeo.jsonl"
UA = {"User-Agent": "RaghavMotors-catalogue/1.0"}
BOOKS = {"thermal": ("VS-India-Thermal-Catalogue-Revised", 18),
         "electrical": ("VS-India-Electrical-Catalogue-RGB-cdr", 14)}   # pages 15+ (spares/HD) not needed
BASE = "https://valeoservice.cld.bz/"

def fetch():
    import requests
    D.mkdir(parents=True, exist_ok=True)
    for key, (slug, n) in BOOKS.items():
        p1 = D / f"{slug}.1.html"
        if not p1.exists():
            time.sleep(1.1); r = requests.get(f"{BASE}{slug}/1/", headers=UA, timeout=40); p1.write_text(r.text)
        bid = re.search(r"https://cld\.bz/(?!Scripts|__oembed|bookdata)(\w+)", p1.read_text()).group(1)
        u = subprocess.run(["node", str(ROOT / "extractors/web_valeo_sign.cjs"), bid, "2"], capture_output=True, text=True, timeout=120).stdout.strip().splitlines()[-1]
        if u == "NONE": print(key, "no svg"); continue
        base = u.split("page-vectorlayers/")[0]; q = u.split(".svg", 1)[1]
        d = D / "svg" / key; d.mkdir(parents=True, exist_ok=True)
        for p in range(1, n + 1):
            if (d / f"{p:04d}.svg").exists(): continue
            time.sleep(1.05)
            r = requests.get(f"{base}page-vectorlayers/{p:04d}.svg{q}", headers=UA, timeout=40)
            if r.status_code == 200: (d / f"{p:04d}.svg").write_text(r.text, encoding="utf-8")
            else: print(key, p, r.status_code)

def lines(key, page):
    sys.path.insert(0, str(ROOT / "extractors"))
    import web_valeo_svgtext as S
    S.CACHE = D / "svg"
    its = S.items(key, page)
    return S.rows(its) if its else []

# ------------------------------------------------------------------ fitment text
MAKES = {"MARUTI": "Maruti Suzuki", "SUZUKI": "Maruti Suzuki", "FIAT": "Fiat", "FORD": "Ford", "HYUNDAI": "Hyundai", "KIA": "Kia", "MAHINDRA": "Mahindra",
         "RENAULT": "Renault", "NISSAN": "Nissan", "DATSUN": "Datsun", "TATA": "Tata", "TOYOTA": "Toyota", "HONDA": "Honda", "CHEVROLET": "Chevrolet",
         "GM": "Chevrolet", "SKODA": "Skoda", "VOLKSWAGEN": "Volkswagen", "MG": "MG", "JEEP": "Jeep", "AUDI": "Audi", "MERCEDES": "Mercedes-Benz", "BMW": "BMW",
         "MITSUBISHI": "Mitsubishi", "ISUZU": "Isuzu", "FORCE": None, "EICHER": None, "SWARAJ": None, "MAZDA": None, "BOBCAT": None, "JCB": None, "CITROEN": "Citroen", "OPEL": "Opel", "PEUGEOT": "Peugeot", "LAND": "Land Rover", "VOLVO": "Volvo", "PORSCHE": "Porsche", "MINI": "Mini", "JAGUAR": "Jaguar", "LEXUS": "Lexus"}
YEAR = re.compile(r"\(?\s*((?:19|20)\d\d)(?:\.\d\d)?\s*[-–]\s*((?:19|20)?\d\d|Now)?(?:\.\d\d)?\s*\)?", re.I)
def parse_year(seg):
    m = YEAR.search(seg)
    if not m: return None, None
    a = int(m.group(1)); b = m.group(2)
    if not b: return a, None
    if b.lower() == "now": return a, None
    b = int(b); b = b if b > 100 else (a // 100) * 100 + b
    return a, b
STOP = re.compile(r"^(\d\.\d|\(?(19|20)\d\d|\d+(ST|ND|RD|TH)$|GEN$|&$|F_L$|\(?\d+\.|\(NON|1ST|2ND|3RD|4TH|5TH|6TH|\(.*\)$|-$|PETROL|DIESEL)", re.I)
def model_of(seg):
    toks = seg.replace("_", "/").split(); out = []
    for t in toks:
        t2 = t.replace("/", "_")
        if out and STOP.match(t2): break
        if not out and re.match(r"^\(?\d\.\d|^\(?(19|20)\d\d", t): return None
        out.append(t)
    m = " ".join(out).strip(" -&")
    return m or None
def nice(m):
    ws = []
    for w in m.split():
        if re.match(r"^[iI]\d+$", w): ws.append("i" + w[1:])
        elif re.match(r"^[A-Z]+\d+[A-Z]*$|^\d+[A-Za-z]+$", w) or w.isdigit() or w in ("XUV500","XUV300","TUV300","KUV100","ZDI","EV","TT","GT"): ws.append(w)
        elif "/" in w or "-" in w: ws.append("/".join(x.capitalize() for x in w.split("/")))
        else: ws.append(w.capitalize())
    return " ".join(ws)
def split_segments(text):
    t = text.replace("F/L", "F_L")
    segs = [s.strip() for s in re.split(r"\s*/\s*", t) if s.strip()]
    return segs
def make_chain(line_txt):
    """if line starts with one or more make words joined by '/', return (makes list, remainder)"""
    toks = line_txt.split(); makes = []; i = 0
    while i < len(toks):
        w = toks[i].rstrip("/").upper()
        if w in MAKES and not (w in ("LAND","FORCE") ):
            makes.append(MAKES[w]); i += 1
            if i < len(toks) and toks[i] == "/": i += 1
        else: break
    return makes, " ".join(toks[i:])

def x_of(r, lo, hi): return [(x, t) for x, _, t, _x2 in r if lo <= x < hi]
def txt(items): return " ".join(t for _, t in sorted(items))

def alt_start_cols(d):
    return d

SEGMENT = lambda s: "car"

# ---------------------------------------------------------------- cross-reference tables
def xref(key, pages, kind):
    cfg = {"alternator": dict(fuel=(205, 262), eng=(262, 310), volt=(312, 335), amp=(345, 366), oes=(374, 445), tech=(445, 515), techx=448, asm=(493, 540)),
           "starter": dict(fuel=(195, 250), eng=(250, 290), volt=(290, 322), amp=(325, 348), oes=(350, 420), tech=(420, 480), techx=427, asm=(470, 520))}[kind]
    recs = []; chain = []; cur = None
    for pg in pages:
        chain_page = chain
        for y, r in lines(key, pg):
            fit_txt = txt(x_of(r, 40, cfg["fuel"][0]))
            if y > 700 and not fit_txt.strip(): continue
            volt = [t for x, t in x_of(r, *cfg["volt"]) if re.fullmatch(r"\d+(\.\d)?", t)]
            if y > 690 and not volt and re.match(r"(SUITABLE|PART|FRONT|OES|REFERENCE|ASSY)", fit_txt + " " + txt(x_of(r, 0, 5000))): continue
            mk, rest = make_chain(fit_txt)
            only_make = bool(mk) and not rest and not volt
            if only_make or (mk and not volt and fit_txt.upper().startswith(tuple(MAKES)) and not re.search(r"\d", rest or "0") and len(rest.split()) <= 1 and False):
                chain = mk; cur = None; continue
            if mk and not only_make:
                chain = mk; fit_txt = rest
            if volt:
                asm = [t for x, t in x_of(r, *cfg["asm"])]
                cur = dict(chain=list(chain), fit=[fit_txt], fuel=[txt(x_of(r, *cfg["fuel"]))], eng=[txt(x_of(r, *cfg["eng"]))], volt=volt[0],
                           amps=txt(x_of(r, *cfg["amp"])), oes=[txt(x_of(r, *cfg["oes"]))], tech=[txt(x_of(r, *cfg["tech"]))], asm=asm[0] if asm else None, pg=pg)
                recs.append(cur)
            elif cur is not None:
                cur["fit"].append(fit_txt)
                for k, c in (("fuel", "fuel"), ("eng", "eng"), ("oes", "oes"), ("tech", "tech")):
                    v = txt(x_of(r, *cfg[c]))
                    if v: cur[k].append(v)
    return recs

# ---------------------------------------------------------------- thermal catalogue
SECTION = {"BLOWER MOTOR": "blower motor", "COMPRESSOR": "ac compressor", "CONDENSER": "condenser", "CONDENSER FAN": "condenser fan",
           "EVAPORATOR": "evaporator", "RADIATOR FAN": "radiator fan"}
def thermal_blocks():
    blocks = []; sec = None; cur = None
    for pg in range(4, 17):
        for y, r in lines("thermal", pg):
            if y < 40: continue
            head = txt(x_of(r, 0, 220))
            if head.upper() in SECTION and not x_of(r, 240, 5000):
                sec = SECTION[head.upper()]; cur = None; continue
            lab = txt(x_of(r, 240, 340)); val = txt(x_of(r, 340, 5000))
            if lab.lower().startswith("part number"):
                cur = dict(sec=sec, pg=pg, f=collections.OrderedDict(), last="Part Number"); blocks.append(cur)
                cur["f"]["Part Number"] = val; continue
            if cur is None: continue
            if lab:
                k = lab
                if cur["f"].get(cur["last"]) is not None and not lab[0].isupper(): k = lab
                cur["f"][k] = (cur["f"].get(k, "") + " " + val).strip(); cur["last"] = k
            elif val:
                cur["f"][cur["last"]] = (cur["f"][cur["last"]] + " " + val).strip()
    return blocks


# ---------------------------------------------------------------- records
MODEL_MAKE = {  # only used where a catalogue block lists several makes in its header
 "A3":"Audi","A4":"Audi","A5":"Audi","A6":"Audi","A7":"Audi","Q3":"Audi","Q5":"Audi","Q7":"Audi","TT":"Audi",
 "OCTAVIA":"Skoda","SUPERB":"Skoda","LAURA":"Skoda","YETI":"Skoda","RAPID":"Skoda","KUSHAQ":"Skoda","SLAVIA":"Skoda","FABIA":"Skoda","KODIAQ":"Skoda",
 "PASSAT":"Volkswagen","TIGUAN":"Volkswagen","JETTA":"Volkswagen","POLO":"Volkswagen","VENTO":"Volkswagen","AMEO":"Volkswagen","TAIGUN":"Volkswagen","VIRTUS":"Volkswagen",
 "DUSTER":"Renault","LOGAN":"Renault","LODGY":"Renault","FLUENCE":"Renault","KWID":"Renault","KIGER":"Renault","TRIBER":"Renault","PULSE":"Renault","SCALA":"Renault",
 "VERITO":"Mahindra","TERRANO":"Nissan","MICRA":"Nissan","SUNNY":"Nissan","KICKS":"Nissan","MAGNITE":"Nissan","EVALIA":"Nissan",
 "GO":"Datsun","GO+":"Datsun","REDI GO":"Datsun",
 "GRANDE PUNTO":"Fiat","LINEA":"Fiat","PUNTO EVO":"Fiat","AVVENTURA":"Fiat","PALIO":"Fiat","SIENA":"Fiat",
 "SWIFT":"Maruti Suzuki","SWIFT DZIRE":"Maruti Suzuki","DZIRE":"Maruti Suzuki","BALENO":"Maruti Suzuki","CIAZ":"Maruti Suzuki","IGNIS":"Maruti Suzuki","S-CROSS":"Maruti Suzuki","SX4":"Maruti Suzuki","VITARA BREZZA":"Maruti Suzuki","ERTIGA":"Maruti Suzuki","RITZ":"Maruti Suzuki",
 "BEAT":"Chevrolet","ENJOY":"Chevrolet","SAIL":"Chevrolet","U-VA":"Chevrolet",
 "INDICA VISTA":"Tata","INDICA VISTA REFRESH":"Tata","INDIGO MANZA":"Tata","MANZA":"Tata","ZEST":"Tata","BOLT":"Tata",
 "SELTOS":"Kia","SONET":"Kia","CARENS":"Kia",
}
LCV = re.compile(r"^(SUPER ACE|ACE|MAGIC|INTRA|SUPRO|TEMPO|PIK-?UP|MAXX|DOST|YODHA|XENON|BOLERO PIK|407|709|LCV|BUS|TRUCK|TRACTOR)", re.I)
def segments(text):
    t = re.sub(r"\(Petrol[^)]*\)|\(Diesel[^)]*\)", " ", text, flags=re.I)
    t = t.replace("F/L", "F_L").replace("A/C", "A_C")
    # split on '/' that are outside parentheses
    parts = []; depth = 0; cur = ""; seps = []
    for ch in t:
        if ch == "(": depth += 1
        if ch == ")": depth = max(0, depth - 1)
        if ch == "/" and depth == 0: parts.append(cur); cur = ""
        else: cur += ch
    parts.append(cur)
    parts = [re.sub(r"\s+", " ", p).strip() for p in parts]
    return [p for p in parts if p]
def clean_model(seg, makes):
    seg = re.sub(r"\((?!\s*(?:19|20)\d\d)[^)]*\)", " ", seg)  # chassis codes / remarks in brackets
    seg = seg.replace("F_L", "F/L").replace("A_C", "A/C")
    toks = seg.split()
    if toks and toks[0].upper() in MAKES and len(makes) == 1: toks = toks[1:]
    m = model_of(" ".join(toks).replace("F/L", "F_L"))
    if not m: return None
    m = m.strip("( ")
    return m
def build_fit(chain, text):
    """-> (fitment list, ok_structured, dropped_lcv)"""
    fit = []; raw_ok = True; segs = segments(text); i = 0
    seginfo = []
    for k, seg in enumerate(segs):
        a, b = parse_year(seg)
        mod = clean_model(seg, chain)
        seginfo.append([mod, a, b])
    # year-less segment glued to the next one (GO/GO+ , SUMO/SPACIO): inherit
    for k in range(len(seginfo) - 1):
        if seginfo[k][1] is None and seginfo[k][0] and seginfo[k + 1][1] is not None and len(seginfo[k][0].split()) <= 2 and k + 1 < len(seginfo) and re.search(r"GO|SPACIO|SUMO", seginfo[k][0].upper()):
            seginfo[k][1], seginfo[k][2] = seginfo[k + 1][1], seginfo[k + 1][2]
    for mod, a, b in seginfo:
        if not mod: continue
        key = mod.upper().replace("(", "")
        if len(chain) == 1: make = chain[0]
        else:
            make = MODEL_MAKE.get(key) or MODEL_MAKE.get(key.split()[0] if key.split() else "")
            if not make and re.fullmatch(r"[A-Z]+( [A-Z]+)?", key) is None: make = None
            if not make: raw_ok = False; continue
        if LCV.match(mod): continue
        name = nice(mod)
        if make == "BMW" and re.fullmatch(r"\d", mod): name = mod + " Series"
        fit.append({"make": make, "model": name, "year_from": a, "year_to": b, "note": None})
    return fit, raw_ok

def rec(source, ref, ptype, name, pn, alts, specs, fit, fitraw, seg, conf, note, fits_all=False):
    return {"source": source, "source_ref": ref, "source_type": "web", "brand": "Valeo", "product_type": ptype, "name_raw": name, "part_number": pn,
            "alt_part_numbers": alts, "specs": {k: v for k, v in specs.items() if v}, "fitment": fit, "fitment_raw": fitraw, "fits_all_cars": fits_all,
            "vehicle_segment": seg, "description_raw": None, "image_urls": [], "image_files": [], "confidence": conf, "notes": note}

def build():
    out = []
    # electrical
    for kind, pages, ptype, pg0 in (("alternator", [4, 5, 6], "alternator", None), ("starter", [7, 8, 9], "starter motor", None)):
        for r in xref("electrical", pages, kind):
            if not (r["asm"] and re.fullmatch(r"\d{6}", r["asm"])): continue
            chain = r["chain"]
            if not chain: continue
            fittxt = " ".join(x for x in r["fit"] if x)
            fit, ok = build_fit(chain, fittxt)
            if kind == "alternator" and len(chain) > 1 and not ok: fit = []
            if not ok and len(chain) > 1:
                fit = [f for f in fit]  # keep the mapped ones only
            oes = []
            for o in r["oes"]:
                for t in o.split():
                    if re.search(r"\d", t) and t != "-" and t not in oes: oes.append(t)
            fuel = (re.findall(r"PETROL|DIESEL|CNG", " ".join(r["fuel"]).upper()) or [None])[0]
            eng = " ".join(dict.fromkeys(" ".join(r["eng"]).split()))
            tech = " ".join(t for t in dict.fromkeys(" ".join(r["tech"]).split()) if t not in ("REFERENCE", "TECHNICAL", "-"))
            sp = {"voltage_v": r["volt"], "fuel": fuel.title() if fuel else None, "engine_code": eng or None, "technical_reference": tech or None}
            if kind == "alternator": sp["current_a"] = r["amps"]
            else: sp["power_kw"] = r["amps"]
            sp["catalogue_page"] = f"cross-reference, svg page {r['pg']}"
            name = f"Valeo {ptype} {r['asm']} {r['volt']}V " + (f"{r['amps']}A" if kind == "alternator" else "")
            out.append(rec("r6-valeo-electrical-2025", f"{BASE}{BOOKS['electrical'][0]}/{r['pg']}/", ptype, name, r["asm"], oes[:10], sp, fit,
                           [re.sub(r"\s+", " ", fittxt)] + ([" / ".join(chain)] if chain else []), "car", "high" if fit else "medium",
                           "Valeo Service India Electrical Catalogue 2025 (official), PC cross-reference table. part_number = the complete-unit column (ASSEMBLY); alt_part_numbers = OES references printed in the row (max 10). Fitment = the row's 'suitable for' text; model names as printed, engine/fuel variants not split. Rows with no assembly number (spare-part-only rows) skipped."
                           + ("" if ok else " Some models in this multi-make row could not be tied to a make safely and were left out of the structured fitment (kept in fitment_raw).")))
    # thermal
    for b in thermal_blocks():
        f = b["f"]; sec = b["sec"]
        pn_txt = f.get("Part Number", "")
        toks = [t.strip() for t in pn_txt.split("/")] if pn_txt else []
        pns = []; oe_extra = []
        for t in re.split(r"\s*/\s*", pn_txt):
            first = t.split()
            if first and re.fullmatch(r"\d{6}", first[0]) and not pns or (first and re.fullmatch(r"\d{6}", first[0]) and len(first) == 1):
                pns.append(first[0])
                if len(first) > 1: oe_extra += first[1:]
            else: oe_extra += first
        if not pns: continue
        oe_txt = f.get("OE Reference") or f.get("Oe Reference") or ""
        oes = [o.strip() for o in re.split(r"\s*/\s*|\s+", " ".join(oe_extra) + " / " + oe_txt) if o.strip() and o.strip() not in ("-", "/")]
        make_txt = f.get("Make", ""); for_txt = f.get("For", "")
        if re.search(r"UNIVERSAL|FORCE|HITACHI|BUS", make_txt + " " + for_txt.split("(")[0], re.I) and not re.search(r"MARUTI|TOYOTA|NISSAN", make_txt): continue
        chain = []
        for w in re.split(r"\s*/\s*", make_txt):
            w = w.strip().upper()
            if w in ("MERCEDES BENZ", "MERCEDES"): chain.append("Mercedes-Benz")
            elif w in ("MARUTI SUZUKI", "MARUTI"): chain.append("Maruti Suzuki")
            elif w.split()[0] in MAKES and MAKES[w.split()[0]]: chain.append(MAKES[w.split()[0]])
            elif w in ("VOLVO", "MITSUBISHI"): chain.append(w.title())
        if not chain: continue
        fit, ok = build_fit(chain, for_txt)
        fuels = "Petrol" if re.search(r"Petrol", for_txt) and "Diesel" not in for_txt else None
        sp = {"catalogue_page": f"svg page {b['pg']}"}
        keys = {k.lower(): v for k, v in f.items()}
        for k, v in f.items():
            kl = k.lower()
            if "length" in kl and v: sp["length_height_thickness_mm"] = v
            elif "diameter" in kl and "power" not in kl and v and sec in ("radiator fan",): sp["diameter_mm"] = v
            elif kl.startswith("power") and "/" not in kl and v: sp["power_w"] = v
            elif kl.startswith("compressor type") and v: sp["compressor_type_voltage"] = v
            elif kl.startswith("pulley") and v: sp["pulley_type_diameter_mm_oil_capacity"] = v + (" " + f.get("(mm) / Oil Capacity (mm)", "") if f.get("(mm) / Oil Capacity (mm)") else "")
            elif kl.startswith("connector") and v: sp["connector_strainer"] = v
            elif kl in ("dryer", "valve", "motor", "regulator") and v: sp[kl] = v.title()
        if "Power (Watts) /" in f: sp["power_w_diameter_mm"] = f["Power (Watts) /"]
        ptype = sec
        out.append(rec("r6-valeo-thermal-2025", f"{BASE}{BOOKS['thermal'][0]}/{b['pg']}/", ptype, f"Valeo {ptype} {pns[0]}", pns[0],
                       pns[1:] + oes[:10], sp, fit, [re.sub(r"\s+", " ", make_txt + ": " + for_txt)], "car", "high" if fit else "medium",
                       "Valeo Service India Thermal Catalogue 2024-25 (official). alt_part_numbers = second Valeo no. where two are printed, then OE references (max 10). Bus, universal, Force Motors and Hitachi-excavator rows excluded."
                       + ("" if ok else " Some models in this multi-make row could not be tied to a make safely and were left out of the structured fitment.")))
    with open(OUT, "w") as fh:
        for r in out: fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    c = collections.Counter(r["product_type"] for r in out)
    print(len(out), dict(c), "with fitment:", sum(1 for r in out if r["fitment"]))

if __name__ == "__main__":
    {"fetch": fetch, "build": build}[sys.argv[1]]()
