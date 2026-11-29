"""Lumax 4W bulb catalogue (PDF text layer, partly OCR-noisy) -> research/lumax_bulbs.jsonl.
Description lines like 'HLB 12V 55W H1 (P14.5S) CLEAR' give bulb type / voltage / wattage / cap.
Part numbers (e.g. 12V-H1-55W-RL) are paired to descriptions only when the page has equal counts of both;
otherwise part_number is null and confidence low. SAP codes, MOQ and pack sizes ignored. No prices in this PDF."""
import json, re, warnings
from pathlib import Path
warnings.filterwarnings("ignore")
import pymupdf
ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "inputs/web/groupa/lumax/4WBulbCataloge.pdf"
URL = "https://www.lumaxworld.in/aftermarket/downloads/4WBulbCataloge.pdf"
OUT = ROOT / "cache/groupa/lumax_bulbs.jsonl"
DESC = re.compile(r"\b([HF]LB)\s+(?:(\d+)V\s+)?(?:(H\d+)\s+)?(?:(\d+)V\s+)?(\d+(?:/\d+)?)W\s*(H\d+|HB\d|P\d+\w*)?\s*(\([^)]*\))?\s*([A-Z, ]*)")
d = pymupdf.open(PDF)
out = []
for i in range(2, 12):
    t = d[i].get_text().replace("\n", " ")
    descs = [m for m in re.finditer(r"([HF]LB)\s+(\d+)V\s+(\d+(?:/\d+)?)W\s+(H\d+|HB\d)\s*(\([^)]*\))?\s*(CLEAR|YELLOW|BLUE|WHITE)?", t)]
    pns = re.findall(r"PART NO\.?\s*:\s*(\d+V?-[A-Z0-9/\-]+-RL|\d+-[A-Z0-9/\-]+RL)", t)
    paired = False  # order pairing proved unreliable (p6), so part numbers stay null
    for k, m in enumerate(descs):
        kind, v, w, typ, cap, col = m.groups()
        out.append({"source": "web-lumax-4w-bulb-catalogue", "source_ref": f"{URL}#p{i+1}", "source_type": "web",
            "brand": "Lumax", "product_type": "halogen bulb" if kind == "HLB" else "halogen bulb (fog/single filament)",
            "name_raw": m.group(0).strip(), "part_number": pns[k] if paired else None, "alt_part_numbers": [],
            "specs": {"bulb_type": typ, "voltage": f"{v}V", "wattage": f"{w}W", "cap": cap.strip("()") if cap else None, "colour": col, "range": "Rally Plus Premium"},
            "fitment": [], "fitment_raw": [], "fits_all_cars": False, "vehicle_segment": "car" if v == "12" else "cv", "description_raw": None,
            "image_urls": [], "image_files": [], "confidence": "medium" if paired else "low",
            "notes": "Part number paired by order on page." if paired else "Part number not paired (OCR noise); name/specs from description line."})
seen = set(); res = []
for r in out:
    key = (r["name_raw"], r["source_ref"])
    if key in seen: continue
    seen.add(key); res.append(r)
with open(OUT, "w") as f:
    for r in res: f.write(json.dumps(r) + "\n")
print(len(res), "->", OUT)
# merge both Lumax outputs into research/lumax.jsonl (run web_groupa_lumax.py first)
pv = ROOT / "cache/groupa/lumax_pvlighting.jsonl"
with open(ROOT / "research/lumax.jsonl", "w") as f:
    for src in (pv, OUT):
        if src.exists():
            f.write(src.read_text())
print("merged -> research/lumax.jsonl")
