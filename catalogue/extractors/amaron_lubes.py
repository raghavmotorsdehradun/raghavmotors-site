"""Extractor: Amaron Hi-Life Lubes retailer list, 17 Oct 2026.

Source: inputs/pdf/FC-RTP & MRP-AI-22.10.2026.pdf (3 pages, text layer).
Takes part number, grade, pack size and section only. The RTP and MRP columns
are matched by the line regex but discarded. Writes raw/amaron_lubes.jsonl.

Series (Pro / Flo / Go / Transhield) is read from the part-number family code
(AHL-PR.. = Pro, AHL-FL.. = Flo, AHL-GO.. = Go, AHL-TS.. = Transhield).
"""
import json
import re
import sys
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "inputs" / "pdf" / "FC-RTP & MRP-AI-22.10.2026.pdf"
OUT = ROOT / "raw" / "amaron_lubes.jsonl"
SOURCE = "amaron-lubes-2026-10"

# section heading text -> (label, segment, product_type default)
SECTIONS = {
    "MOTORCYCLE OIL": ("Motorcycle Oil", "2w", "engine oil"),
    "PASSENGER CAR MOTOR OIL": ("Passenger Car Motor Oil", "car", "engine oil"),
    "3W OIL": ("3W Oil", "3w", "engine oil"),
    "GREASE (in KG)": ("Grease", "unknown", "grease"),
    "DIESEL ENGINE OIL": ("Diesel Engine Oil", "cv", "engine oil"),
    "GEAR OIL": ("Gear Oil", "unknown", "gear oil"),
    "Automotive Fluid": ("Automotive Fluid", "car", "automotive fluid"),
    "HYDROFLO": ("Hydroflo", "unknown", "hydraulic oil"),
    "INDUSTRIAL GEAR OILS": ("Industrial Gear Oil", "unknown", "industrial gear oil"),
    "INDUSTRIAL GREASE": ("Industrial Grease", "unknown", "grease"),
    "INDUSTRIAL TRANSMISSION OILS": ("Industrial Transmission Oil", "unknown", "industrial oil"),
    "INDUSTRIAL TURBINE OILS": ("Industrial Turbine Oil", "unknown", "industrial oil"),
    "OTHERS": ("Others", "unknown", "industrial oil"),
}
SERIES = {"PR": "Pro", "FL": "Flo", "GO": "Go", "TS": "Transhield"}

LINE = re.compile(
    r"^(?:[A-Z]+ )?(AHL-\S+) (.+?) (\d+(?:\.\d+)?K?) (\d+)(?: [A-Z])? (\d+|NA)$")
VISC = re.compile(r"\b(?:\d{1,2}W-?\d{2,3}|EP ?90|\d{2}W)\b")


def pack_of(code, packval):
    suffix = code.rsplit("-", 1)[1]
    if packval.endswith("K"):
        return f"{packval[:-1]} kg"
    if suffix.endswith("K"):
        return f"{float(packval):g} kg"
    if suffix.endswith("G"):
        return f"{float(packval):g} kg"
    return f"{float(packval):g} L"


def parse_grade(g):
    s = {"grade_raw": g}
    m = VISC.search(g)
    if m:
        s["viscosity"] = m.group().replace(" ", "")
    rest = g
    mj = re.search(r"JASO (MA2|MB)", g)
    if mj:
        s["jaso"] = mj.group(1)
        rest = rest.replace(mj.group(0), "")
    ma = re.search(r"ACEA (\S+)", g)
    if ma:
        s["acea"] = ma.group(1)
        rest = rest.replace(ma.group(0), "")
    if m:
        rest = rest.replace(m.group(), "", 1)
    rest = rest.replace("API", "").strip()
    rest = re.sub(r"\s+", " ", rest)
    # de-duplicate repeated tokens like "SN SN"
    toks = []
    for t in rest.split():
        if not toks or toks[-1] != t:
            toks.append(t)
    rest = " ".join(toks)
    if rest and (mj or ma or re.match(r"^(S[A-P]|SPC|CI|CH|CK|CF|CD|SF|GL|DOT)", rest)):
        key = "api" if not rest.startswith("DOT") else "grade"
        s[key] = rest
    return s


def main():
    recs = []
    section = None
    for pno, page in enumerate(pdfplumber.open(PDF).pages, 1):
        for raw in page.extract_text().splitlines():
            line = raw.strip()
            m = re.match(r"^Amaron Hi-Life Lubes - (.+)$", line)
            if m:
                section = SECTIONS.get(m.group(1).strip())
                if section is None and "Price List" not in m.group(1):
                    raise SystemExit(f"unknown section {m.group(1)!r}")
                continue
            m = LINE.match(line)
            if not m or section is None:
                continue
            code, grade, packval, _rtp, _mrp = m.groups()
            label, seg, ptype = section
            fam = code.split("-")[1]
            series = SERIES.get(fam[:2]) if label not in ("Grease", "Automotive Fluid") else None
            if fam.startswith("TS") and fam.startswith("TSUT"):
                ptype = "gear oil"
            elif label == "Automotive Fluid":
                if "DOT" in grade:
                    ptype = "brake fluid"
                elif "ADBLUE" in grade:
                    ptype = "diesel exhaust fluid"
                else:
                    ptype = "coolant"
            elif label == "Others" and "COLANT" in code:
                ptype = "coolant"
            specs = parse_grade(grade)
            specs["pack_size"] = pack_of(code, packval)
            if series:
                specs["series"] = series
            conf = "high"
            note = None
            if label == "Automotive Fluid" and re.search(r"-(210L|1000L|200L)$", code):
                seg = "unknown"
            if label == "Automotive Fluid" and "EVCOLANT" in code:
                seg = "unknown"
            if label == "Diesel Engine Oil":
                conf = "medium"
                note = "Segment cv inferred from the diesel engine oil section; list does not say car or truck."
            if code == "AHL-GOMC-10W30MB80W90-COM":
                note = "Combo pack printed as 'COMBO-SL 10W-30 MB & 80W-90', 0.92 L."
            if label in ("Hydroflo", "Others", "Industrial Grease", "Industrial Gear Oil",
                         "Industrial Transmission Oil", "Industrial Turbine Oil"):
                name = f"Amaron Hi-Life {grade}"  # grade text already names the product and pack
            else:
                name = f"Amaron Hi-Life {label} {grade} {specs['pack_size']}"
            recs.append(dict(
                source=SOURCE, source_ref=f"FC-RTP & MRP-AI-22.10.2026.pdf#p{pno}",
                source_type="pdf", brand="Amaron Hi-Life", product_type=ptype,
                name_raw=name,
                part_number=code, alt_part_numbers=[], specs=specs,
                fitment=[], fitment_raw=[],
                fits_all_cars=False, vehicle_segment=seg, description_raw=None,
                image_urls=[], image_files=[], confidence=conf, notes=note))
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(recs)} records to {OUT}")


if __name__ == "__main__":
    sys.exit(main())
