"""r5: Bosch filters from the shop folder PDFs (cabin leaflet, standard cabin list, imported filters).
Writes research/r5-bosch-filters.jsonl. Prices, MRP and coupon columns are never read.
Leaflet (image-only PDF) is hand-transcribed from rendered pages (LEAFLET below)."""
import json, re, sys, collections
from pathlib import Path
import pymupdf

ROOT = Path(__file__).resolve().parent.parent
IN = ROOT / "inputs" / "r5"
OUT = ROOT / "research" / "r5-bosch-filters.jsonl"

MAKE = {"Maruti": "Maruti Suzuki", "VW": "Volkswagen", "VW (Volkswagen)": "Volkswagen", "TATA": "Tata", "Tata Motors": "Tata",
        "KIA": "Kia", "Mercedes Benz": "Mercedes-Benz", "MERCEDES BENZ": "Mercedes-Benz", "Mahindra": "Mahindra", "AUDI": "Audi",
        "BMW": "BMW", "SKODA": "Skoda", "VOLKSWAGEN": "Volkswagen", "LAND ROVER": "Land Rover", "Skoda": "Skoda"}


def fmt_pn(p):
    p = re.sub(r"\s", "", p)
    if len(p) == 10 and p[0] == "F":
        return f"{p[0]} {p[1:4]} {p[4:7]} {p[7:]}"
    if len(p) == 10 and p.isdigit():
        return f"{p[0]} {p[1:4]} {p[4:7]} {p[7:]}"
    return p


def split_oe(s):
    return [x.strip() for x in re.split(r"[,/;]", s or "") if x.strip()]


# (make, models text, type, bosch pn, OE refs) from "1078 Cabin Filter Leaflet" page 2 (rendered, read by eye)
LEAFLET = [
 ("Audi", "Q5 3.0 TDI, A4, A5, S4, S5", "carbon", "1987432369", "8K0819439A"),
 ("Audi", "A3, Q3", "part", "1987432097", "1K0819644B"),
 ("BMW", "X1 sDrive, 320i, 325i", "carbon", "1987432424", "64316962549/64319313517"),
 ("Ford", "Figo, Fiesta, Fusion", "part", "F002H26399", ""),
 ("Hyundai", "Creta", "part", "F002H24944", "971332H001/97133F2000"),
 ("Hyundai", "i20 Active, Elite i20", "part", "F002H24945", "971331S000"),
 ("Hyundai", "Verna Fluidic 1.5D, Verna Fluidic 1.6D", "part", "F002H24946", "971334L000"),
 ("Hyundai", "i20 Old Models", "part", "F002H26627", "971331J000"),
 ("Land Rover", "Range Rover Evoque, Discovery", "carbon", "1987432405", "LR000901"),
 ("Land Rover", "Range Rover 2, 3 & 4, Range Rover Sport", "part", "1987432190", "T2H8151"),
 ("Maruti Suzuki", "Swift BS4 & BS6, Baleno BS4 & BS6, Ertiga, XL6", "part", "F002H24939", "95850M55R00/95861M74L00"),
 ("Maruti Suzuki", "Vitara Brezza, Ciaz, S-Cross", "part", "F002H24940", "95850M79M00"),
 ("Maruti Suzuki", "Alto, A-Star", "part", "F002H24938", "990J0M79GS0010"),
 ("Maruti Suzuki", "Ritz", "part", "F002H26624", "9586051K00"),
 ("Maruti Suzuki", "Ignis", "part", "F002H24942", "95850M66RC0"),
 ("Maruti Suzuki", "Wagon R 2009-2018", "part", "F002H24943", ""),
 ("Mercedes-Benz", "E 250 Diesel", "carbon", "1987432051", "1248350047"),
 ("Mercedes-Benz", "E Class, CLS 320 CDI", "part", "1987432081", "2118300218"),
 ("Mercedes-Benz", "C & E Class new models", "carbon", "1987435001", "2048300518/2128300318"),
 ("Mercedes-Benz", "EQC 400 4Matic, AMG E63 4Matic, GL 350 Bluetec, E 200, GLC 200, GLE 250, GLC 300, GLE 350d", "carbon", "1987435058", "2058350147"),
 ("Mercedes-Benz", "C Class old models", "part", "1987432070", "2038300118"),
 ("Nissan", "Terrano", "part", "F002H24948", "272773223R"),
 ("Renault", "Duster", "part", "F002H24948", "U9585001/272773223R"),
 ("Skoda", "Fabia, Rapid", "part", "F002H26626", "6R0820367"),
 ("Skoda", "Laura, Superb, Octavia", "part", "1987432097", "1K0819644A"),
 ("Skoda", "Octavia old model, Superb old model", "carbon", "1987432312", ""),   # leaflet prints 6R0820367 here (looks like a typo): not used
 ("Toyota", "Innova, Fortuner", "part", "F002H24941", "87139-06080/87139-02060"),
 ("Toyota", "Etios Cross, Etios Liva", "part", "F002H24983", "871390D060"),
 ("Toyota", "Camry, Corolla", "part", "1987432190", "8713902020"),
 ("Toyota", "Camry, Land Cruiser Prado, Corolla", "part", "1987432084", "88508-52040"),
 ("Volkswagen", "Polo, Ameo, Vento", "carbon", "1987432312", "1H0091800"),
 ("Volkswagen", "Polo, Vento", "part", "F002H26626", "6R0820367"),
 ("Volkswagen", "Jetta, Passat", "part", "1987432097", "1K0819644"),
 ("Volvo", "XC60, S60 & S80", "carbon", "1987432405", "31390880"),
 ("Mahindra", "XUV 500", "part", "F002H24984", "1203CAA03680N"),
]

recs = collections.OrderedDict()   # pn(no spaces) -> record


def get(pn, ptype, src, ref, seg="car"):
    k = re.sub(r"\s", "", pn)
    if k not in recs:
        recs[k] = dict(source=src, source_ref=ref, source_type="pdf", brand="Bosch", product_type=ptype,
                       name_raw=f"Bosch {ptype.title()} {fmt_pn(pn)}", part_number=fmt_pn(pn), alt_part_numbers=[], specs={},
                       fitment=[], fitment_raw=[], fits_all_cars=False, vehicle_segment=seg, description_raw=None,
                       image_urls=[], image_files=[], confidence="high", notes=None)
    return recs[k]


def add_models(r, make, models_text, note=None):
    models_text = re.sub(r"(\d),(\d-t)", r"\1.\2", models_text)
    prev = None
    for m in [x.strip() for x in re.split(r",|;", models_text) if x.strip()]:
        m = re.sub(rf"^{re.escape(make)}\s*[-–]?\s+(?=[A-Z0-9])", "", m, flags=re.I).strip() if make.lower() in m.lower()[:len(make)+1] else m
        m = re.sub(r"^(VW|Skoda)\s*[-–]\s*", "", m).strip()
        if not m:
            continue
        if m[0].isdigit() and prev is not None and re.fullmatch(r"[\dA-Za-z ]{1,5}", m):
            prev["model"] += " " + m          # "A3 16, 18, 18T" engine codes
            continue
        prev = dict(make=make, model=m, year_from=None, year_to=None, note=note)
        r["fitment"].append(prev)


def add_alts(r, alts):
    for a in alts:
        a = re.sub(r"\s", "", a)
        if a and a not in r["alt_part_numbers"] and a != re.sub(r"\s", "", r["part_number"]):
            r["alt_part_numbers"].append(a)


# 1. leaflet
for make, models, t, pn, oe in LEAFLET:
    r = get(pn, "cabin filter", "r5-bosch-cabin-leaflet-1078", "1078_Cabin Filter Leaflet_A4_Opt 1 with MRP_LR.pdf#p2")
    r["specs"]["filter_type"] = "cabin"
    r["specs"]["cabin_filter_media"] = "Activated carbon" if t == "carbon" else "Particulate"
    add_alts(r, split_oe(oe))
    add_models(r, make, models)
    r["fitment_raw"].append(f"{make}: {models}")

# 2. standard cabin list 2025-03 (text layer read by eye; MRP and coupon columns not transcribed)
STD = [
 ("F002H24941", "Toyota: Innova 2.5 CRDi, Innova 2.0, Fortuner 2.8 TD, Innova 2.0i", "8713906080"),
 ("F002H24983", "Toyota: Etios 1.5i, Etios 1.5 Liva, Etios 1.4D Liva, Etios Cross 1.5 V, Etios Cross 1.2 G, Etios Cross 1.4TD, Etios 1.2i Liva", "87139-0D060"),
 ("F002H26634", "Toyota: Innova Crysta, Fortuner 2nd Gen (After 2016), Legender, Innova Hycross, Hilux", "871390K050"),
 ("F002H26638", "Tata: Harrier, Safari 2nd Gen 2.0 Ltr", "541283406015"),
 ("F002H26633", "Tata: Nexon all models, Nexon EV", "543883403601"),
 ("F002H26626", "Volkswagen: Polo 1.2 TDI, Polo 1.0, Polo 1.2 TSI, Polo 1.6 TDI, Vento 1.5 TDI Highline; Skoda: Rapid 1.6, Fabia 1.4 TDI, Fabia 1.2, Fabia 1.2 TDI, Fabia 1.6 i, Fabia 1.4, Rapid 1.0, Rapid 1.5 TD", "6Q0820367"),
 ("F002H26647", "Renault: Kwid, Redi Go", "272771154R"),
 ("F002H24939", "Maruti Suzuki: Dzire BS6, Ertiga 1.5 CNG Generation II, Ertiga 1.5 Smart Hybrid Generation II, Ciaz Generation I, Swift 1.2, Dzire 1.2, Baleno; Toyota: Glanza 1.2", "95861M74L00"),
 ("F002H24940", "Maruti Suzuki: Ciaz S Smart Hybrid BS-VI, S-Cross 1.2, Vitara Brezza, Ciaz BS6, S-Cross 1.6 TD 2WD, XL6 1.5 VVT Smart Hybrid, Ciaz BS IV Generation I & II; Toyota: Urban Cruiser Hyryder, Urban Cruiser", "95850M79M00"),
 ("F002H24938", "Maruti Suzuki: Alto 0.8i 12V, Alto 800 BS-VI, Alto 1.0i, A-Star 1.0i 12V", "990J0M79GS0010"),
 ("F002H24942", "Maruti Suzuki: Wagon R BS6, Ignis 1.3 TD, Ignis 1.2", "95850M66RC0,95850M69RB0"),
 ("F002H26630", "Maruti Suzuki: Celerio 1.0, Celerio 0.8 TD", "990J0M76MS0010"),
 ("F002H24943", "Maruti Suzuki: Wagon R 1.0, Wagon R 1.2, Wagon R 1.1i 16V, Wagon R Stingray 1.0", "990J0M67LS00L0"),
 ("F002H26624", "Maruti Suzuki: Ritz 1.2 Generation I & II", "95860-51K00"),
 ("F002H24948", "Mahindra: Verito Vibe 1.5D, Logan 1.5 Diesel, Verito 1.4i; Renault: Duster 1.5 TD, Duster BS-VI, Duster 1.6; Nissan: Terrano 1.6, Terrano 1.5 D", "272771000R,272773223R"),
 ("F002H26639", "Mahindra: Bolero Neo, Thar, TUV 300, Marazzo", "S1201A000081N"),
 ("F002H26632", "Mahindra: XUV 300, XUV 3XO, XUV 400 EV", "S1203C010161N"),
 ("F002H26637", "Mahindra: XUV700", "S1203C001091N"),
 ("F002H26635", "Hyundai: i20 2020 Onwards, Venue, Verna 2017 onwards, Sonet; Kia: Carens", "97133H6100"),
 ("F002H26646", "Hyundai: Creta 2nd Gen 2020 onwards, Alcazar, Elantra; Kia: Seltos", "97133S5000"),
 ("F002H24945", "Hyundai: i20 Active 1.2, Elite i20 1.4 (2015 to 2020)", "97133C7100,971331S000"),
 ("F002H24944", "Hyundai: Elantra 1.8 i, Creta 1.6 CRDi, Creta 1.4 TD, Elantra 2.0 CRDi", "97133A0000,971332H001"),
 ("F002H24946", "Hyundai: Verna 1.4 i, Verna 1.6", "97133-4L000"),
 ("F002H26636", "Hyundai: Grand i10 Nios, Santro 3rd Gen 1.1L, Aura, Exter 1.2", "97133C4000"),
 ("F002H26627", "Hyundai: i20 1.4 CRDi Before 2012 Model", "97133-1J000"),
 ("F002H26631", "Honda: City 1.5 i 8V, Jazz 1.5 TD, WR-V 1.5 TD, Jazz 1.2 i-VTEC BS VI, Amaze First & Sec Gen 1.5, Jazz 1.2, WR-V 1.2, City 1.3 i 16V, WR-V 1.5, Amaze 1.2", "80291T9DK01"),
 ("F002H26399", "Ford: Ecosport BS-VI, Figo, Fiesta", ""),
]
for pn, app, oe in STD:
    r = get(pn, "cabin filter", "r5-bosch-standard-cabin-list-2025-03", "202503_Standard Cabin Filters List with MRP, Coupon.pdf#p1")
    r["specs"]["filter_type"] = "cabin"
    r["specs"].setdefault("cabin_filter_media", "Particulate")
    add_alts(r, split_oe(oe))
    r["fitment_raw"].append(app)
    for seg in app.split(";"):
        mk, txt = seg.split(":", 1)
        add_models(r, mk.strip(), txt)

# 3. imported filters (Phase 1&2 gives per-make applications; Phase 1 adds the 13-char article numbers)
TYPES = {"Air Filter": "air filter", "Oil Filter": "oil filter", "Fuel Filter": "fuel filter", "Cabin Filter": "cabin filter"}
d = pymupdf.open(IN / "Imported Filters - Phase 1&2.pdf")
section = None
for pno, page in enumerate(d, 1):
    L = [l.strip() for l in page.get_text().splitlines() if l.strip()]
    i = 0
    while i < len(L):
        l = L[i]
        if l in ("AUDI", "BMW", "LAND ROVER", "MERCEDES BENZ", "SKODA", "VOLKSWAGEN"):
            section = MAKE[l]; i += 1; continue
        if re.fullmatch(r"(F0\d{8}|\d{10})", l):
            j = i + 1
            while j < len(L) and not re.fullmatch(r"[\d,]+\.\d\d", L[j]):
                j += 1
            blk = L[i + 1:j]
            oe = blk.pop()
            while blk and blk[-1].endswith(",") is False and False:
                pass
            # type lines
            ty = []
            while blk and (blk[0] in TYPES or blk[0].rstrip(",") in TYPES or blk[0] == "Activated Carbon"):
                ty.append(blk.pop(0))
            tys = " ".join(ty)
            ptype = next((v for k, v in TYPES.items() if k in tys), "filter")
            # OE may span two lines when previous line ends with ","
            while blk and blk[-1].endswith(",") is False and False:
                pass
            app = " ".join(blk)
            # if OE line lost its second half (e.g. "30733894,LR019192" fine) nothing to do
            r = get(l, ptype, "r5-bosch-imported-filters", "Imported Filters - Phase 1&2.pdf#p%d" % pno)
            r["specs"]["filter_type"] = ptype.replace(" filter", "")
            if "Activated Carbon" in tys:
                r["specs"]["cabin_filter_media"] = "Activated carbon"
            r["specs"]["imported_article"] = "yes"
            add_alts(r, split_oe(oe))
            r["fitment_raw"].append(f"{section}: {app}")
            # clean 'Audi -' prefix
            txt = re.sub(r"^(Audi|BMW|Skoda|VW|Volkswagen|Mercedes Benz)\s*[-–]\s*", "", app.strip(), flags=re.I)
            txt = txt.strip(" ;,")
            if r["vehicle_segment"] == "car":
                pass
            add_models(r, section, txt.replace("; VW- ", ", "))
            i = j + 1; continue
        i += 1
# Phase 1: 13-char article numbers as extra identifiers
d = pymupdf.open(IN / "Imported Filters - Phase 1.pdf")
txt = d[0].get_text()
for m in re.finditer(r"^(\w{10}[A-Z0-9]{3})\s*$\s*^(\w{10})\s*$", txt, re.M):
    k = m.group(2)
    if k in recs:
        add_alts(recs[k], [m.group(1)])
        recs[k]["source"] = recs[k]["source"]

# luxury: mark low-value dedupe of repeated fitment
for r in recs.values():
    seen = set(); fit = []
    for f in r["fitment"]:
        key = (f["make"], f["model"])
        if key not in seen:
            seen.add(key); fit.append(f)
    r["fitment"] = fit
    r["alt_part_numbers"] = r["alt_part_numbers"][:10]
    if r["specs"].get("imported_article"):
        r["notes"] = "Imported (European-model) article listed in the Bosch India imported filters list; check availability."

with open(OUT, "w") as f:
    for r in recs.values():
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
print(len(recs), "records")
