"""R5 v2: official Bosch India Clutch Components catalogue (v1.0, July 2026, cached cache/r5/web/bosch_clutch_components_catalogue.pdf) is the main source (OE numbers, diameters, full model lists); the shop photo table adds SOP/EOP years. Original: Bosch Clutch Systems for passenger cars (new launch leaflet, shop photos 'WhatsApp Image 2026-12-05 at 7.59.43 PM.jpeg' (leaflet)
and '... 7.59.43 PM (1).jpeg' (application table)) -> research/r5-bosch-clutch.jsonl.
The table photo is skewed and has a glare spot, so rows were read from enhanced 2x crops. The MRP column is NOT captured.
5 rows are unreadable under the glare (listed in notes, not guessed). 21 part numbers 0 986 150 000 .. 021 (no 015), as the leaflet says.
Run from catalogue/: python3 -I extractors/r5_bosch_clutch.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from r5_common import ROOT, base, write

REF_T = "photos/WhatsApp Image 2026-12-05 at 7.59.43 PM (1).jpeg"
REF_L = "photos/WhatsApp Image 2026-12-05 at 7.59.43 PM.jpeg"
M = {"Maruti": "Maruti Suzuki", "Honda": "Honda", "Mahindra": "Mahindra", "Toyota": "Toyota", "VW": "Volkswagen", "Hyundai": "Hyundai"}
# pn -> [(make, model, fuel, sop, eop)]
T = {
 "000": [("Maruti", "Swift 1.2i", "Gasoline", 2011, 2018), ("Maruti", "Dzire BS VI", "Gasoline", 2020, 2026), ("Maruti", "Wagon R 1.2", "Gasoline", 2019, 2026),
         ("Maruti", "Alto 1.0", "Gasoline", 2010, 2020), ("Maruti", "Dzire 1.2", "Gasoline", 2017, 2020), ("Maruti", "Ignis 1.2", "Gasoline", 2017, 2020),
         ("Maruti", "Ritz 1.2 Generation I", "Gasoline", 2009, 2012), ("Maruti", "Swift 1.2", "Gasoline", 2010, 2011)],
 "001": [("Maruti", "Celerio", "Gasoline", 2014, 2021), ("Maruti", "Swift 1.2i Dzire", "Gasoline", 2010, 2017)],
 "002": [("Maruti", "Alto 800 BS VI", "Gasoline", 2020, 2023), ("Maruti", "Alto 0.8", "Gasoline", 2006, 2012)],
 "003": [("Honda", "Amaze 1.2", "Gasoline", 2013, 2026), ("Honda", "City 1.5", "Gasoline", 2014, 2018)],
 "004": [("Mahindra", "Scorpio 2.2 TD", "Diesel", 2015, 2018), ("Mahindra", "Scorpio 2.2 TD", "Diesel", 2007, 2014)],
 "005": [("Toyota", "Innova 2.5 CRDi", "Diesel", 2004, 2019)],
 "006": [("Toyota", "Innova Crysta 2.4TD BS IV", "Diesel", 2016, 2020)],
 "007": [("Toyota", "Etios 1.4D", "Diesel", 2011, 2020)],
 "008": [("VW", "Polo 1.2D", "Diesel", 2010, 2014), ("VW", "Polo 1.5 TD", "Diesel", 2014, 2018), ("VW", "Polo 1.5 TDi", "Diesel", 2018, 2019),
         ("VW", "Polo 1.5 TDi", "Diesel", 2014, 2018), ("VW", "Polo BS VI", "Diesel", 2019, 2022)],
 "009": [("VW", "Vento 1.6 D", "Diesel", 2010, 2014), ("VW", "Vento 1.5 TDi", "Diesel", 2016, 2019), ("VW", "Vento 1.5 TD", "Diesel", 2014, 2019)],
 "010": [("VW", "Polo 1.2", "Gasoline", 2010, 2026), ("VW", "Polo 1.0", "Gasoline", 2018, 2022)],
 "011": [],
 "012": [("Maruti", "Swift 1.3 Dzire TD", "Diesel", 2008, 2012), ("Maruti", "Baleno 1.3 TD", "Diesel", 2015, 2020)],
 "013": [("Maruti", "Ertiga 1.4 Generation I", "Gasoline", 2012, 2018), ("Maruti", "Ciaz 1.4", "Gasoline", 2014, 2018)],
 "014": [("Mahindra", "XUV500 2.2D", "Diesel", 2011, 2018)],
 "016": [("Hyundai", "Grand i10 1.2", "Gasoline", 2013, 2020), ("Hyundai", "Xcent 1.2", "Gasoline", 2014, 2020), ("Hyundai", "i10 1.2 i 16V", "Gasoline", 2008, 2017)],
 "017": [("Hyundai", "Eon 0.8", "Gasoline", 2011, 2019), ("Hyundai", "Santro 1.1 i 12V", "Gasoline", 2002, 2003), ("Hyundai", "Santro 1.1 CNG", "Gasoline and gas", 2007, 2014)],
 "018": [("Hyundai", "i10 1.1 i", "Gasoline", 2007, 2017), ("Hyundai", "Santro 1.1", "Gasoline", 2018, 2022), ("Hyundai", "Santro 1.1 CNG", "Gasoline and gas", 2018, 2022)],
 "019": [("Hyundai", "Creta 1.6", "Gasoline", 2015, 2021)],
 "020": [("Hyundai", "Creta 1.4 TD", "Diesel", 2015, 2021), ("Hyundai", "Elite i20 1.4 TD", "Diesel", 2014, 2020), ("Hyundai", "Creta 1.6 TD", "Diesel", 2015, 2020),
         ("Hyundai", "i20 1.4 TD", "Diesel", 2009, 2014)],
 "021": [("Maruti", "Baleno 1.2 BS VI", "Gasoline", 2022, 2026), ("Maruti", "Baleno 1.2", "Gasoline", 2015, 2019), ("Maruti", "Baleno 1.2", "Gasoline", 2015, 2019)],
}

import re, warnings
warnings.filterwarnings("ignore")
import pymupdf
PDF = ROOT / "cache/r5/web/bosch_clutch_components_catalogue.pdf"
URL = "https://www.boschaftermarket.com/xrm/media/images/country_specific/in/parts_11/clutch_components/pdf_77/bosch_clutch_components_catalogue.pdf"
MK = {"MARUTI": "Maruti Suzuki", "HONDA": "Honda", "MAHINDRA": "Mahindra", "TOYOTA": "Toyota", "VW (VOLKSWAGEN)": "Volkswagen", "HYUNDAI": "Hyundai"}
FUEL = {"P": "Petrol", "D": "Diesel", "P+G": "Petrol + gas"}
DESC = ("Bosch Clutch Systems for passenger cars: clutch cover assembly and clutch disc assembly set. Benefits listed by Bosch: smooth clutch engagement, "
        "reliable torque transfer, precise gear shift, long service life.")
txt = "\n".join(pymupdf.open(PDF)[i].get_text() for i in (7, 8, 9))
recs = []
make = None
blocks = re.split(r"(?=Suitable for |Clutch Set\s*\n)", txt)
cur = None
for b in blocks:
    m = re.match(r"Suitable for ([A-Z ()]+)", b)
    if m: make = MK[m.group(1).strip()]; continue
    m = re.match(r"Clutch Set\s*\n(0 986 150 \d{3})\s*\nOE PN : (.+?)\s*Diameter : Outer (\d+) x Inner (\d+) mm\s*\n(.*?)(?:\n\(P\) Petrol|\n\*Pictures|\Z)", b, re.S)
    if not m: continue
    pn, oe, od, idm, apps = m.groups()
    apps = re.sub(r"\s+", " ", apps).strip()
    items = re.findall(r"(.+?)\s*\((P\+G|P|D)\)(?:,\s*|$)", apps)
    k = pn[-3:]
    yrs = {}
    for mk0, mo, fuel, sop, eop in T.get(k, []):
        yrs[mo.lower().replace(" ", "")] = (sop, eop)
    fit, raw = [], []
    for mo, f in items:
        mo = mo.strip(" ,")
        y = yrs.get(mo.lower().replace(" ", ""), (None, None))
        fit.append({"make": make, "model": mo, "year_from": y[0], "year_to": y[1], "note": FUEL[f]})
        raw.append(f"{make} {mo} ({FUEL[f]})" + (f" {y[0]}-{y[1]}" if y[0] else ""))
    oes = [o.strip() for o in re.sub(r"\s+", " ", oe).split(",") if o.strip()]
    recs.append(base("r5-bosch-clutch-catalogue", URL + "#p8-10", "pdf", "Bosch", "clutch kit", f"Bosch clutch set {pn}", pn,
                     alt_part_numbers=[f"{make.split()[0].upper()} {o}" for o in oes], fitment=fit, fitment_raw=raw,
                     specs={"pack": "clutch set (cover assembly and clutch disc)", "disc_diameter": f"outer {od} x inner {idm} mm", "oe_numbers": ", ".join(oes)},
                     description_raw=DESC, confidence="high", vehicle_segment="car",
                     notes="Official Bosch India clutch components catalogue v1.0 (July 2026); years (SOP-EOP) added from the shop's photo of the application table where legible."))
assert len(recs) == 21, len(recs)
write(ROOT / "research/r5-bosch-clutch.jsonl", recs)
