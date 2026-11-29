"""Delphi (DRiV/Delphi Technologies aftermarket) APAC engine-oil range page -> research/delphi.jsonl.
Only range-level data is published on the page (no SKUs, no viscosity table), so records are range stubs with part_number null, confidence low.
Source page: https://www.delphiautoparts.com/apac/products-and-technologies/engine-oils (robots.txt allows all)."""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
U = "https://www.delphiautoparts.com/apac/products-and-technologies/engine-oils"
R = [("Delphi Prestige Semi Synthetic Engine Oil", "semi synthetic", "Superior quality semi synthetic engine oil; blend of synthetic and high viscosity oil with additive package against wear, rust, corrosion, sludge and varnish deposits."),
     ("Delphi fully synthetic engine oil (range name not printed in page text)", "fully synthetic", "Advanced technology fully synthetic engine oil for engine protection under demanding conditions and cold starts / short trips.")]
with open(ROOT / "research/delphi.jsonl", "w") as f:
    for n, t, d in R:
        f.write(json.dumps({"source": "web-delphi-apac", "source_ref": U, "source_type": "web", "brand": "Delphi", "product_type": "engine oil", "name_raw": n,
            "part_number": None, "alt_part_numbers": [], "specs": {"oil_type": t}, "fitment": [], "fitment_raw": [], "fits_all_cars": False, "vehicle_segment": "car",
            "description_raw": d, "image_urls": [], "image_files": [], "confidence": "low",
            "notes": "Range stub only; SKUs/viscosity/pack sizes not published on this page. Ask the shop for the actual cans it stocks."}) + "\n")
