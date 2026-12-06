"""KK Lighting India price list PDF (inputs/r5/kk-list.pdf) -> research/r5-kk-lighting.jsonl.

The PDF is image based; pages are OCR'd with tesseract (200 dpi, psm 6) into cache/r5lb/ocr/pNN.txt
(run `ocr()` once). Only part number + description are read. The text layer of this PDF carries
hidden numeric columns (prices); they are never read here. Car/SUV/light-commercial lamps only:
trucks, buses, tractors, 3W, construction and universal work lamps are dropped.
"""
import json, re, subprocess, sys
from pathlib import Path
import pymupdf

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "inputs/r5/kk-list.pdf"
OCR = ROOT / "cache/r5lb/ocr"
OUT = ROOT / "research/r5-kk-lighting.jsonl"
SRC = "kk-lighting-list-2023"


def ocr():
    OCR.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(PDF)
    for i, p in enumerate(doc, 1):
        png = ROOT / f"cache/r5lb/o{i:02d}.png"
        if not png.exists():
            p.get_pixmap(dpi=200).save(png)
        subprocess.run(["tesseract", str(png), str(OCR / f"p{i:02d}"), "--psm", "6"], capture_output=True,
                       env={"OMP_THREAD_LIMIT": "1", "PATH": "/usr/bin:/bin"})


# (regex on description, make, model, segment, note)   first match wins
RULES = [
    (r"Swift Dzire|Dzire", "Maruti Suzuki", "Dzire", "car", None),
    (r"Swift", "Maruti Suzuki", "Swift", "car", None),
    (r"Wagon[- ]?R|Wagn R|\bW/R", "Maruti Suzuki", "WagonR", "car", None),
    (r"Zen Estilo|Estilo", "Maruti Suzuki", "Zen Estilo", "car", None),
    (r"\bZen\b|Maruti Zen", "Maruti Suzuki", "Zen", "car", None),
    (r"Esteem|Maruti 1000|1000 CC", "Maruti Suzuki", "Esteem", "car", None),
    (r"Omni|Maruti Van|Parking Assy\. Van|Head Light Van|Van Type", "Maruti Suzuki", "Omni", "car", None),
    (r"Gypsy|Gepsy|Gepsy", "Maruti Suzuki", "Gypsy", "car", None),
    (r"Alto 800", "Maruti Suzuki", "Alto 800", "car", None),
    (r"\bAlto\b", "Maruti Suzuki", "Alto", "car", None),
    (r"Ecco|Versa", "Maruti Suzuki", "Eeco", "car", "printed as Ecco / Versa"),
    (r"Super Carry", "Maruti Suzuki", "Super Carry", "lcv", None),
    (r"Santro", "Hyundai", "Santro", "car", None),
    (r"Accent", "Hyundai", "Accent", "car", None),
    (r"Xcent", "Hyundai", "Xcent", "car", None),
    (r"I-10 Grand", "Hyundai", "Grand i10", "car", None),
    (r"I-10|\|-10", "Hyundai", "i10", "car", None),
    (r"I-20", "Hyundai", "i20", "car", None),
    (r"Verna", "Hyundai", "Verna", "car", None),
    (r"Qualis", "Toyota", "Qualis", "suv", None),
    (r"Innova Crysta", "Toyota", "Innova Crysta", "suv", None),
    (r"Innova", "Toyota", "Innova", "suv", None),
    (r"Etios", "Toyota", "Etios", "car", None),
    (r"Amze|Amaze", "Honda", "Amaze", "car", "printed as Amze"),
    (r"Honda City", "Honda", "City", "car", None),
    (r"Tavera", "Chevrolet", "Tavera", "suv", None),
    (r"Beat", "Chevrolet", "Beat", "car", None),
    (r"Sumo Victa|Victa", "Tata", "Sumo", "suv", "Sumo Victa"),
    (r"Sumo", "Tata", "Sumo", "suv", None),
    (r"\bIndica\b", "Tata", "Indica", "car", None),
    (r"Indigo", "Tata", "Indigo", "car", None),
    (r"Vista", "Tata", "Indica", "car", "Tata Vista (Indica Vista)"),
    (r"Nano", "Tata", "Nano", "car", None),
    (r"Winger", "Tata", "Winger", "lcv", None),
    (r"Tata[- ]mobile|207", "Tata", "207 DI", "lcv", None),
    (r"ACE|Ace", "Tata", "Ace", "lcv", None),
    (r"Intra", "Tata", "Intra", "lcv", None),
    (r"Magic", "Tata", "Magic", "lcv", None),
    (r"Xenon", "Tata", "Xenon", "suv", None),
    (r"Estate", "Tata", "Estate", "suv", None),
    (r"TUV ?300|NEO", "Mahindra", "TUV300", "suv", None),
    (r"Supro", "Mahindra", "Supro", "lcv", None),
    (r"Scorpio", "Mahindra", "Scorpio", "suv", None),
    (r"Maxximo|Maximo", "Mahindra", "Maxximo", "lcv", None),
    (r"XUV ?500", "Mahindra", "XUV500", "suv", None),
    (r"XYLO", "Mahindra", "Xylo", "suv", None),
    (r"Jeeto", "Mahindra", "Jeeto", "lcv", None),
    (r"Thar", "Mahindra", "Thar", "suv", None),
    (r"Armada|MM[- ]?540|Jeep", "Mahindra", "Armada", "suv", "Armada / MM 540 jeep"),
    (r"Bolero|Bolera", "Mahindra", "Bolero", "suv", None),
    (r"\bDI\b", "Mahindra", "Armada", "suv", "Mahindra DI jeep (Armada / Bolero DI)"),
    (r"Ambassador", "Hindustan Motors", "Ambassador", "car", None),
    (r"Dost", "Ashok Leyland", "Dost", "lcv", None),
    (r"Tempo Traveller", "Force", "Traveller", "lcv", None),
    (r"Matador", "Force", "Matador", "lcv", None),
    (r"EcoSport|Eco Sport", "Ford", "EcoSport", "car", None),
]
# maps used by fog lamp page and generic "Car" rows (Maruti 800 pages 01-03)
GENERIC_800 = re.compile(r"Maruti Car|Car 800|Parking Assy\. Car|Parking Glass Car|Indicator Assy\. Car|Indicator Glass Car|Number Plate Light Car|Roof Light Car|Head lamp Assy\. Car|Tail Lamp Glass Car|Tail Lamp Assy\. Car|Parking Glass Maruti|Parking Assy\. 800|Corner Light Assy\. Maruti Car|Indicator Assy\. Car|Head Light Assy\. Maruti Car|Tail Lamp Glass Maruti Car|T\.L\. Glass Maruti Car")

DROP = re.compile(r"Truck|Tractor|Bus|Hira|Tata 4 Chamber|4 Chamber|Leyland|Lyland|Canter|Eicher|Bharat Benz|Volvo|Marcopolo|A\.M\.W|Swaraj|SML|Cruizer|PIAGGIO|APE\b|JCB|JD\b|Work Lamp|Spot Lamp|Plough|Combine|Grill|Air Guard|Air Guide|Air Filter|Bazzel|Bazzle|Bumper Corner|Dyna|Allwyn|E-Commet|Commet|Highway Beam|Hunter|Big Boss|Sealed Beam|Bar Light|Reflector|MFR|1312|407|709|1109|TATA PRIMA|Prima|A/L|1210|Mini ?door|Minidoor|Prismatic|Murga|Tata 91|Tata 28|Side Piece|Cabin Lamp|Tail Lamp Assy\. Tata 4|Round Work|Dost", re.I)

UNIT = re.compile(r"^(Each|Fach|Set|Doz\.?|Dorzen|Pair|Pcs\.?)$", re.I)
PN_START = re.compile(r"^(?:KK|KR|LG)-?-?\d", re.I)
SUFFIX = re.compile(r"^(?:[A-Z]{1,2}|L/B|H/B)$")
TYPE_RULES = [
    (r"Fog Lamp", "fog lamp"), (r"Head ?(?:Lamp|Light)|H\.L\.|HL\.|Headlamp|Head Lamp Bazzle", "headlamp"),
    (r"Tail (?:Lamp|Light) (?:Glass|Lens)|T\.L\.? Glass|Tail Light Glass|Tail Lamp Glass|T\.L\. Glass|TLL\. Glass", "tail lamp glass"),
    (r"Tail (?:Lamp|Light)|Tail", "tail lamp"), (r"Side (?:Lamp|Light|Indicator)|S\.L\.", "side lamp"),
    (r"Indicator Glass", "indicator glass"), (r"Indicator", "indicator lamp"), (r"Parking Glass", "parking lamp glass"),
    (r"Parking", "parking lamp"), (r"Corner", "corner lamp"), (r"Number Plate", "number plate lamp"),
    (r"Roof", "roof lamp"), (r"Reverse", "reverse lamp"), (r"Garnish|Break Light|Bumper Light|Bezel", "lamp"),
]
FIX = [(r"\bIll\b", "III"), (r"\bIl\b", "II"), (r"\bTall\b", "Tail"), (r"\bramp\b", "Lamp"), (r"\bTamp\b", "Lamp"),
       (r"\bAssly\b", "Assy"), (r"\b0/M\b", "O/M"), (r"\bTL\.", "T.L."), (r"\bTLL\.", "T.L."), (r"\bYelllow\b", "Yellow"),
       (r"\bType I\b(?= *$)", "Type I"), (r"\s+", " "), (r"\bTail Li Glass\b", "Tail Lamp Glass"),
       (r"\bAssy \.", "Assy."), (r"\b([A-Z])\|", r"\1I"), (r"\s*[\|\]]+\s*$", "")]


def clean_desc(s):
    s = s.strip(" |_-—~")
    for a, b in FIX:
        s = re.sub(a, b, s)
    return s.strip()


def norm_pn(toks):
    pn = "".join(toks)
    pn = re.sub(r"^(KK|KR|LG)(?=\d)", r"\1-", pn, flags=re.I)
    pn = re.sub(r"^(KK|KR|LG)-+", lambda m: m.group(1).upper() + "-", pn, flags=re.I)
    pn = pn.replace("**", "").replace("—", "-")
    pn = re.sub(r"^(KK|KR|LG)\.", r"\1-", pn)
    return pn.upper().replace("KK-123-9144", "KK-123-9144")


def parse_line(line):
    if "Part No" in line or "Description Unit" in line:
        return None
    line = line.replace("_", " ").replace("[K-", "KK-").replace("——KK", "KK")
    toks = [t.lstrip("—–") or t for t in line.replace("|", " | ").split()]
    # find PN candidates: token or "KK-" followed by number token
    idx = []
    for i, t in enumerate(toks):
        if PN_START.match(t):
            idx.append(i)
        elif re.match(r"^(KK|KR|LG)-?-?$", t, re.I) and i + 1 < len(toks) and re.match(r"^\d", toks[i + 1]) and not UNIT.match(toks[i + 1]):
            idx.append(i)
    # the PN of the row is the last candidate that is followed by a description word
    best = None
    for i in idx:
        j = i + 1
        if re.match(r"^(KK|KR|LG)-?-?$", toks[i], re.I):
            j += 1
        pn_toks = toks[i:j]
        while j < len(toks) and SUFFIX.match(toks[j]) and j + 1 < len(toks) and toks[j] not in ("A",) or (j < len(toks) and toks[j] in ("A",) and j + 1 < len(toks) and not toks[j+1][:1].isupper() is False and toks[j] == "A" and re.match(r"^(Tail|Head|Indicator|Side|Parking|Number)", toks[j+1] if j+1 < len(toks) else "") is None and False):
            pn_toks.append(toks[j]); j += 1
        # single suffix letter like "A" in "KK-68-907 A Tail"
        if j < len(toks) and toks[j] in ("A", "AH") and j + 1 < len(toks) and re.match(r"^(Tail|Head|Indicator|Side|Parking|Number|Tall)", toks[j + 1]):
            pn_toks.append(toks[j]); j += 1
        rest = toks[j:]
        while rest and re.match(r"^[|—–~'‘\-\[\]]+$", rest[0]):
            rest = rest[1:]
        if rest and re.match(r"^[A-Za-z\[(\"'H.]", rest[0]) and not PN_START.match(rest[0]):
            best = (pn_toks, rest)
    if not best:
        return None
    pn_toks, rest = best
    # cut at the unit word
    desc = []
    for t in rest:
        if UNIT.match(t):
            break
        desc.append(t)
    # drop trailing pack-size/ocr noise
    while desc and re.match(r"^[\d+=\-—|]+$|^(Acr|Act|Aer|Acrylic|Rate)$", desc[-1]):
        desc.pop()
    d = clean_desc(" ".join(desc).replace("|", "I"))
    d = re.sub(r"\bT-IIl\b", "T-III", d); d = re.sub(r"Type-ll\b", "Type-II", d); d = re.sub(r"Type-1\b", "Type-I", d)
    pn = norm_pn(pn_toks)
    if not re.search(r"\d", pn) or pn.endswith("-") or len(d) < 6 or not re.search(r"[a-z]{3}", d):
        return None
    return pn, d


def classify(pn, d):
    if re.search(r"Number Plate Light Car", d):
        return "Maruti Suzuki", "Maruti 800", "car", "printed as Car / Sumo"
    if DROP.search(d):
        return None
    for rx, make, model, seg, note in RULES:
        if re.search(rx, d):
            return make, model, seg, note
    if re.match(r"KK-0[123]-", pn) or GENERIC_800.search(d):
        return "Maruti Suzuki", "Maruti 800", "car", None
    return None


def ptype(d):
    for rx, t in TYPE_RULES:
        if re.search(rx, d, re.I):
            return t
    return "lamp"


FOG = {  # fog lamp page 28: description model words
    r"Swift / Eco Sport / Wagn R": [("Maruti Suzuki", "Swift"), ("Ford", "EcoSport"), ("Maruti Suzuki", "WagonR")],
    r"Fog Lamp Swift": [("Maruti Suzuki", "Swift")],
    r"Scorpio": [("Mahindra", "Scorpio")],
    r"KIA Sonet": [("Kia", "Sonet")], r"KIA Seltos": [("Kia", "Seltos")],
    r"Zest/Swift T3/Bol2020/Hammer/Bolt": [("Tata", "Zest"), ("Maruti Suzuki", "Swift"), ("Mahindra", "Bolero"), ("Tata", "Bolt")],
    r"Creta": [("Hyundai", "Creta")], r"\bi20\b": [("Hyundai", "i20")], r"I-20 Elite": [("Hyundai", "i20")],
    r"Verna": [("Hyundai", "Verna")], r"Innova Crysta": [("Toyota", "Innova Crysta")],
    r"Etios": [("Toyota", "Etios"), ("Toyota", "Etios Liva")], r"Bolero": [("Mahindra", "Bolero")],
}


def text_layer_pns():
    out = {}
    doc = pymupdf.open(PDF)
    for i, p in enumerate(doc, 1):
        out[i] = re.sub(r"[\s-]+", "", p.get_text()).upper()
    return out


def main():
    if "--ocr" in sys.argv or not (OCR / "p07.txt").exists():
        ocr()
    tl = text_layer_pns()
    recs, seen, dropped, unparsed = [], set(), 0, []
    for page in range(7, 29):
        txt = (OCR / f"p{page:02d}.txt").read_text()
        for line in txt.splitlines():
            if not re.search(r"(KK|KR|LG)", line, re.I):
                continue
            r = parse_line(line)
            if not r:
                if UNIT.search(line.split()[-2] if len(line.split()) > 1 else "") :
                    unparsed.append((page, line))
                continue
            pn, d = r
            if pn in seen:
                continue
            seen.add(pn)
            is_fog = page == 28 and "Fog Lamp" in d
            if is_fog:
                fit = None
                for rx, lst in FOG.items():
                    if re.search(rx, d):
                        fit = lst
                        break
                if not fit:
                    dropped += 1
                    continue
                make_model = fit
                seg = "suv" if re.search(r"Scorpio|Bolero|Innova|Creta|Sonet|Seltos", d) else "car"
                note = None
            else:
                c = classify(pn, d)
                if not c:
                    dropped += 1
                    continue
                make, model, seg, note = c
                make_model = [(make, model)]
            in_text = pn.replace("-", "").replace("**", "") in tl[page]
            ok = re.match(r"^(KK|KR|LG)-\d+(-\d+)?[A-Z]{0,3}(-[A-Z])?$", pn) is not None
            conf = "high" if (in_text and ok) else ("medium" if ok else "low")
            rec = {
                "source": SRC, "source_ref": f"kk-list.pdf#p{page}", "source_type": "pdf",
                "brand": "KK Lighting", "product_type": ptype(d), "name_raw": d, "part_number": pn,
                "alt_part_numbers": [], "specs": {},
                "fitment": [{"make": m, "model": mo, "note": note} for m, mo in make_model],
                "fitment_raw": [d], "fits_all_cars": False, "vehicle_segment": seg,
                "description_raw": None, "image_urls": [], "image_files": [],
                "confidence": conf,
                "notes": "OCR of image-based price list (prices never read); part number " + ("also found in PDF text layer" if in_text else "from OCR only, verify") + f"; source page {page}",
            }
            recs.append(rec)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(recs), "records; dropped (non-car/unknown model):", dropped)
    for u in unparsed[:30]:
        print("UNPARSED", u)


if __name__ == "__main__":
    main()
