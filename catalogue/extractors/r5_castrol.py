"""Castrol India, round 5. Sources (all shop-supplied Castrol PDFs in inputs/r5/):
  - Catrol List / MRP Price Page PDFs: PRODUCT NAMES AND PACK SIZES ONLY (price columns are used only to see which
    pack-size column a row has an entry in; no price value is stored).
  - BRAND 123 BOOKLET.pdf: product text (application, advantages, claims, 'Available in') for GTX / Magnatec / Edge pages,
    gear oil pages, greases; passenger-car sump/oil chart (booklet p.69-72).
  - RECCO CHART_72x48_Reignite.pdf: vector-outlined text, no text layer. Transcribed by eye from 72 dpi renders
    (table below, CHART). Colour key of the chart (black = earlier than BS-VI, green = BS-VI, red = both) is kept only where a make
    block has one clear colour.
Outputs: research/r5-castrol.jsonl (products), research/r5-castrol-recommendations.jsonl (oil-to-car rows, same fields as
research/r3-oil-recommendations.jsonl plus 'products_all' and 'source_chart').
Car oils only: truck, tractor, motorcycle, scooter, agri rows are not written.
"""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import pdfplumber, pymupdf

IN = ROOT / "inputs" / "r5"
LIST_PDF = IN / "Catrol List Price Page_20075594_CO1.pdf"
MRP_PDF = IN / "Catrol MRP Price Page_20075594_CO1.pdf"
BOOK = IN / "BRAND 123 BOOKLET.pdf"
OUT = ROOT / "research"

# ---------------------------------------------------------------- price-list pack columns (names + pack sizes only)
PACK = re.compile(r"^\d+(\.\d+)?(l|ml|kg|gm)$", re.I)

def parse_pricelist(path):
    out = []
    with pdfplumber.open(path) as pdf:
        for pi, p in enumerate(pdf.pages):
            ws = p.extract_words(); ws.sort(key=lambda w: (round(w["top"]), w["x0"]))
            lines = []
            for w in ws:
                if lines and abs(lines[-1][0] - w["top"]) < 3: lines[-1][1].append(w)
                else: lines.append([w["top"], [w]])
            header = []; hx0 = 999; section = None
            for top, line in lines:
                line.sort(key=lambda w: w["x0"]); txt = " ".join(w["text"] for w in line)
                if txt.startswith("BRAND NAME"):
                    header = [((w["x0"] + w["x1"]) / 2, w["text"]) for w in line if PACK.match(w["text"])]
                    hx0 = min(w["x0"] for w in line if PACK.match(w["text"])); continue
                if "downloaded" in txt or txt.startswith("As recommended") or re.match(r"^\d+ of\s?\d+$", txt) or "20075594" in txt: continue
                if not header: continue
                nums = [w for w in line if re.fullmatch(r"\d+", w["text"]) and w["x0"] > hx0 - 25]
                name = " ".join(w["text"] for w in line if w not in nums and w["x0"] < hx0 - 5).strip()
                if not nums:
                    if name and name.isupper() and len(name) > 5: section = name
                    continue
                packs = []
                for w in nums:
                    c = (w["x0"] + w["x1"]) / 2
                    best = min(header, key=lambda h: abs(h[0] - c))
                    packs.append(best[1] if abs(best[0] - c) < 30 else None)
                out.append((section, name, packs, pi + 1))
    return out

def pack_label(t):
    m = re.match(r"^(\d+(?:\.\d+)?)(l|ml|kg|gm)$", t.lower()); n, u = m.groups()
    return f"{n} L" if u == "l" else f"{n} {u}"

def pack_ok(t):  # drop workshop drums and bulk (>= 20 L / kg): shop retail packs only
    m = re.match(r"^(\d+(?:\.\d+)?)(l|ml|kg|gm)$", t.lower()); n, u = float(m.group(1)), m.group(2)
    return not (u in ("l", "kg") and n >= 20)

def pack_value(t):
    m = re.match(r"^(\d+(?:\.\d+)?)(l|ml|kg|gm)$", t.lower()); n, u = float(m.group(1)), m.group(2)
    return n / 1000 if u in ("ml", "gm") else n

# ---------------------------------------------------------------- earlier site data (images, specs)
def load_site():
    d = {}
    for f in ("castrol.jsonl", "r3-castrol.jsonl"):
        for l in open(OUT / f):
            r = json.loads(l); k = nk(r["name_raw"])
            if k not in d or len(r.get("image_urls") or []) > len(d[k].get("image_urls") or []): d[k] = r
    return d

def nk(s):
    s = re.sub(r"^castrol", "", s.lower().replace("castrol ", "", 1))
    s = re.sub(r"\(tata\)|-\s*tata", "", s)
    return re.sub(r"[^a-z0-9]", "", s)

# ---------------------------------------------------------------- booklet product pages
APP = {  # application sentences as printed in the booklet (checked by eye against the page text)
    3: "Castrol GTX 20W-50 is suitable for use in automotive gasoline and diesel engines where the manufacturer recommends an API SL/CF or earlier specification 20W-50 lubricant.",
    4: "Suitable for automotive diesel engines, including inter-cooled and turbo-charged engines where the manufacturer recommends an API CH-4 or earlier specification 15W-40 lubricant; may also be used in gasoline engines where API SJ or earlier is recommended. Castrol GTX Diesel 15W-40 is approved for use in diesel vehicles manufactured by TATA Motors that require a 15W-40 lubricant.",
    5: "Castrol MAGNATEC 10W-40 is suitable for use in automotive gasoline and diesel engines where the manufacturer recommends an API SN/CF or earlier specification 10W-40 lubricant.",
    6: "Castrol MAGNATEC Stop-Start 5W-30 is a part synthetic lubricant suitable for use in automotive gasoline and diesel engines where the manufacturer recommends an API SN, ACEA A3/B3, A3/B4 or earlier specification 5W-30 lubricant.",
    7: "Castrol EDGE 5W-40 SN is suitable for use in automotive gasoline and diesel engines where the manufacturer recommends an ACEA A3/B4, A3/B3, API SN or earlier specification 5W-40 lubricant. Castrol EDGE 5W-40 SN is approved by leading automobile manufacturers.",
}
def booklet_pages():
    d = pymupdf.open(BOOK); res = {}
    def grab(i):
        t = d[i].get_text("text"); t = re.sub(r"\s+", " ", t)
        app = re.search(r"(?:.*\s)?((?:Castrol [^.]*?)(?:is suitable|is recommended|is a multigrade|is approved|exhibits|is a lithium)[^.]*\.(?: [^.]*\.)?)", t)
        claims = re.search(r"PRODUCT PERFORMANCE CLAIMS (.*?) CONSUMER CONCERN", t)
        avail = re.search(r"Available in ([^.]*?)(?:\s\d\d\s\d\d)?$", t.strip())
        return t, APP.get(i), claims.group(1).strip() if claims else None
    return d, grab

BOOK_PAGES = {  # booklet pdf page index -> (price-list product key, booklet title, 'Available in' text as printed)
    3: ("GTX 20W-50", "Castrol GTX 20W-50", "500ml, 1l, 3l, 3.5l, 4l and 5l"),
    4: ("GTX DIESEL 15W-40 CH4 - TATA", "Castrol GTX Diesel 15W-40", "1l, 3.5l, 4l, 5l, 6l and 7.5l"),
    5: ("MAGNATEC 10W-40", "Castrol MAGNATEC 10W-40", "500ml, 1l, 3l, 3.5l and 4l"),
    6: ("MAGNATEC 5W-30", "Castrol MAGNATEC Stop-Start 5W-30", "500ml, 3l, 3.5l, 5l and 6l"),
    7: ("EDGE 5W-40", "Castrol EDGE 5W-40 (page also covers EDGE 0W-40)", "1l, 4l and 5l"),
}

def spec_from_name(n):
    s = {}
    m = re.search(r"(\d{1,2}W-?\d{2})", n)
    if m:
        v = m.group(1); s["viscosity"] = v if "-" in v else re.sub(r"W", "W-", v)
    return s

def build_products():
    site = load_site(); d, grab = booklet_pages()
    lst = parse_pricelist(LIST_PDF); mrp = parse_pricelist(MRP_PDF)
    packs = {}
    for src in (lst, mrp):
        for sec, name, ps, pg in src:
            packs.setdefault((sec, name), set()).update(p for p in ps if p)
    recs = []
    def base(name, ptype, specs, ref, seg="car", desc=None, imgs=None, conf="medium", notes=None, fits_all=True):
        return {"source": "pdf-castrol-r5", "source_ref": ref, "source_type": "pdf", "brand": "Castrol", "product_type": ptype,
                "name_raw": name, "part_number": None, "alt_part_numbers": [], "specs": specs, "fitment": [], "fitment_raw": [],
                "fits_all_cars": fits_all, "vehicle_segment": seg, "description_raw": desc, "image_urls": imgs or [],
                "image_files": [], "confidence": conf, "notes": notes}
    PL = "Catrol List/MRP Price Page PDFs (names, pack sizes only)"
    def sizes(key):
        ps = sorted({p for p in packs[key] if pack_ok(p)}, key=pack_value)
        return "; ".join(pack_label(p) for p in ps)
    book = {}
    for pi, (key, title, avail) in BOOK_PAGES.items():
        t, app, claims = grab(pi); book[key] = (title, avail, app, claims)
    for (sec, name), ps in packs.items():
        if sec == "PASSENGER CAR MOTOR OILS":
            ptype, seg = "engine oil", "car"
        elif sec == "COOLANTS" and name.startswith(("RADICOOL ESSENTIAL", "RADICOOL SF-O")):
            ptype, seg = "coolant", "car"
        elif sec == "GEAR OILS / TRANSMISSION FLUIDS" and name in ("TRANSMAX ATF DEX/MERC", "TRANSMAX ATF DEX II"):
            ptype, seg = "atf", "car"
        elif sec == "GEAR OILS / TRANSMISSION FLUIDS" and name in ("TRANSMAX MANUAL 80W-90", "TRANSMAX MANUAL 75W-90"):
            ptype, seg = "gear oil", "car"
        elif sec == "MOTORCYCLE OIL" and name.startswith("BRAKE FLUID"):
            ptype, seg = "brake fluid", "car"
        else:
            continue
        specs = spec_from_name(name) if ptype in ("engine oil", "gear oil") else {}
        if sizes((sec, name)): specs["pack_sizes"] = sizes((sec, name))
        title = ("Castrol " + name.title().replace("W-", "W-") if False else "Castrol " + name)
        r = base(title, ptype, specs, f"{LIST_PDF.name}#p{[x for x in lst if x[1]==name][0][3]}", seg=seg,
                 fits_all=True, conf="medium")
        notes = []
        s = site.get(nk(name))
        if s:
            for k in ("api", "acea", "ilsac", "oil_type", "fuel", "range", "application"):
                if s["specs"].get(k): r["specs"][k] = s["specs"][k]
            r["image_urls"] = s.get("image_urls") or []; r["description_raw"] = s.get("description_raw")
            r["specs"]["spec_source"] = "castrol.com India (r3)"
            r["fitment_raw"] = s.get("fitment_raw") or []
        if (sec, name) in book or name in book:
            title2, avail, app, claims = book[name]
            r["specs"]["booklet_name"] = title2
            r["specs"]["booklet_pack_sizes_printed"] = avail
            if claims: r["specs"]["performance_claims"] = claims
            if app: r["description_raw"] = (app if not r["description_raw"] else r["description_raw"]) 
            if app: r["specs"]["application"] = app[:300]
            notes.append("Booklet page text added (application, claims, 'Available in').")
        if name == "MAGNATEC 5W-30": notes.append("Booklet and the Recommends chart call this MAGNATEC Stop-Start 5W-30; price list prints MAGNATEC 5W-30 (treated as the same product, check pack).")
        if name.startswith(("MGO", "MGDO")): notes.append("Name as printed in the price list; not expanded (no source says what MGO/MGDO stand for).")
        if name == "EDGE 0W-20 (Jaguar)": notes.append("Name as printed; the price list shows a 1 L pack only.")
        if ptype == "brake fluid": notes.append("Listed on the motorcycle-oil page of the price list; DOT 3/DOT 4 brake fluid is generic, so kept for cars as well. Columns mapped by position.")
        if ptype in ("coolant", "atf", "gear oil"): notes.append("Car-relevant line chosen from the price list; Castrol India states no vehicle list.")
        notes.append("Pack sizes from the shop's Castrol price list PDFs (names/sizes only; 20 L+ drums left out). No prices stored.")
        r["notes"] = " ".join(notes)
        recs.append(r)
    # auto care (4WH and 2/4WH items only), pack size parsed from the printed name
    seen = set()
    for sec, name, ps, pg in lst:
        if sec != "AUTO CARE PRODUCTS": continue
        if re.search(r"\(For 2\s?WH\)", name) and "2/4" not in name: continue
        if name in ("SHINER SPONGE", "MICRO FIBRE CLOTH (1*48 PCS)", "MICRO FIBRE CLOTH (3*12 PCS)") and False: continue
        m = re.match(r"^(.*?)(?:\s*\((?:For [^)]*)\))?\s*(?:-\s*([\d.]+\s*(?:ml|gm|litre|l)))?$", name, re.I)
        pname = re.sub(r"\s*\(For [^)]*\)", "", name); psize = None
        mm = re.search(r"-\s*([\d.]+)\s*(ml|gm|litre|l)\s*$", pname, re.I)
        if mm:
            psize = f"{mm.group(1)} {'L' if mm.group(2).lower() in ('litre','l') else mm.group(2).lower()}"; pname = pname[:mm.start()].strip()
        pname = re.sub(r"\s+", " ", pname).title().replace("&Carbon", "& Carbon").replace("3-In-1", "3-in-1").replace("1-Step", "1-Step")
        use = "4 wheeler" if "4 WH" in name or "4WH" in name else ("2 and 4 wheeler" if "2/4" in name else None)
        ptype = ("car care accessory" if re.search(r"sponge|cloth", pname, re.I) else "car cleaner" if re.search(r"cleaner|shampoo", pname, re.I) else "car polish" if re.search(r"shiner|polish|wax", pname, re.I)
                 else "lubricant spray" if "antirust" in pname.lower() else "car care accessory" if re.search(r"sponge|cloth", pname, re.I) else "car care")
        if "ENGINE SHAMPOO" in name: ptype = "engine flush"
        if "FUEL INJECTOR" in name: ptype = "additive"
        key = (pname, psize)
        if key in seen: continue
        seen.add(key)
        specs = {}
        if psize: specs["pack_size"] = psize
        if use: specs["use"] = use
        if "MICRO FIBRE" in name: specs["pack_size"] = re.search(r"\((.*?)\)", name).group(1).replace("*", " x ") + " (pack)"
        recs.append(base("Castrol " + pname + (f" {psize}" if psize else ""), ptype, specs,
                         f"{LIST_PDF.name}#p{pg}", seg="car", conf="medium",
                         notes="Castrol Auto Care line from the shop's price list PDF (name and pack size only; no description or photo in the source). Printed name: " + name))
    # booklet-only car-relevant products (not on the price list under this name)
    d = pymupdf.open(BOOK)
    def pg(i): return re.sub(r"\s+", " ", d[i].get_text("text"))
    t = pg(29)
    recs.append(base("Castrol Manual GL-4 80W-90", "gear oil", {"viscosity": "80W-90", "api": "API GL-4", "booklet_pack_sizes_printed": "1l and 5l",
          "application": "Recommended for use in heavy duty gear boxes of trucks, LCVs & cars where API GL-4 performance is recommended."},
          f"{BOOK.name}#p{30}", seg="car", conf="medium",
          desc="Multi-grade gear oil with good thermal stability and anti-wear / load-carrying characteristics (Castrol booklet).",
          notes="Booklet only. The price list has TRANSMAX MANUAL 80W-90; probably the same line under an older name, not assumed."))
    recs.append(base("Castrol Axle GL-5 85W-140", "gear oil", {"viscosity": "85W-140", "api": "API GL-5", "booklet_pack_sizes_printed": "1l and 5l",
          "application": "Recommended for use in heavy duty rear axles of trucks, LCVs & cars where API GL-5 performance is recommended."},
          f"{BOOK.name}#p{31}", seg="car", conf="low",
          desc="Multigrade gear oil recommended for axles, transaxles or differentials requiring API GL-5 oil (Castrol booklet).",
          notes="Booklet only (price list: TRANSMAX AXLE 85W-140). Mostly truck/LCV axle oil; kept at low confidence."))
    recs.append(base("Castrol Formula Gel Grease", "grease", {"nlgi": "2.5", "booklet_pack_sizes_printed": "500g, 1kg, 2kg, 3kg and 5kg"},
          f"{BOOK.name}#p{29}", seg="car", conf="medium",
          desc="Lithium semi-complex grease for wheel bearings of passenger cars, buses, farm equipment and commercial vehicles; stated drain interval 50000 km under ideal conditions (Castrol booklet)."))
    recs.append(base("Castrol Premium Longlife Grease", "grease", {"nlgi": "3", "booklet_pack_sizes_printed": "200g, 500g, 1kg, 2kg, 3kg, 5kg, 7kg and 20kg"},
          f"{BOOK.name}#p{28}", seg="car", conf="medium",
          desc="Lithium based NLGI 3 automotive grease for plain and anti-friction bearings in cars, trucks and heavy vehicles; 40000 km re-lubrication interval under ideal conditions (Castrol booklet)."))
    return recs

# ---------------------------------------------------------------- Recommends chart (transcribed by eye)
S5 = "MAGNATEC STOP-START 5W-30"; SUV4 = "MAGNATEC SUV 5W-40"; E54 = "EDGE 5W-40"; D15 = "MAGNATEC DIESEL 15W-40"
G30 = "GTX SUV 5W-30"; GD = "GTX DIESEL 15W-40"
# (make, fuel, [models], sump, [products], colour or None, emission_note or None)
CHART = [
 ("Audi","petrol",["A4","A6","Q5"],"4.6",["EDGE 5W-30 LL"],"black",None),
 ("Audi","petrol",["Q3"],"4",["EDGE 5W-30 LL"],"black",None),
 ("Audi","diesel",["A4"],"6.9",["EDGE 5W-30 LL"],"black",None),
 ("Audi","diesel",["A6"],"3.8",["EDGE 5W-30 LL"],"black",None),
 ("Audi","diesel",["A6 Quattro","Q7"],"8.2",["EDGE 5W-30 LL"],"black",None),
 ("Audi","diesel",["Q3"],"4.3",["EDGE 5W-30 LL"],"black",None),
 ("Audi","diesel",["Q5"],"5",["EDGE 5W-30 LL"],"black",None),
 ("Ford","petrol",["Aspire","Figo"],"4.1",[S5],"red",None),
 ("Ford","petrol",["Ecosport"],"4.1",[SUV4,S5],"red",None),
 ("Ford","diesel",["Aspire","Figo"],"3.8",[S5],"red",None),
 ("Ford","diesel",["Ecosport"],"3.8",[SUV4,S5],"red",None),
 ("Ford","diesel",["Endeavour"],None,[E54,SUV4],"red",None),
 ("Ford","diesel",["Freestyle"],None,[S5],"red",None),
 ("Honda","petrol",["Amaze","City","Civic","Jazz","Mobilio","WR-V"],"3.6",[S5,"MAGNATEC 0W-20"],"red",None),
 ("Honda","petrol",["CR-V"],None,[SUV4],"red",None),
 ("Honda","diesel",["Amaze","City","Civic","Jazz","Mobilio","WR-V"],"4.2",["EDGE 5W-30 LL",S5],"red",None),
 # Hyundai petrol BS-VI
 ("Hyundai","petrol",["Alcazar"],"4.3",[S5,"MAGNATEC 0W-20"],"green","BS-VI"),
 ("Hyundai","petrol",["Aura (GDI)","i20 (GDI)","Venue (GDI)","Verna (GDI)"],"3.6",[SUV4,S5],"green","BS-VI"),
 ("Hyundai","petrol",["Aura (MPI)","Grand i10 NIOS"],"3.6",[S5,"MAGNATEC 0W-20"],"green","BS-VI"),
 ("Hyundai","petrol",["Creta (GDI)"],"4.3",[SUV4,S5],"green","BS-VI"),
 ("Hyundai","petrol",["Creta (MPI)"],"3.8",[E54,SUV4,S5],"green","BS-VI"),
 ("Hyundai","petrol",["Elantra","Tucson"],"4",[SUV4,S5],"green","BS-VI"),
 ("Hyundai","petrol",["i20 (New)"],"3.4",[S5,"MAGNATEC 0W-20"],"green","BS-VI"),
 ("Hyundai","petrol",["Santro (New)"],"3",[S5,"MAGNATEC 0W-20"],"green","BS-VI"),
 ("Hyundai","petrol",["Venue (MPI)"],"3.8",[SUV4,S5,"MAGNATEC 0W-20"],"green","BS-VI"),
 ("Hyundai","petrol",["Verna (MPI)"],"3.8",[S5,"MAGNATEC 0W-20"],"green","BS-VI"),
 # Hyundai petrol BS-IV
 ("Hyundai","petrol",["Grand i10","Elite i20","i20 Active","i20 (1.2L)","Verna","Xcent"],"3.6",[S5],"black","BS-IV"),
 ("Hyundai","petrol",["Accent","i20 (1.4L)","Verna"],"3.3",[S5],"black","BS-IV"),
 ("Hyundai","petrol",["Creta (2018)"],"3.6",[SUV4,G30],"black","BS-IV"),
 ("Hyundai","petrol",["i10","Santro (Old)"],"3.1",[S5],"black","BS-IV"),
 ("Hyundai","petrol",["Sonata"],"4.3",[S5],"black","BS-IV"),
 ("Hyundai","petrol",["Venue"],"3.6",[SUV4,G30],"black","BS-IV"),
 # Hyundai diesel BS-VI
 ("Hyundai","diesel",["Alcazar","Aura","Creta","i10 NIOS","New i20","Verna"],"4.8",[SUV4,S5,"MAGNATEC 0W-20"],"green","BS-VI"),
 ("Hyundai","diesel",["Elantra"],"5.9",[SUV4,S5],"green","BS-VI"),
 ("Hyundai","diesel",["Tucson"],"7.6",[SUV4,S5],"green","BS-VI"),
 ("Hyundai","diesel",["Venue"],"4.8",[SUV4,S5],"green","BS-VI"),
 # Hyundai diesel BS-IV
 ("Hyundai","diesel",["Accent","Creta","Elantra","i20","Elite i20","i20 Active","Verna","Venue"],"5.3",[D15,SUV4],"black","BS-IV"),
 ("Hyundai","diesel",["Creta (2018)"],"5.3",[SUV4,G30],"black","BS-IV"),
 ("Hyundai","diesel",["Grand i10","Xcent"],"4.8",[D15],"black","BS-IV"),
 ("Hyundai","diesel",["Next Gen Verna"],"5.3",[E54,SUV4],"black","BS-IV"),
 ("Hyundai","diesel",["Venue"],"5.3",[SUV4],"black","BS-IV"),
 ("Hyundai","diesel",["Elantra","Sonata"],"5.9",[D15],"black","BS-IV"),
 ("Hyundai","diesel",["Sonata Transform"],"6.7",[D15],"black","BS-IV"),
 ("Kia","petrol",["Seltos GDI"],"4.2",[S5],"green",None),
 ("Kia","petrol",["Seltos MPI"],"3.8",[S5,"MAGNATEC 0W-20"],"green",None),
 ("Kia","petrol",["Sonet"],"3.4",[S5,"MAGNATEC 0W-20"],"green",None),
 ("Kia","petrol",["Sonet GDI"],"3.6",[SUV4,S5],"green",None),
 ("Kia","diesel",["Carnival"],"6.5",[SUV4,S5],"green",None),
 ("Kia","diesel",["Seltos"],"4.8",[S5,"MAGNATEC 0W-20"],"green",None),
 ("Kia","diesel",["Sonet"],"4.8",[SUV4,S5,"MAGNATEC 0W-20"],"green",None),
 ("MG","petrol",["Hector","Hector Plus"],"4.8",[SUV4,S5],"green",None),
 ("MG","diesel",["Hector","Hector Plus"],"4.8",[SUV4,S5],"green",None),
 ("Skoda","petrol",["Fabia","Laura","Octavia","Rapid","Superb"],"3.8",[E54],"black",None),
 ("Skoda","diesel",["Fabia","Laura","Octavia","Rapid"],"4",[E54],"black",None),
 ("Skoda","diesel",["Superb","Yeti"],"4.3",[E54],"black",None),
 ("Mahindra","petrol",["Thar"],"6",[SUV4],"red",None),
 ("Mahindra","petrol",["XUV 300"],"4",[SUV4],"red",None),
 ("Mahindra","diesel",["Alturas G4","Bolero","Marazzo","Scorpio","Thar","TUV 300","XUV 500","Xylo"],"6",[SUV4,GD],"red",None),
 ("Mahindra","diesel",["Bolero"],"5",[SUV4,GD],"red",None),
 ("Mahindra","diesel",["KUV 100"],"3.5",[SUV4,GD],"red",None),
 ("Mahindra","diesel",["XUV 300","XUV 500","Scorpio","New Thar","Marazzo"],"6",[SUV4,GD],"red",None),
 ("Maruti Suzuki","petrol",["Alto K10","Celerio","S-Presso"],"2.8",[S5,"MAGNATEC 0W-20","MAGNATEC 0W-16"],None,None),
 ("Maruti Suzuki","petrol",["Alto 800"],"3",[S5,"MAGNATEC 0W-20"],None,None),
 ("Maruti Suzuki","petrol",["Baleno","Brezza","Ciaz","Dzire","Ignis","Swift","S-Cross","Wagon R","XL6"],"3.1",[S5,"MAGNATEC 0W-20","MAGNATEC 0W-16"],None,None),
 ("Maruti Suzuki","petrol",["Eeco"],"4.2",[S5,G30],None,None),
 ("Maruti Suzuki","petrol",["Ertiga"],"3.1",[S5,"MAGNATEC 0W-20","MAGNATEC 0W-16",G30],None,None),
 ("Maruti Suzuki","petrol",["Estilo"],"2.9",[S5,"MAGNATEC 0W-20"],None,None),
 ("Maruti Suzuki","petrol",["SX4"],"4.3",[S5,"MAGNATEC 0W-20"],None,None),
 ("Maruti Suzuki","diesel",["Baleno","Dzire","Ignis","Swift"],"3.1",[S5,SUV4],None,None),
 ("Maruti Suzuki","diesel",["Brezza","Ciaz","S-Cross","SX4"],"3.2",[S5,SUV4],None,None),
 ("Maruti Suzuki","diesel",["Celerio"],"3.4",[S5],None,None),
 ("Maruti Suzuki","diesel",["Ertiga"],"3.2",[S5,G30],None,None),
 ("Mercedes-Benz","petrol",["CLS"],"6.5",[E54],"black",None),
 ("Mercedes-Benz","petrol",["E 250"],"7",[E54],"black",None),
 ("Mercedes-Benz","petrol",["E Class","R Class","S Class"],"8",[E54],"black",None),
 ("Mercedes-Benz","diesel",["C Class"],"6",[E54],None,None),
 ("Mercedes-Benz","diesel",["CLS","E 250"],"6.5",[E54],None,None),
 ("Mercedes-Benz","diesel",["E Class"],"8",[E54],None,None),
 ("Mercedes-Benz","diesel",["R Class"],"8.5",[E54],None,None),
 ("Mercedes-Benz","diesel",["S Class"],"9",[E54],None,None),
 ("Nissan","petrol",["Micra","Sunny","Terrano"],None,["MAGNATEC 10W-40","MAGNATEC 15W-40",SUV4],None,"printed as 'MAGNATEC 10W-40 / 15W-40 / MAGNATEC SUV 5W-40'"),
 ("Nissan","petrol",["Kicks","Magnite"],None,[D15,SUV4,S5],None,"printed as listed under the petrol rows"),
 ("Nissan","diesel",["Micra","Sunny","Terrano"],None,[D15],None,None),
 ("Renault","petrol",["Duster"],"4.8",[D15,SUV4],None,"chart lists MAGNATEC DIESEL 15W-40 for these rows as printed (petrol rows)"),
 ("Renault","petrol",["Kiger","Triber"],None,[D15,SUV4],None,"chart lists MAGNATEC DIESEL 15W-40 for these rows as printed (petrol rows)"),
 ("Renault","petrol",["Kwid"],"2.5",[D15,SUV4],None,"chart lists MAGNATEC DIESEL 15W-40 for these rows as printed (petrol rows)"),
 ("Renault","diesel",["Duster"],"5",[D15,SUV4],None,None),
 ("Tata","petrol",["Bolt"],"4",[S5],None,None),
 ("Tata","petrol",["Nexon","Tiago","Tigor"],"3.5",[S5,"MAGNATEC 0W-20"],None,None),
 ("Tata","diesel",["Bolt"],"3.2",[S5],None,None),
 ("Tata","diesel",["Harrier"],"5",[S5,"MAGNATEC 0W-20"],None,None),
 ("Tata","diesel",["Hexa"],"7.5",[D15,SUV4],None,None),
 ("Tata","diesel",["Indica Vista","Manza (TDI)"],"5.5",[D15,GD],None,None),
 ("Tata","diesel",["Nexon"],"5",[SUV4,S5,"MAGNATEC 0W-20"],None,None),
 ("Tata","diesel",["Safari"],"5",[S5,"MAGNATEC 0W-20",GD],None,None),
 ("Tata","diesel",["Sumo Grande (Dicor)"],"7.5",[D15,GD],None,None),
 ("Tata","diesel",["Sumo Grande (Turbo)"],"6.8",[D15,GD],None,None),
 ("Tata","diesel",["Tiago"],"4",[S5],None,None),
 ("Toyota","petrol",["Altis","Camry","Corolla"],"4.2",[S5],None,None),
 ("Toyota","petrol",["Cross","Etios","Liva"],"2.9",[S5],None,None),
 ("Toyota","petrol",["Innova"],"5.9",[S5],None,None),
 ("Toyota","petrol",["Glanza"],None,[S5,"MAGNATEC 0W-20"],"green",None),
 ("Toyota","petrol",["Innova Crysta"],None,[E54,SUV4],"green",None),
 ("Toyota","petrol",["Urban Cruiser"],None,[S5,"MAGNATEC 0W-20"],"green",None),
 ("Toyota","diesel",["Altis"],"4.1",[S5],None,None),
 ("Toyota","diesel",["Cross","Etios","Liva"],"3.9",[S5],None,None),
 ("Toyota","diesel",["Fortuner","Innova"],"6.9",[E54,SUV4],None,None),
 ("Toyota","diesel",["Innova Crysta","Fortuner"],None,[E54],"green",None),
 ("Volkswagen","petrol",["Jetta","Passat","Touareg","Vento"],"4",[E54],"black",None),
 ("Volkswagen","petrol",["Polo"],"3",[E54],"black",None),
 ("Volkswagen","diesel",["Jetta","Polo","Passat","Vento"],"4.5",[E54],"black",None),
 ("Volkswagen","diesel",["Touareg"],"6.7",[E54],"black",None),
]
COLOUR = {"black": "for vehicles earlier than BS-VI", "green": "for BS-VI vehicles", "red": "for both BS-VI and earlier vehicles"}

def load_booklet_chart():
    sys.path.insert(0, "/tmp") if False else None
    d = pymupdf.open(BOOK); rows = []
    GROUPS = {36: (34, 303, 629, 898), 37: (34, 303, 654, 924)}
    make = None
    for pi in (36, 37):
        ws = d[pi].get_text("words")
        for gi, g in enumerate(GROUPS[pi]):
            if pi == 37 and gi >= 2: continue  # tractor wet-brake list
            off = g - 34
            ws_h = [w for w in ws if g - 8 <= w[0] < g + 262 and 122 < w[1] < 394]
            ws_h.sort(key=lambda w: (round(w[1]), w[0]))
            lines = []
            for w in ws_h:
                if lines and abs(lines[-1][0] - w[1]) < 4: lines[-1][1].append(w)
                else: lines.append([w[1], [w]])
            for y, line in lines:
                oem = " ".join(w[4] for w in line if w[0] < 66 + off)
                model = " ".join(w[4] for w in line if 66 + off <= w[0] < 170 + off)
                sump = " ".join(w[4] for w in line if 170 + off <= w[0] < 203 + off)
                oil = " ".join(w[4] for w in line if w[0] >= 203 + off)
                if "Disclaimer" in oil or "Disclaimer" in oem or "Recommends" in oem or "manufacturer" in oem: continue
                if oem and not model and not sump and not oil: make = oem; continue
                if oem: make = oem
                rows.append((pi + 1, make, model, sump, oil))
    return rows

def build_reco():
    rows = []
    src = "RECCO CHART_72x48_Reignite.pdf (Castrol Recommends chart; transcribed from the page image)"
    for make, fuel, models, sump, prods, colour, note in CHART:
        for model in models:
            for p in prods:
                rows.append({"brand": "Castrol", "make": make, "model": model, "variant": None, "fuel": fuel,
                    "year_from": None, "year_to": None, "component": "Engine",
                    "fill_capacity": (sump + " litres") if sump else None, "tier": "Recommended",
                    "recommended_product": ("Castrol " + p), "viscosity": (re.search(r"\d{1,2}W-\d{2}", p) or [None])[0] if re.search(r"\d{1,2}W-\d{2}", p) else None,
                    "change_interval": None,
                    "products_all": ["Castrol " + x for x in prods],
                    "emission_standard": note if note in ("BS-VI", "BS-IV") else None,
                    "chart_colour_key": COLOUR.get(colour) if colour else None,
                    "source_chart": "RECCO chart 2026",
                    "source_ref": "RECCO CHART_72x48_Reignite.pdf",
                    "notes": (note if note not in ("BS-VI", "BS-IV") else None) or ("bare '0W-20/0W-16' in the chart read as MAGNATEC grades" if any(x.startswith("MAGNATEC 0W") for x in prods) else None)})
    for pg, make, model, sump, oil in load_booklet_chart():
        mk = {"Maruti": "Maruti Suzuki", "TATA": "Tata", "Mahindra": "Mahindra", "Volkswagen": "Volkswagen"}.get(make, make)
        model = re.sub(r"^Tata ", "", model)
        fuel = "diesel" if re.search(r"diesel|CRDi|TDI|Dicor|CNG", model, re.I) else ("petrol" if re.search(r"petrol|1\.8 Petrol", model, re.I) else None)
        if not fuel and "Diesel" in oil and "/" not in oil and "10W" not in oil: fuel = "diesel"
        if not fuel and re.search(r"\(Petrol\)", oil): fuel = "petrol"
        if not fuel and re.search(r"\(Diesel\)", oil): fuel = "diesel"
        model_full = model
        model = re.sub(r"\s*\(?\b(Petrol|Diesel)\b\)?", "", model).strip() if re.search(r"\b(Petrol|Diesel)\b", model) else model
        model = re.sub(r"\s+", " ", model)
        prods = [x.strip() for x in re.sub(r"\((Petrol|Diesel)\)", "", oil).split("/") if x.strip()]
        prods = [re.sub(r"EDGE (\d)W(\d\d)", r"EDGE \1W-\2", re.sub(r"EDGE 0W40", "EDGE 0W-40", x)) for x in prods]
        prods = ["MAGNATEC Diesel 15W-40" if x == "MAGNATEC Diesel" else x for x in prods]
        sp = sump if re.match(r"^[\d.\-]+$", sump or "") and sump != "-" else None
        if not prods: prods = [None]
        for p in prods:
            rows.append({"brand": "Castrol", "make": mk, "model": model, "variant": None, "fuel": fuel, "year_from": None, "year_to": None,
                "component": "Engine", "fill_capacity": (sp + " litres") if sp else None, "tier": "Recommended",
                "recommended_product": ("Castrol " + p) if p else None,
                "viscosity": (re.search(r"\d{1,2}W-\d{2}", p) or [None])[0] if p and re.search(r"\d{1,2}W-\d{2}", p) else None,
                "change_interval": None, "products_all": ["Castrol " + x for x in prods if x],
                "emission_standard": None, "chart_colour_key": None, "source_chart": "Castrol booklet 'Passenger Cars' chart (older models)",
                "source_ref": f"BRAND 123 BOOKLET.pdf#p{pg}",
                "notes": "Older-model chart; product cell empty in the booklet." if not p else "Older-model chart from the Castrol booklet (pre-BS-VI era models)."})
    return rows

def main():
    prods = build_products()
    with (OUT / "r5-castrol.jsonl").open("w") as f:
        for r in prods: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    reco = build_reco()
    with (OUT / "r5-castrol-recommendations.jsonl").open("w") as f:
        for r in reco: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(prods), "products;", len(reco), "recommendation rows")

if __name__ == "__main__":
    main()
