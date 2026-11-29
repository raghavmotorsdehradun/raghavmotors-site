"""Extractor: Amara Raja (Amaron / Powerzone) After Market dealer list, 04 June 2026.

Source: inputs/pdf/Dealer Price List-04 June-2026.pdf (1 page, text layer).
Reads the part-number column only. The price columns are never read or written.
Writes raw/amaron_battery.jsonl.

Printed facts used: part number, the section header (warranty group such as
"G-60 (30+30)", "HUPS-36 MONTHS WARRANTY (Sine Wave)", "Two-Wheeler G (24+24)").
Not printed in this list: Ah, series name (Pro/Go/...), vehicle fit. They stay null.
"""
import json
import re
import sys
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "inputs" / "pdf" / "Dealer Price List-04 June-2026.pdf"
OUT = ROOT / "raw" / "amaron_battery.jsonl"
SOURCE = "amaron-dealer-2026-06"
REF = "Dealer Price List-04 June-2026.pdf#p1"

# Section header text -> (product_type, vehicle_segment, warranty_months, group label, confidence, note)
SECTIONS = [
    (r"^G-60 \(30\+30\)", "car battery", "car", 60, "G-60 (30+30)", "medium", None),
    (r"^G-50 \(25\+25\)", "car battery", "car", 50, "G-50 (25+25)", "medium", None),
    (r"^G -24 Months Flat", "battery", "unknown", 24, "G-24 Months Flat", "low",
     "Vehicle type not printed in the list; segment unknown."),
    (r"^G-36 \(24\+12\)", "battery", "unknown", 36, "G-36 (24+12)", "low",
     "Vehicle type not printed in the list; segment unknown."),
    (r"^E Rikshaw Batteries \(G-12\)", "e-rickshaw battery", "3w", 12, "G-12", "medium", None),
    (r"^G-9/12", "battery", "unknown", None, "G-9/12", "low",
     "Vehicle type not printed in the list; segment unknown. Warranty months taken from the code (09 or 12)."),
    (r"^HUPS-36 MONTHS WARRANTY \(Sine Wave\)", "home UPS inverter", "unknown", 36, "HUPS Sine Wave", "medium",
     "Home UPS product, not a vehicle battery."),
    (r"^HUPS-36 MONTHS WARRANTY \(Square Wave\)", "home UPS inverter", "unknown", 36, "HUPS Square Wave", "medium",
     "Home UPS product, not a vehicle battery."),
    (r"^SHORT /JUMBO/ TALL TUBULAR", "inverter battery", "unknown", None, "Short/Jumbo/Tall Tubular", "medium",
     "Inverter battery, not a vehicle battery. Warranty not printed."),
    (r"^Two-Wheeler G \(24\+24\)", "two-wheeler battery", "2w", 48, "Two-Wheeler G (24+24)", "medium", None),
]

CODE_RE = re.compile(r"^(?:APZ|PZA|AUC)-[A-Z0-9]{2,3}-\S+$")


def classify_columns(page):
    """Return list of (section_index, code) in reading order using word positions."""
    words = page.extract_words(keep_blank_chars=False, use_text_flow=False)
    mid = page.width / 2
    # group words into lines by rounded top, separately for left and right halves
    out = []
    for half in ("L", "R"):
        ws = [w for w in words if (w["x0"] < mid) == (half == "L")]
        lines = {}
        for w in ws:
            lines.setdefault(round(w["top"] / 3), []).append(w)
        for k in sorted(lines):
            ws_line = sorted(lines[k], key=lambda w: w["x0"])
            text = " ".join(w["text"] for w in ws_line)
            out.append((half, text))
    return out


def terminal_of(code):
    m = re.search(r"(L/R|R/L|L|R)$", code)
    return m.group(1) if m else None


def specs_for(code, warranty, group):
    s = {}
    if warranty is not None:
        s["warranty_months"] = str(warranty)
    s["warranty_group"] = group
    m = re.search(r"DIN(\d+)", code)
    if m:
        s["din_size"] = "DIN" + m.group(1)
    m = re.search(r"(\d{2,3}[A-H]\d{2})", code)
    if m:
        s["jis_size"] = m.group(1)
    t = terminal_of(code)
    if t:
        s["terminal"] = t
    return s


def main():
    page = pdfplumber.open(PDF).pages[0]
    lines = classify_columns(page)
    recs = []
    cur = None
    for half, text in lines:
        for i, sec in enumerate(SECTIONS):
            if re.match(sec[0], text):
                cur = sec
                break
        else:
            first = text.split(" ")[0]
            if CODE_RE.match(first) and cur is not None:
                code = first
                _, ptype, seg, warr, group, conf, note = cur
                if group == "G-9/12":
                    warr = int(code.split("-")[1])
                recs.append(dict(
                    source=SOURCE, source_ref=REF, source_type="pdf",
                    brand="Amaron", product_type=ptype,
                    name_raw=code, part_number=code, alt_part_numbers=[],
                    specs=specs_for(code, warr, group),
                    fitment=[], fitment_raw=[], fits_all_cars=False,
                    vehicle_segment=seg, description_raw=None,
                    image_urls=[], image_files=[], confidence=conf, notes=note))
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(recs)} records to {OUT}")


if __name__ == "__main__":
    sys.exit(main())
