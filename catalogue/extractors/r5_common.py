"""Shared helpers for the r5 brakes/plugs extractors (RawRecord writer + validation). No prices are ever read."""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from harness.models import RawRecord  # noqa: E402

def base(source, ref, stype, brand, ptype, name, pn, **kw):
    r = {"source": source, "source_ref": ref, "source_type": stype, "brand": brand, "product_type": ptype, "name_raw": name,
         "part_number": pn, "alt_part_numbers": [], "specs": {}, "fitment": [], "fitment_raw": [], "fits_all_cars": False,
         "vehicle_segment": "car", "description_raw": None, "image_urls": [], "image_files": [], "confidence": "medium", "notes": None}
    r.update(kw)
    r["specs"] = {k: str(v) for k, v in r["specs"].items() if v not in (None, "")}
    return r

def write(path, recs):
    path = Path(path)
    seen = 0
    with open(path, "w") as f:
        for r in recs:
            RawRecord.model_validate(r)  # raises if invalid
            f.write(json.dumps(r, ensure_ascii=False) + "\n"); seen += 1
    print(f"{path.name}: {seen} records")
    return seen
