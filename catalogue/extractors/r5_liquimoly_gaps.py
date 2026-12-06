"""Liqui Moly: articles in 'Additives Brochure_250415_112506.pdf' (printed 'Art.-Nr.') that raw/liquimoly-additives-brochure.jsonl
does not hold: 1542, 1545, 1555, 1600 (car-care products on brochure pages 2-5, German product names only; the brochure prints no English
name or text for them, so no description is written). Checked all other LM / Motul / Amaron files against their PDFs: complete.
Writes research/r5-liquimoly-gaps.jsonl."""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
PDF = "Additives Brochure_250415_112506.pdf"
# (article, pack, English name, German name as printed, page, product_type)
ROWS = [
 ("1600", "400 ml", "Tar Remover", "Teerentferner", 2, "car care"),
 ("1542", "1 L", "Car Wash & Wax", "Auto-Wasch & Wachs", 2, "car care"),
 ("1545", "1 L", "Car Wash Shampoo", "Auto-Wasch-Shampoo", 3, "car care"),
 ("1555", "500 ml", "Silicone and Wax Remover", "Silikon- und Wachsentferner", 3, "car care"),
]
recs = []
for art, pack, en, de, pg, pt in ROWS:
    recs.append({"source": "liquimoly-additives-brochure-2025-04", "source_ref": f"{PDF}#p{pg}", "source_type": "pdf", "brand": "Liqui Moly",
        "product_type": pt, "name_raw": f"{en} {pack}", "part_number": art, "alt_part_numbers": [], "specs": {"pack_size": pack},
        "fitment": [], "fitment_raw": [], "fits_all_cars": True, "vehicle_segment": "car", "description_raw": None,
        "image_urls": [], "image_files": [], "confidence": "medium",
        "notes": f"Brochure prints '{de}' (German) and the article/pack line; the English name is a plain translation. Name-to-article pairing follows the order of the pack lines and product names on the page: check against a pack photo."})
with (ROOT / "research" / "r5-liquimoly-gaps.jsonl").open("w") as f:
    for r in recs: f.write(json.dumps(r, ensure_ascii=False) + "\n")
print(len(recs), "records")
