"""r4 NGK India: ignition coil and glow plug application charts (ngkntk.in, 2020/02 PDFs) -> research/r4-ngk.jsonl.
Charts were read with pymupdf text and the rows transcribed below (small, 13 rows). No prices exist in these charts.
Run from catalogue/: python3 -I extractors/r4_ngk.py"""
import json, re
from pathlib import Path
OUT = Path(__file__).resolve().parents[1] / "research/r4-ngk.jsonl"
COIL = "https://www.ngkntk.in/wp-content/uploads/2020/02/Ignition-Coil-Application-Chart.pdf"
GLOW = "https://www.ngkntk.in/wp-content/uploads/2020/02/Glow-Plug-Application-Chart.pdf"
# (part, make as printed, model list as printed)
COILS = [
 ("U4008", "Maruti Suzuki", "Wagon R 1.1L (M16A)/ Swift 1.2L (M16A)/ Gypsy (F10A)/ Eeco (G13B)/ Super Carry (G13B)/ Zen Estilo (M16A)"),
 ("U5228", "Maruti Suzuki", "Wagon R 1.1L (K10B)/ Swift 1.2L (K12B)/ Zen Estilo (K10B)/ Ritz (K12B)/ SX4 (1.4L I4 K14B/ 1.2L I4 K12B)/ A-Star (K10B)/ Alto 800 (F8D)/ Alto K10 (K10C)"),
 ("U5411", "Maruti Suzuki", "New Wagon R (K12C)/ New Swift (K12C)/ New Dzire (K12C)/ Ciaz (1.4L K14B/ 1.2L K12B)/ Ignis (1.2L K12C I4)/ Baleno (1.0L BoosterJet/ K12C)"),
 ("U5412", "Honda", "City (1.5L i-VTEC)/ Amaze (1.2L i-VTEC)/ Brio (1.2L i-VTEC)/ Jazz (1.2L i-VTEC)/ WR-V (1.2L i-VTEC)/ Mobilio (1.2L i-VTEC)/ BR-V (1.5L i-VTEC)"),
 ("U5413", "Toyota", "Etios 1.5L (2NRFE)/ Etios Cross (1.2L 3NRFE/ 1.5L 2NRFE)/ Etios Liva 1.2L (3NRFE)"),
]
GLOWS = [
 ("IJ001", "Ford", "Fiesta 1.4 TDCi, Fusion 1.4 TDCi, Figo (1.4 ltr, 8V SOHC)"),
 ("IJ004", "Ford", "Ikon 1.8D"),
 ("IJ002", "Maruti Suzuki", "Swift (DDiS 1.3 ltr), Swift Dzire, Dzire, Ritz, S-Cross, Ciaz/ Ciaz Facelift, Ertiga, SX4, Vitara Brezza, Baleno (model from 2016), Ignis (model from Jan'17)"),
 ("IJ008", "Maruti Suzuki", "Zen"),
 ("IJ002", "Fiat", "Punto, Grande Punto (1.3 ltr), Linea"),
 ("IJ002", "Tata", "Indica Vista D, Bolt (1.3 ltr), Zest (1.3 ltr)"),
 ("IJ003", "Tata", "Sumo"),
 ("IJ005", "Tata", "Safari DICOR (2.2 ltr), Aria 2.2 DICOR, Tiago (1.0 ltr), Xenon/ Xenon XT (2.2 ltr), Hexa XT, Safari Storme (2.2 ltr)"),
 ("IJ008", "Tata", "Indica, Indigo, Indigo Marina, Venture (1.4 ltr)"),
 ("IJ007", "Mahindra", "Verito (1.5 ltr), Logan (1.5 ltr)"),
 ("IJ005", "Mahindra", "XUV 500, TUV 300 (1.5 ltr), Scorpio (2.2 ltr), Bolero (1.5 ltr) (from 2016 m Hawk 2nd Generation Model)"),
 ("IJ006", "Hyundai", "i20/ i20 Elite (1.4 ltr), Grand i10 (1.1 ltr), Creta (1.4/ 1.6 ltr), Verna (1.5 ltr), Verna Fluidic (1.4/ 1.6 ltr), Xcent (1.1 ltr), Elantra (1.6 ltr)"),
 ("IJ007", "Nissan", "Sunny/ Evalia/ Micra/ Terrano (1.5 Ltr K9K Engine)"),
 ("IJ007", "Renault", "Pulse/ Scala/ Duster (1.5 Ltr K9K Engine)"),
]
def split_models(s, sep):
    out, depth, cur = [], 0, ""
    for ch in s:
        if ch == "(": depth += 1
        if ch == ")": depth -= 1
        if ch in ",/" and depth == 0:
            out.append(cur.strip()); cur = ""
        else: cur += ch
    if cur.strip(): out.append(cur.strip())
    return out
def fit(make, s, sep):
    res = []
    for m in split_models(s, sep):
        mm = re.match(r"^(.*?)\s*(\(.*\)|\d\.\d.*)?$", m)
        model, note = mm.group(1).strip(), (mm.group(2) or "").strip()
        if model == 'Super Carry': continue  # light commercial, kept only in fitment_raw
        res.append({"make": make, "model": model, "year_from": None, "year_to": None, "note": note or None})
    return res
def build(rows, ref, ptype, name, sep, extra):
    by = {}
    for pn, make, models in rows:
        r = by.setdefault(pn, {"fitment": [], "raw": []})
        r["fitment"] += fit(make, models, sep); r["raw"].append(f"{make}: {models}")
    for pn, r in by.items():
        yield {"source": "r4-ngk-india-charts", "source_ref": ref, "source_type": "web", "brand": "NGK", "product_type": ptype,
               "name_raw": f"NGK {name} {pn}", "part_number": pn, "alt_part_numbers": [], "specs": extra, "fitment": r["fitment"],
               "fitment_raw": r["raw"], "fits_all_cars": False, "vehicle_segment": "car", "description_raw": None, "image_urls": [],
               "image_files": [], "confidence": "high",
               "notes": "Niterra India (NGK) application chart, Feb 2020 edition: models launched after ~2019 may be missing. Light-commercial/2W rows not included."}
recs = list(build(COILS, COIL, "ignition coil", "ignition coil", ",", {"chart_edition": "NGK India Ignition Coil Application Chart, 2020"}))
recs += list(build(GLOWS, GLOW, "glow plug", "glow plug", ",", {"chart_edition": "NGK India Glow Plug Application Chart, 2020", "engine_type": "diesel"}))
OUT.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in recs))
print(len(recs))
