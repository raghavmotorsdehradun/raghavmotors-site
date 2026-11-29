"""Extractor: Motul India price list, July 2026 (MCO effective 1.07.2026).

Source: inputs/pdf/Price List- July'26.pdf (6 pages, text layer).
Rows are "PRODUCT  pack  [RBP]  [MRP]". Only product name and pack size are kept;
the trailing price numbers are matched and discarded. Motul prints no part numbers,
so part_number is null (the harness keys on brand + name + specs).
Writes raw/motul.jsonl.
"""
import json
import re
import sys
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "inputs" / "pdf" / "Price List- July'26.pdf"
OUT = ROOT / "raw" / "motul.jsonl"
SOURCE = "motul-india-2026-07"

# Page -> (default segment, default product_type, section label as printed)
PAGES = {
    1: ("2w", "engine oil", "MCO (motorcycle oils)"),
    2: ("2w", "engine oil", "MCO (motorcycle oils)"),
    3: ("car", "engine oil", "PASSENGER CAR MOTOR OILS"),
    4: ("cv", "engine oil", "HEAVY DUTY DIESEL OILS"),
    5: ("unknown", "car care", "CARE & ADDITIVES"),
    6: ("unknown", "gear oil", "GEAR OILS, GREASES & TRANSMISSION"),
}

# Row: name, pack (number, optional *), then 0-2 price numbers (dropped)
ROW = re.compile(r"^(.+?) (\d+(?:\.\d+)?)\*?(?: \d+){0,2}$")
VISC = re.compile(r"\b(\d{1,2}W ?-?\d{2,3})\b")
API = re.compile(r"\(([A-Z]{2}-?\d\+?)\)")


def fmt_pack(v):
    f = float(v)
    if f < 1:
        return f"{round(f * 1000):g} ml"
    return f"{f:g} L"


def classify(page, name):
    """Return (product_type, segment, fits_all_cars, confidence, note)."""
    seg, ptype, _ = PAGES[page]
    n = name.upper()
    fits_all, conf, note = False, "high", None
    if page in (1, 2):
        if "BRAKE FLUID" in n:
            return "brake fluid", "car", True, "medium", "Listed in the motorcycle oils section; DOT 4 brake fluid, fit by spec."
        if "GEAR" in n and "COMBI" not in n:
            ptype = "gear oil"
        if n.startswith("FORK OIL"):
            ptype = "fork oil"
        if "2T" in n:
            ptype = "engine oil"
        return ptype, "2w", False, conf, note
    if page == 3:
        return "engine oil", "car", False, ("medium" if "SUV" in n else conf), note
    if page == 4:
        if n.startswith("AGRI"):
            return "engine oil", "tractor", False, "medium", "AGRI range (tractor); segment inferred from the product name."
        return "engine oil", "cv", False, "medium", "Heavy duty diesel section; segment inferred."
    if page == 5:
        moto = any(k in n for k in ("CHAIN", "HELMET", "MOTORCYCLE", "MOTO"))
        if moto:
            return "car care", "2w", False, conf, "Motorcycle care product."
        if "FLUSH" in n and "CAR" in n:
            return "oil additive", "car", True, conf, None
        if any(k in n for k in ("SYSTEM CLEAN", "THROTTLE")):
            return ("fuel additive" if "SYSTEM CLEAN" in n else "car care"), "car", True, conf, None
        return "car care", "car", True, "medium", None
    # page 6
    if any(k in n for k in ("ATF", "DCTF", "CVTF")):
        return "transmission fluid", "car", False, conf, None
    if "COOL" in n or "INUGEL" in n:
        return "coolant", ("2w" if "MOTOCOOL" in n else "car"), False, conf, None
    if "GREASE" in n:
        return "grease", "unknown", False, conf, None
    if n.startswith(("SAFCO", "TEKMA")):
        return "industrial oil", "unknown", False, "medium", "Industrial oil, not a vehicle product."
    if "UTTO" in n:
        return "gear oil", "tractor", False, "medium", "UTTO fluid (tractor transmission/hydraulic)."
    return "gear oil", "unknown", False, conf, None


def main():
    recs = []
    with pdfplumber.open(PDF) as pdf:
        for pno, page in enumerate(pdf.pages, 1):
            section_seg = None
            for raw in page.extract_text().splitlines():
                line = raw.strip()
                if "THREE WHEELER" in line:
                    section_seg = "3w"
                    continue
                if line.startswith(("MOTUL INDIA", "203 B", "MCO Effective", "PRODUCT", "PASSENGER",
                                    "HEAVY", "CARE &", "GEAR OILS,")):
                    continue
                m = ROW.match(line)
                if not m:
                    print("skip:", line, file=sys.stderr)
                    continue
                name, pack = m.groups()
                ptype, seg, fits_all, conf, note = classify(pno, name)
                if section_seg and pno == 2:
                    seg = section_seg
                    ptype = "engine oil"
                    note = "Three wheeler (CNG/auto) engine oil section."
                specs = {"pack_size": fmt_pack(pack)}
                if re.search(r"CLOTH|SPONGE", name, re.I):
                    specs["pack_size"] = "1 pc"
                    note = (note + " " if note else "") + "List column says litres; item is a single piece."
                elif ptype == "grease":
                    specs["pack_size"] = f"{float(pack):g} kg"
                    conf = "medium"
                    note = (note + " " if note else "") + "Pack unit assumed kg for grease (list column header says L)."
                v = VISC.search(name)
                if v:
                    specs["viscosity"] = re.sub(r"^(\d{1,2}W)-?(\d{2,3})$", r"\1-\2", v.group(1).replace(" ", ""))
                a = API.search(name)
                if a:
                    specs["api"] = a.group(1)
                if "NON - COUPON" in name.upper() or "NON PROMO" in name.upper():
                    note = (note + " " if note else "") + "Name carries a non-coupon / non-promo label as printed."
                recs.append(dict(
                    source=SOURCE, source_ref=f"Price List- July'26.pdf#p{pno}", source_type="pdf",
                    brand="Motul", product_type=ptype, name_raw=f"{name} {specs['pack_size']}",
                    part_number=None, alt_part_numbers=[], specs=specs,
                    fitment=[], fitment_raw=[], fits_all_cars=fits_all,
                    vehicle_segment=seg, description_raw=None,
                    image_urls=[], image_files=[], confidence=conf, notes=note))
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(recs)} records to {OUT}")


if __name__ == "__main__":
    sys.exit(main())
