"""Extractor: Liqui Moly car price list, October 2026 (distributor Octagen, India).

Source: inputs/pdf/Liqui Moly Car Price List_011026_new.pdf. The PDF is image only,
so the table was transcribed from the rendered pages (p2 to p6) into DATA below.
Only item ID (article number), product name and pack size are taken. The STD PACK,
RRP and MRP columns are not transcribed. Writes raw/liquimoly.jsonl.

Row: (item_id, name, pack, sub-section as printed)
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw" / "liquimoly.jsonl"
SOURCE = "liquimoly-car-2026-10"
PDF = "Liqui Moly Car Price List_011026_new.pdf"

# (page, section heading, product_type, fits_all_cars, rows)
DATA = [
 (2, "TOP TEC ENGINE OILS (0W SERIES)", "engine oil", False, [
  ("21410", "Top Tec 6600 SAE 0W-20", "1 L"), ("21411", "Top Tec 6600 SAE 0W-20", "5 L"),
  ("20777", "Top Tec 6100 0W-30", "1 L"), ("20779", "Top Tec 6100 0W-30", "5 L")]),
 (2, "TOP TEC ENGINE OILS", "engine oil", False, [
  ("8972", "Top Tec 4200 5W-30 New Generation", "1 L"), ("8973", "Top Tec 4200 5W-30 New Generation", "5 L"),
  ("9510", "Top Tec 4100 5W-40", "1 L"), ("9511", "Top Tec 4100 5W-40", "5 L")]),
 (2, "SYNTHOIL ENGINE OILS", "engine oil", False, [
  ("9514", "Synthoil Energy 0W-40", "1 L"), ("2451", "Synthoil Energy 0W-40", "4 L"),
  ("1855", "Synthoil High Tech 5W-40", "1 L"), ("1856", "Synthoil High Tech 5W-40", "5 L"),
  ("8908", "Synthoil Race Tech GT1 10W-60", "1 L"), ("8909", "Synthoil Race Tech GT1 10W-60", "5 L")]),
 (2, "HIGH TECH ENGINE OILS", "engine oil", False, [
  ("9506", "Longtime High Tech 5W-30", "1 L"), ("9507", "Longtime High Tech 5W-30", "5 L")]),
 (2, "MOLYGEN ENGINE OILS", "engine oil", False, [
  ("21356", "Molygen New Generation 0W-20", "1 L"), ("21357", "Molygen New Generation 0W-20", "4 L"),
  ("9047", "Molygen New Generation 5W-30", "1 L"), ("9089", "Molygen New Generation 5W-30", "4 L"),
  ("8576", "Molygen New Generation 5W-40", "1 L"), ("8578", "Molygen New Generation 5W-40", "4 L"),
  ("9056", "Molygen New Generation 5W-40", "60 L"),
  ("21224", "Molygen New Generation 5W-30 DPF", "1 L"), ("21225", "Molygen New Generation 5W-30 DPF", "4 L")]),
 (3, "LEICHTLAUF PERFORMANCE ENGINE OILS", "engine oil", False, [
  ("21883", "Leichtlauf Performance 0W-20", "1 L"), ("21887", "Leichtlauf Performance 0W-20", "4 L"),
  ("21363", "Leichtlauf Performance 5W-30", "1 L"), ("21592", "Leichtlauf Performance 5W-30", "4 L")]),
 (3, "SPECIAL TEC ENGINE OILS", "engine oil", False, [
  ("20631", "Special Tec V 0W-20", "1 L"), ("20632", "Special Tec V 0W-20", "5 L"),
  ("6738", "Special Tec AA 0W-20", "1 L"), ("9705", "Special Tec AA 0W-20", "4 L"),
  ("8902", "Special Tec F 0W-30", "1 L"), ("8903", "Special Tec F 0W-30", "5 L"),
  ("2325", "Special Tec F 5W-30", "1 L"), ("2326", "Special Tec F 5W-30", "5 L")]),
 (3, "MOS2 ENGINE OILS", "engine oil", False, [
  ("2570", "MoS2 Low-Friction 15W-40", "1 L"), ("2571", "MoS2 Low-Friction 15W-40", "5 L")]),
 (3, "AUTOMATIC TRANSMISSION FLUIDS / STEERING GEAR OILS", "transmission fluid", False, [
  ("3640", "Dual Clutch Transmission Oil 8100", "1 L"), ("20626", "Dual Clutch Transmission Oil 8100", "5 L"),
  ("3681", "Top Tec ATF 1200", "1 L"), ("3662", "Top Tec ATF 1400", "1 L"),
  ("3659", "Top Tec ATF 1600", "1 L"), ("21176", "Top Tec ATF 1600", "5 L"),
  ("3687", "Top Tec ATF 1800", "1 L"), ("20662", "Top Tec ATF 1800", "5 L"),
  ("3648", "Top Tec ATF 1900", "1 L"), ("21378", "Top Tec ATF 1950", "1 L")]),
 (3, "MANUAL TRANSMISSION FLUIDS / HYPOID TRANSMISSION FLUIDS", "gear oil", False, [
  ("20842", "Top Tec MTF 5100 75W", "1 L"), ("20845", "Top Tec MTF 5200 75W-80", "1 L"),
  ("21791", "Top Tec MTF 5400 75W-90", "1 L"), ("1414", "Fully synthetic gear oil GL5 75W90", "1 L"),
  ("4434", "High Performance Gear Oil (GL4+) SAE 75W-90", "1 L"), ("1035", "Hypoid Gear Oil (GL5) SAE 85W 90", "1 L")]),
 (4, "HYDRAULIC OIL", "hydraulic oil", False, [
  ("1127", "Central Hydraulic System Oil", "1 L")]),
 (4, "OIL ADDITIVES", "oil additive", True, [
  ("2587", "Oil Treatment", "300 ml"), ("3721", "Cera Tec", "300 ml"), ("2591", "MOS2 Oil Additive", "300 ml"),
  ("8374", "Engine Flush Plus", "300 ml"), ("1802", "Motor Oil Saver", "300 ml"), ("8360", "Oil Smoke Stop", "300 ml"),
  ("1040", "Gear Oil Additive", "20 g"), ("5135", "ATF Additive", "250 ml"), ("3321", "Transmission Cleaner", "150 ml"),
  ("2512", "Automatic Transmission Cleaner", "300 ml"), ("1015", "Molygen Motor Protect", "500 ml"),
  ("1019", "Motor Clean", "500 ml"), ("1018", "Motor Protect", "500 ml")]),
 (4, "FUEL ADDITIVE FOR PETROL", "fuel additive", True, [
  ("7110", "Catalytic-System Clean", "300 ml"), ("3720", "Speed Tec Gasoline", "250 ml"),
  ("21492", "Gasoline Engine System Cleaner", "300 ml"), ("1014", "Valve Clean", "150 ml"),
  ("8351", "Octane Plus", "150 ml"), ("2817", "Petrol Stabiliser CNG/LPG", "250 ml"),
  ("2522", "Injection Cleaner", "300 ml"), ("23223", "E20 Additive", "150 ml")]),
 (4, "FUEL ADDITIVE FOR DIESEL", "fuel additive", True, [
  ("1808", "Diesel Smoke Stop", "150 ml"), ("2146", "Diesel Particulate Filter Protector", "250 ml"),
  ("3722", "Speed Tec Diesel", "250 ml"), ("1806", "Super Diesel Additive", "250 ml"),
  ("1811", "Diesel Purge", "500 ml"), ("21491", "Diesel Engine System Cleaner", "300 ml")]),
 (4, "RADIATOR ADDITIVES", "coolant additive", True, [
  ("1804", "Radiator Cleaner", "300 ml"), ("8956", "Radiator Stop Leak", "150 ml")]),
 (5, "PRO-LINE OIL ADDITIVE", "oil additive", True, [
  ("2427", "Pro-Line Engine Flush", "500 ml")]),
 (5, "PRO-LINE DIESEL FUEL ADDITIVE", "fuel additive", True, [
  ("5156", "Pro-Line Diesel System Cleaner", "500 ml")]),
 (5, "PRO-LINE SERVICE PRODUCT", "car care", True, [
  ("5111", "Pro-Line Throttle Valve Cleaner", "400 ml"), ("5168", "Pro-Line Intake System Cleaner Diesel", "400 ml"),
  ("5169", "Pro-Line Diesel Particulate Filter Cleaner", "1 L"), ("5171", "Pro-Line Diesel Particulate Filter Purge", "500 ml"),
  ("21799", "DEF Anti Crystal Additive Concentrate", "250 ml")]),
 (5, "BRAKE FLUID", "brake fluid", True, [
  ("3091", "Brake Fluid DOT 4", "250 ml"), ("3085", "Brake Fluid DOT 4", "500 ml"),
  ("3092", "Brake Fluid DOT 5.1", "250 ml")]),
 (5, "BRAKE PARTS SERVICE PRODUCTS", "car care", True, [
  ("3318", "Rapid Cleaner | Brake & Parts Cleaner (Spray)", "500 ml"), ("21121", "Brake Anti-Squeal", "10 g"),
  ("21119", "Brake Pin", "5 g")]),
 (5, "BRAKE PASTES", "car care", True, [
  ("3080", "Copper Paste", "100 g"), ("3418", "Ceramic Paste", "50 g")]),
 (5, "RADIATOR COOLANT", "coolant", False, [
  ("1380", "Radiator Antifreeze KFS 11", "1 L"), ("21740", "Radiator Antifreeze KFS 12 Evo", "1 L"),
  ("21145", "Radiator Antifreeze KFS 12+", "1 L"), ("6924", "Coolant Ready Mix RAF 12+", "1 L"),
  ("21139", "Radiator Antifreeze KFS 13", "1 L")]),
 (5, "BATTERY GREASE", "grease", True, [("3139", "Battery Clamp Grease", "10 g")]),
 (5, "SPECIAL GREASE", "grease", True, [("3510", "LM 47 Long-Life Grease + MoS2", "100 g")]),
 (6, "SERVICE PRODUCT", "car care", True, [
  ("4066", "Air Flow Sensor Cleaner", "200 ml"), ("3310", "Silicon Spray", "300 ml"),
  ("3110", "Electronic Spray", "200 ml"), ("3623", "Sealant Remover", "300 ml"),
  ("21640", "Rat-Ban The Spray to Keep Rats Away", "200 ml"), ("21345", "Tire Fitting Paste black", "5 kg"),
  ("6112", "Underseal Bitumen, black", "1 L")]),
 (6, "AUTOMOBILES PART CLEANER", "car care", True, [("21671", "Universal-Cleaner Extreme", "20 L")]),
 (6, "AIR CONDITIONING", "car care", True, [
  ("21465", "Klima Refresh", "75 ml"), ("4083", "PAG Air Conditioning Oil 46", "250 ml")]),
 (6, "HAND CARE", "car care", True, [("2394", "Hand Cleaning Paste", "500 ml")]),
 (6, "VEHICLE CARE", "car care", True, [
  ("23005", "Rubber Care", "500 ml"), ("23003", "Plastic Deep Treatment", "500 ml"),
  ("23012", "Leather Care", "250 ml"), ("21634", "Screen Cleaner", "100 ml")]),
 (6, "TOOLS", "tool", True, [
  ("7946", "DPF Pressurized Tank Spray Gun", "1 pc"), ("7945", "DPF-Probe with 5 interchangeable tips", "1 pc"),
  ("20630", "DPF Spray Probe, long (30 cm)", "1 pc")]),
]

VISC = re.compile(r"\b(\d{1,2}W ?-? ?\d{2,3})\b")


def record(page, section, ptype, fits_all, code, name, pack, pdf=PDF, source=SOURCE, segment="car"):
    specs = {"pack_size": pack}
    m = VISC.search(name)
    if m:
        specs["viscosity"] = re.sub(r"\s", "", m.group(1)).replace("W", "W-") if "-" not in m.group(1) else m.group(1).replace(" ", "")
    g = re.search(r"\b(GL ?[45]\+?|DOT ?[45](?:\.1)?)\b", name)
    if g:
        specs["api" if g.group(1).startswith("GL") else "spec"] = g.group(1).replace(" ", "")
    specs["liqui_moly_section"] = section.title()
    return dict(
        source=source, source_ref=f"{pdf}#p{page}", source_type="pdf",
        brand="Liqui Moly", product_type=ptype,
        name_raw=f"{name} {pack}", part_number=code, alt_part_numbers=[],
        specs=specs, fitment=[], fitment_raw=[], fits_all_cars=fits_all,
        vehicle_segment=segment, description_raw=None,
        image_urls=[], image_files=[], confidence="high", notes="Transcribed from image-only PDF.")


def main():
    recs = [record(p, sec, pt, fa, c, n, pk) for p, sec, pt, fa, rows in DATA for c, n, pk in rows]
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(recs)} records to {OUT}")


if __name__ == "__main__":
    sys.exit(main())
