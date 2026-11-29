"""Extractor: Liqui Moly Special Tec T car engine oils, price list October 2026.

Source: inputs/pdf/Special Tec T Price List_October 26.pdf (2 pages, image only).
Transcribed from the rendered page 2 (item ID, name, specification, pack size).
Price columns (STD PACK, RRP, MRP) are not transcribed. The brand's own bullet
points on page 1 are used as description_raw. Writes raw/liquimoly-special-tec.jsonl.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw" / "liquimoly-special-tec.jsonl"
PDF = "Special Tec T Price List_October 26.pdf"
SOURCE = "liquimoly-special-tec-2026-10"

DESC = ("High-performance synthetic oils, ensuring consistent lubrication under all driving conditions. "
        "German technology for modern BS6 car engines. Strong protection in high heat and traffic conditions. "
        "Prevents sludge and deposits, ensuring smooth engine performance over time. "
        "Low-friction formula improves fuel efficiency and reduces pollutant emissions. "
        "Long-lasting performance throughout drain intervals.")

# item id, name, specification as printed, pack
ROWS = [
    ("48339", "Special Tec T3200 5W-30", "API SP, ILSAC GF-6A", "1 L"),
    ("48387", "Special Tec T3200 5W-30", "API SP, ILSAC GF-6A", "3.5 L"),
    ("48340", "Special Tec T3200 5W-30", "API SP, ILSAC GF-6A", "4 L"),
    ("48351", "Special Tec T3600 5W-30", "API SP, ACEA C2/C3", "1 L"),
    ("48355", "Special Tec T3600 5W-30", "API SP, ACEA C2/C3", "3.5 L"),
    ("48352", "Special Tec T3600 5W-30", "API SP, ACEA C2/C3", "4 L"),
    ("48341", "Special Tec T3210 0W-20", "API SP, ILSAC GF-6A", "1 L"),
    ("48356", "Special Tec T3210 0W-20", "API SP, ILSAC GF-6A", "3.5 L"),
    ("48345", "Special Tec T3410 5W-40", "API SP, ACEA A3/B4", "1 L"),
    ("48354", "Special Tec T3410 5W-40", "API SP, ACEA A3/B4", "3.5 L"),
    ("48346", "Special Tec T3410 5W-40", "API SP, ACEA A3/B4", "4 L"),
]


def main():
    recs = []
    for code, name, spec, pack in ROWS:
        specs = {"pack_size": pack, "viscosity": re.search(r"\d+W-\d+", name).group()}
        specs["api"] = "SP"
        m = re.search(r"ILSAC (\S+)", spec)
        if m:
            specs["ilsac"] = m.group(1)
        m = re.search(r"ACEA (\S+)", spec)
        if m:
            specs["acea"] = m.group(1)
        recs.append(dict(
            source=SOURCE, source_ref=f"{PDF}#p2", source_type="pdf", brand="Liqui Moly",
            product_type="engine oil", name_raw=f"{name} {pack}", part_number=code,
            alt_part_numbers=[], specs=specs, fitment=[], fitment_raw=[], fits_all_cars=False,
            vehicle_segment="car", description_raw=DESC, image_urls=[], image_files=[],
            confidence="high", notes="Transcribed from image-only PDF. Description is the series text from page 1 of the list."))
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(recs)} records to {OUT}")


if __name__ == "__main__":
    sys.exit(main())
