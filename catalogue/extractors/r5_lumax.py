"""Lumax Passenger Vehicle Lighting Catalogue 2025 (downloaded from lumaxworld.in/aftermarket) -> research/r5-lumax.jsonl.

Image-only PDF, 4-column grid of cells (model, variant, photo, part code, description, MRP).
Each page is rendered at 200 dpi and OCR'd per column strip (tesseract psm 6); the MRP lines are
dropped before anything is stored. Only part codes not already present in research/lumax.jsonl are written.
Usage: python extractors/r5_lumax.py [pdf]   (pdf default: cache/r5lb/web/passenger-vehicle-lighting-catlouge-2025.pdf)
"""
import json, re, subprocess, sys
from pathlib import Path
import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PDF = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "cache/r5lb/web/passenger-vehicle-lighting-catlouge-2025.pdf"
CACHE = ROOT / "cache/r5lb/lumax"
OUT = ROOT / "research/r5-lumax.jsonl"
CACHE.mkdir(parents=True, exist_ok=True)
MAKES = {"MSIL": "Maruti Suzuki", "MARUTI": "Maruti Suzuki", "MHND": "Mahindra", "MAHINDRA": "Mahindra", "TATA": "Tata",
         "TOYOTA": "Toyota", "HYUNDAI": "Hyundai", "HONDA": "Honda", "NISSAN": "Nissan", "GM": "Chevrolet",
         "MITSUBISHI": "Mitsubishi", "KIA": "Kia", "FORD": "Ford", "RENAULT": "Renault", "SKODA": "Skoda", "VW": "Volkswagen"}


def ocr(img, name, psm="6"):
    f = CACHE / name
    subprocess.run(["tesseract", str(img), str(f), "--psm", psm], capture_output=True,
                   env={"OMP_THREAD_LIMIT": "1", "PATH": "/usr/bin:/bin"})
    return Path(str(f) + ".txt").read_text()


def page_texts(doc):
    for i, p in enumerate(doc, 1):
        png = CACHE / f"p{i:02d}.png"
        if not png.exists():
            p.get_pixmap(dpi=200).save(png)
        im = Image.open(png)
        w, h = im.size
        head = CACHE / f"h{i:02d}.png"
        im.crop((0, int(h * .04), int(w * .5), int(h * .17))).save(head)
        header = ocr(head, f"h{i:02d}", "7").strip()
        cols = []
        for c in range(4):
            x0 = int(w * (.07 + c * .222)); x1 = int(w * (.07 + (c + 1) * .222))
            cp = CACHE / f"p{i:02d}c{c}.png"
            im.crop((x0, int(h * .17), x1, int(h * .93))).save(cp)
            cols.append(ocr(cp, f"p{i:02d}c{c}"))
        yield i, header, cols


PN = re.compile(r"^\s*(\d{3}-[A-Z0-9][A-Z0-9\-]*[A-Z0-9])\b")


def main():
    existing = set()
    for l in open(ROOT / "research/lumax.jsonl"):
        r = json.loads(l)
        if r.get("part_number"):
            existing.add(re.sub(r"[^A-Z0-9]", "", r["part_number"].upper()))
    doc = pymupdf.open(PDF)
    out, seen = [], set()
    for i, header, cols in page_texts(doc):
        hw = header.upper()
        make = next((v for k, v in MAKES.items() if k in hw), None)
        kind = "headlamp" if "HEAD" in hw else None
        for col in cols:
            lines = [l.strip() for l in col.splitlines() if l.strip()]
            for k, l in enumerate(lines):
                m = PN.match(l)
                if not m:
                    continue
                pn = m.group(1)
                desc = []
                for l2 in lines[k + 1:k + 4]:
                    if re.search(r"MRP|\d,\d{3}|/-", l2):
                        break
                    if PN.match(l2):
                        break
                    desc.append(l2)
                if not desc:
                    continue
                model = ""
                for l0 in reversed(lines[max(0, k - 6):k]):
                    if re.search(r"MRP|\d,\d{3}", l0):
                        break
                    if re.search(r"[A-Za-z]{3}", l0) and not re.search(r"W/O|WITH|MFR|MOTOR", l0, re.I):
                        model = l0
                        break
                key = re.sub(r"[^A-Z0-9]", "", pn.upper())
                if key in existing or key in seen:
                    continue
                seen.add(key)
                d = " ".join(desc)
                d = re.sub(r"^(HIL|H1L|HL|H/1)\b", "H/L", d)
                d = re.sub(r"\bTIL\b", "T/L", d)
                ptype = ("headlamp" if re.match(r"H/L|HEAD", d) else "tail lamp" if re.match(r"T/L|TAIL|TL\b", d)
                         else "fog lamp" if re.search(r"FOG|F/L", d) else "lamp")
                model = model.strip(" _-—~|[]'\"")
                if not re.search(r"[A-Za-z]{3}", model) or len(model) < 4 or re.search(r"WIRE|WIO|BULB|MRP|\d,\d{3}|/-|^[a-z]", model):
                    model = ""
                out.append({"source": "lumax-pv-lighting-2025", "source_ref": f"passenger-vehicle-lighting-catlouge-2025.pdf#p{i}",
                            "source_type": "pdf", "brand": "Lumax", "product_type": ptype, "name_raw": d, "part_number": pn,
                            "specs": {}, "fitment": [],
                            "fitment_raw": [model] if model else [], "vehicle_segment": "3w" if re.search(r"RICKSHAW", d) else "car", "confidence": "low",
                            "notes": "OCR of image-only 2025 catalogue (prices never stored); check part code and model against page"})
    with OUT.open("w") as f:
        for r in out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(out), "new records;", len(existing), "existing part codes")


if __name__ == "__main__":
    main()
