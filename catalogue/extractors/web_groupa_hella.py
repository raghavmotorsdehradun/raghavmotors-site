"""HELLA disc horns product sheet (official PDF 'BI_Disc_Horns_2026.pdf', FORVIA HELLA, Jan 2026) -> research/hella.jsonl.
Per page: 'Part Number' lists then 'Description' lines 'Horn(s) 12 V, 2 x 60 W, 335/435 Hz - Universal' are paired by order;
pages are only emitted when counts match. Series name is taken from 'Sxx SERIES' headings (page may hold several: kept in specs.series_on_page).
Sheet is not India-specific (check India range with distributor). Price note in footer ignored. Motorcycle (S70M) skipped."""
import json, re, warnings
from pathlib import Path
warnings.filterwarnings("ignore")
import pymupdf
ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "inputs/web/groupa/hella/BI_Disc_Horns_2026.pdf"
URL = "https://www.hella.com/forvia-us/assets/documents/BI_Disc_Horns_2026.pdf"
OUT = ROOT / "research/hella.jsonl"
D = re.compile(r"(Horns?(?: Set)?)\s*(\d+) ?V, (?:(\d) x )?(\d+) ?W, ([\d ]+(?:/ ?[\d ]+)?) ?Hz - (\w+)")
d = pymupdf.open(PDF); out = []
for pno in range(1, len(d)):
    t = d[pno].get_text()
    heads = re.findall(r"([A-Z]\d+M? SERIES)\s*\n([^\n]*)", t)
    if "MOTORCYCLE" in t: continue
    pns = re.findall(r"^(\d{9})\s*$", t, flags=re.M)
    desc = list(D.finditer(t))
    if not pns or len(pns) != len(desc):
        print("page", pno + 1, "mismatch", len(pns), len(desc)); continue
    tones = re.findall(r"^(Low Tone[^\n]*|High Tone[^\n]*|Box[^\n]*)$", t, flags=re.M)
    for pn, m in zip(pns, desc):
        kind, v, n, w, hz, fit = m.groups()
        out.append({"source": "web-hella-disc-horns-2026", "source_ref": f"{URL}#p{pno+1}", "source_type": "web", "brand": "Hella",
            "product_type": "horn", "name_raw": " ".join(m.group(0).split()), "part_number": pn, "alt_part_numbers": [],
            "specs": {"voltage": f"{v} V", "power": (f"{n} x " if n else "") + f"{w} W", "frequency_hz": hz.replace(" ", ""),
                      "horn_type": "disc horn", "pieces": "set of 2" if kind.endswith("Set") or n == "2" else "single",
                      "series_on_page": "; ".join(f"{a} ({b.strip()})" for a, b in heads)},
            "fitment": [], "fitment_raw": [f"{fit} fit"] if fit else [], "fits_all_cars": fit == "Universal",
            "vehicle_segment": "car" if v == "12" else "cv", "description_raw": None, "image_urls": [], "image_files": [],
            "confidence": "medium", "notes": "Pairing by order on page; series assignment ambiguous when page holds several series. Brochure is not India-specific."})
with open(OUT, "w") as f:
    for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
print(len(out))
