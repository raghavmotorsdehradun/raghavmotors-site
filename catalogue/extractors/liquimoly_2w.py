"""Extractor: Liqui Moly two-wheeler price list, October 2026 (lower priority).

Source: inputs/pdf/Liqui Moly Two Wheeler Price List_October 26.pdf (image only, 6 pages;
p1 cover, p2 to p4 tables, p5 terms, p6 contacts). Transcribed from rendered pages.
Only motorbike-specific items are emitted (vehicle_segment "2w"). Rows that repeat a
car-list article number (coolant, brake fluid, brake parts, greases, service products,
vehicle care, Octane Plus, E20 additive and so on) are skipped here because liquimoly.py
already carries them with fits_all_cars true. Prices are not transcribed.
Writes raw/liquimoly-2w.jsonl.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw" / "liquimoly-2w.jsonl"
PDF = "Liqui Moly Two Wheeler Price List_October 26.pdf"
SOURCE = "liquimoly-2w-2026-10"

# (page, section, product_type, rows(id, name, pack))
DATA = [
 (2, "Motorcycle Engine Oils / Street Race", "engine oil", [
  ("2592", "Motorbike 4T Synth 5W-40 Street Race", "1 L"),
  ("20753", "Motorbike 4T Synth 10W-40 Street Race", "1 L"),
  ("1502", "Motorbike 4T Synth 10W-50 Street Race", "1 L")]),
 (2, "Motorcycle Engine Oils / Street", "engine oil", [
  ("23226", "Motorbike 4T 10W-30 Street", "1 L"), ("23224", "Motorbike 4T 10W-40 Street", "1 L"),
  ("23239", "Motorbike 4T 10W-50 Street", "1 L"), ("23228", "Motorbike 4T 15W-50 Street", "1 L"),
  ("2722", "Motorbike 4T 15W-50 Street", "20 L"), ("3816", "Motorbike HD Synth 20W-50 Street", "1 L"),
  ("3817", "Motorbike HD Synth 20W-50 Street", "4 L"), ("3818", "Motorbike HD Synth 20W-50 Street", "20 L")]),
 (2, "Motorcycle Engine Oils / Scooter", "engine oil", [
  ("21458", "Motorbike 4T 10W-40 Scooter MB Formula", "800 ml")]),
 (2, "Motorcycle Engine Oils / Off Road", "engine oil", [
  ("3018", "Motorbike 4T Synth 5W-40 Offroad Race", "1 L")]),
 (2, "Fork Oil / Shock Absorber Oils", "fork oil", [
  ("1523", "Motorbike Fork Oil 5W Light", "500 ml"), ("3099", "Motorbike Fork Oil 7.5W Medium/Light", "500 ml"),
  ("1506", "Motorbike Fork Oil 10W Medium", "500 ml"), ("1524", "Motorbike Fork Oil 15W Heavy", "500 ml")]),
 (3, "Motorbike Additive", "oil additive", [
  ("3444", "Motorbike MoS2 Shooter", "20 ml"), ("20597", "Motorbike Engine Flush Shooter", "80 ml"),
  ("7822", "Motorbike 4T Shooter", "80 ml"), ("7820", "Motorbike Speed Shooter", "80 ml"),
  ("34207", "Motorbike Performance Pack", "180 ml")]),
 (3, "Motorbike Maintainance Product", "car care", [
  ("1508", "Motorbike Chain Lube", "250 ml"), ("1602", "Motorbike Chain and Brake Cleaner", "500 ml"),
  ("1591", "Motorbike Chain Lube white", "400 ml"), ("1603", "Motorbike Helmet Interior Cleaner", "300 ml"),
  ("1579", "Motorbike Tire Inflator and Sealer", "300 ml"), ("1625", "Motorbike Foam Filter Oil", "500 ml"),
  ("20745", "Motorbike Foam Filter Oil (Spray)", "400 ml"), ("1299", "Motorbike Foam Filter Cleaner", "1 L"),
  ("3039", "Motorbike Gloss Spray Wax", "400 ml")]),
]
VISC = re.compile(r"\b(\d{1,2}(?:\.\d)?W(?:-\d{2,3})?)\b")


def main():
    recs = []
    for page, section, ptype, rows in DATA:
        for code, name, pack in rows:
            specs = {"pack_size": pack, "liqui_moly_section": section}
            m = VISC.search(name)
            if m:
                specs["viscosity"] = m.group(1)
            recs.append(dict(
                source=SOURCE, source_ref=f"{PDF}#p{page}", source_type="pdf", brand="Liqui Moly",
                product_type=ptype, name_raw=f"{name} {pack}", part_number=code, alt_part_numbers=[],
                specs=specs, fitment=[], fitment_raw=[], fits_all_cars=False, vehicle_segment="2w",
                description_raw=None, image_urls=[], image_files=[], confidence="high",
                notes="Transcribed from image-only PDF. Motorcycle product."))
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(recs)} records to {OUT}")


if __name__ == "__main__":
    sys.exit(main())
