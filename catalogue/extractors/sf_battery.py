"""Extractor: SF Sonic (Exide Industries) retailer list, 1 Oct 2026.

Source: inputs/pdf/Retailer Price List SF Vehicular & 2WL 1stOct26.pdf (1 page).
The text layer of this PDF is scrambled (rotated glyph runs), so the table was
transcribed from the rendered page image into DATA below. Only Ah, product code,
warranty and series are taken. The price column is not transcribed.
Writes raw/sf_battery.jsonl.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw" / "sf_battery.jsonl"
SOURCE = "sf-retailer-2026-10"
REF = "Retailer Price List SF Vehicular & 2WL 1stOct26.pdf#p1"

# (series header as printed, product_type, segment, warranty_months or None, note, rows)
# rows: (Ah as printed, product code, warranty as printed)
DATA = [
    ("CAR/SUV: 4W SERIES 72: 72M WARRANTY", "car battery", "car", 72, None, [
        ("35", "72S-35R/L", "36F+36P"), ("45", "72S-55LS", "36F+36P"),
        ("74", "72S-DIN74L", "36F+36P"), ("100", "72S-DIN100L", "36F+36P")]),
    ("CAR/SUV: 4W SERIES 66: 66M WARRANTY", "car battery", "car", 66, None, [
        ("35", "66S-38B20R/L", "30F+36P"), ("40", "66S-40LBH/RBH", "30F+36P")]),
    ("CAR/SUV: 4W SERIES 60: 60M WARRANTY", "car battery", "car", 60,
     "List says also applicable for 4W SERIES 55 with enhanced 60M warranty.", [
        ("44", "60S-DIN44R/LH", "30F+30P"), ("45", "60S-45LBH", "30F+30P"),
        ("50", "60S-DIN50L", "30F+30P"), ("54", "60S-55D23L", "30F+30P"),
        ("55", "60S-DIN55R/L", "30F+30P"), ("60", "60S-DIN60L", "30F+30P"),
        ("66", "60S-DIN66", "30F+30P"), ("68", "60S-75D23LBH", "30F+30P"),
        ("72", "60S-85D26R", "30F+30P"), ("80", "60S-DIN80L", "30F+30P")]),
    ("CAR/SUV: HYBRID X: 60M WARRANTY", "car battery", "car", 60, None, [
        ("38", "HX-M42", "30F+30P"), ("45", "HX-N55", "30F+30P"), ("70", "HX-DIN70", "30F+30P")]),
    ("CAR/SUV: HYBRID X: 48M WARRANTY", "car battery", "car", 48, None, [
        ("47", "HXDIN47RMFEFB", "24F+24P"), ("52", "HXDIN52RMFEFB", "24F+24P"),
        ("78", "HXDIN78LMFEFB", "24F+24P")]),
    ("CAR/SUV: 4W SERIES 48: 48M WARRANTY", "car battery", "car", 48,
     "List says also applicable for 4W SERIES 44 with enhanced 48M warranty.", [
        ("33", "48S-36B19L", "24F+24P"), ("35", "48S-38B20L/R", "24F+24P"),
        ("65", "48S-70R/L", "24F+24P"), ("65", "48S-70RF/LF", "24F+24P"),
        ("65", "48S-80D26R", "24F+24P"), ("68", "48S-80D23R", "24F+24P"),
        ("85", "48S-105D31R/L", "24F+24P")]),
    ("CAR/SUV: 4W SERIES 36: 36M WARRANTY", "car battery", "car", 36, None, [
        ("65", "36S-700RF/LF", "18F+18P")]),
    ("3WL/LCV: AUTORIDER SERIES 24: 24M WARRANTY", "lcv battery", "lcv", 24,
     "List says also applicable for AUTORIDER SERIES 18 with enhanced 24M warranty.", [
        ("32", "24S-32R", "24F"), ("35", "24S-40L", "24F"), ("60", "24S-60L/R", "24F")]),
    ("3WL/LCV: AUTORIDER SERIES 12: 12M WARRANTY", "lcv battery", "lcv", 12, None, [
        ("50", "12S-600L", "12F")]),
    ("CV: TRUCKER SERIES 42: 42M WARRANTY", "truck battery", "cv", 42, None, [
        ("80", "42S-80R", "24F+18P"), ("88", "42S-88L", "24F+18P"),
        ("100", "42S-100R", "24F+18P"), ("100", "42S-100H29R", "24F+18P"),
        ("120", "42S-120R", "24F+18P"), ("130", "42S-130R", "24F+18P"),
        ("150", "42S-150R", "24F+18P"), ("180", "42S-180R", "24F+18P")]),
    ("TRACTOR: TRACTOR SERIES 42: 42M WARRANTY", "tractor battery", "tractor", 42, None, [
        ("75", "42S-75R/RFT", "24F+18P"), ("88", "42S-TR88L", "24F+18P"),
        ("90", "42S-90H29L/R", "24F+18P"), ("100", "42S-100L", "24F+18P")]),
    ("CV: TRUCKER SERIES 36: 36M WARRANTY", "truck battery", "cv", 36, None, [
        ("75", "36EWS-80R/L", "18F+18P"), ("100", "36EWS-100R/L", "18F+18P"),
        ("130", "36EWS-130R", "18F+18P"), ("150", "36EWS-150R", "18F+18P")]),
    ("TRACTOR: TRACTOR SERIES 36: 36M WARRANTY", "tractor battery", "tractor", 36, None, [
        ("90", "36EWS-90R/L", "18F+18P")]),
    ("2WL: 2W SERIES 48: 48M WARRANTY", "two-wheeler battery", "2w", 48, None, [
        ("2.5", "48S-TZ2.5L", "24F+24P"), ("4", "48S-TZ4A", "24F+24P"),
        ("5", "48S-TZ5A", "24F+24P"), ("5", "48S-TZ5L-B", "24F+24P"),
        ("5", "48S-TZ6", "24F+24P"), ("6", "48S-TZ7", "24F+24P"),
        ("7", "48S-T7B-B", "24F+24P"), ("9", "48S-TZ9", "24F+24P"),
        ("9", "48S-TZ9-B", "24F+24P"), ("12", "48S-TX14", "24F+24P"),
        ("14", "48S-14L-A2", "24F+24P")]),
    ("E-RICKSHAW: VAAHAK TUBULAR", "e-rickshaw battery", "3w", None, None, [
        ("135", "12S-2300TL", "12F"), ("150", "15S-2700TL", "15F")]),
    ("E-RICKSHAW: VAAHAK FLAT", "e-rickshaw battery", "3w", None, None, [
        ("100", "6S-1500L", "6F"), ("100", "7S-1600L", "7F"), ("120", "9S-1800L", "9F")]),
    ("E-RICKSHAW: NEXCHARGE LiTHIUM ION BATTERY", "e-rickshaw battery", "3w", None,
     "Lithium-ion, 51.2 V. Warranty printed as 36M FOC.", [
        ("100", "FLC8-SFNXLIB51V3Y", "36M FOC")]),
]

# Non-battery items on the same list (no Ah)
EXTRA = [
    ("E-RICKSHAW: LiTHIUM ION BATTERY CHARGER", "e-rickshaw charger", "3w", "131115102001", "24M FOC", "48V,25A", False),
    ("DM WATER : PRO LIFE", "battery water", "car", "AJDMWATER-5L", "NA", "5 LTR", True),
]


def terminal_of(code):
    # Trailing polarity letters as printed in the product code
    m = re.search(r"(L/R|R/L|LBH/RBH|LF/RF|RF/LF|L|R)$", code)
    return m.group(1) if m else None


def mk(ptype, seg, code, specs, conf, note, fits_all=False, series=None):
    return dict(
        source=SOURCE, source_ref=REF, source_type="pdf",
        brand="SF Sonic", product_type=ptype,
        name_raw=f"SF Sonic {code}" + (f" ({series})" if series else ""),
        part_number=code, alt_part_numbers=[], specs=specs,
        fitment=[], fitment_raw=[], fits_all_cars=fits_all,
        vehicle_segment=seg, description_raw=None,
        image_urls=[], image_files=[], confidence=conf, notes=note)


def main():
    recs = []
    for header, ptype, seg, months, note, rows in DATA:
        series = header.split(": ", 1)[1].split(":")[0].strip() if header.count(":") >= 2 else header.split(": ", 1)[1]
        for ah, code, warr in rows:
            specs = {"capacity_ah": ah, "series": series, "warranty_raw": warr}
            if months is not None:
                specs["warranty_months"] = str(months)
            elif warr.endswith("M FOC"):
                specs["warranty_months"] = warr.split("M")[0]
            t = terminal_of(code)
            if t:
                specs["terminal"] = t
            n = note
            if "LITHIUM" in header.upper():
                specs["voltage"] = "51.2 V"
            recs.append(mk(ptype, seg, code, specs, "high", n, series=series))
    for header, ptype, seg, code, warr, size, fits_all in EXTRA:
        specs = {"pack_size": size if ptype == "battery water" else None, "warranty_raw": warr}
        if ptype == "e-rickshaw charger":
            specs = {"rating": size, "warranty_raw": warr, "warranty_months": "24"}
        recs.append(mk(ptype, seg, code, {k: v for k, v in specs.items() if v}, "high", None, fits_all))
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(recs)} records to {OUT}")


if __name__ == "__main__":
    sys.exit(main())
