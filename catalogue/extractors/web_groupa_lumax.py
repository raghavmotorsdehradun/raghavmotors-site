"""Lumax aftermarket PV lighting catalogue (PDF) -> research/lumax.jsonl (appended with web-page records by hand-built script).

Source: https://www.lumaxworld.in/aftermarket/downloads/LumaxPVLightingCatalog.pdf (saved in inputs/web/groupa/lumax/).
Layout: per page a category header (HEADLAMPS / TAIL LAMP / ...), an OEM-group token (MSIL, TATA ...),
rows of "MODEL - x" lines with "PART No - y / DESCRIPTION - z" blocks beneath. We pair each PART block with the nearest
MODEL line above it (by x centre then y). Mirrored/rotated pages (text unreadable) are skipped.
No prices exist in this PDF; none captured.
"""
import json, re, sys, warnings
from pathlib import Path
warnings.filterwarnings("ignore")
import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "inputs/web/groupa/lumax/LumaxPVLightingCatalog.pdf"
OUT = ROOT / "cache/groupa/lumax_pvlighting.jsonl"  # merged into research/lumax.jsonl by web_groupa_lumax_bulbs.py
URL = "https://www.lumaxworld.in/aftermarket/downloads/LumaxPVLightingCatalog.pdf"
MAKE = {"MSIL": "Maruti", "MHND": "Mahindra", "TYTA": "Toyota", "TATA": "Tata", "HYND": "Hyundai",
        "HNDA": "Honda", "GM": "Chevrolet", "MTSBI": "Mitsubishi", "NISN": "Nissan"}
CATS = {"HEADLAMPS": "headlamp assembly", "TAIL LAMP": "tail lamp", "FOG LAMP": "fog lamp", "INDICATOR": "indicator lamp",
        "LENS": "lamp lens", "AUXILLARY LAMP": "auxiliary lamp", "WARNING LIGHT": "warning light"}

def lines(page):
    out = []
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            t = "".join(s["text"] for s in l["spans"]).strip()
            if t:
                out.append((t, l["bbox"]))
    return out

def main():
    d = pymupdf.open(PDF)
    recs = []
    carry = None
    for pno in range(len(d)):
        ls = lines(d[pno])
        text = " ".join(t for t, _ in ls)
        if "MODEL" not in text or "PART No" not in text.replace("PART NO", "PART No"):
            continue
        cat = next((v for k, v in CATS.items() if any(t == k for t, _ in ls)), None)
        makes = [(bb[1], MAKE[t]) for t, bb in ls if t in MAKE]
        models = [(t, bb) for t, bb in ls if t.startswith("MODEL")]
        notes = [(t, bb) for t, bb in ls if re.fullmatch(r"(WITH|W/O|WITH ?OUT)[ A-Z/.]*", t)]
        # PART lines then DESCRIPTION line right after (same x, below)
        if makes:
            carry = makes[-1][1]
        parts = [(t, bb) for t, bb in ls if re.match(r"PART No", t, re.I)]
        descs = [(t, bb) for t, bb in ls if t.upper().startswith("DESCRIPTION")]
        for t, bb in parts:
            pn = re.sub(r"^PART No\.?\s*[-:]*\s*", "", t, flags=re.I).strip()
            pn = re.sub(r"[\s\-]+$", "", pn)
            if not pn:
                continue
            xc = (bb[0] + bb[2]) / 2
            # description: nearest below within 15pt
            ds = [x for x in descs if 0 <= x[1][1] - bb[1] < 20 and abs(((x[1][0] + x[1][2]) / 2) - xc) < 80]
            desc = re.sub(r"^DESCRIPTION\s*[-:]*\s*", "", ds[0][0], flags=re.I).strip() if ds else None
            best = None
            for mt, mb in models:
                if mb[3] <= bb[1] + 2:
                    mx = (mb[0] + mb[2]) / 2
                    score = abs(mx - xc) + (bb[1] - mb[3]) * 0.6
                    if best is None or score < best[0]:
                        best = (score, mt, mb)
            model = re.sub(r"^MODEL\s*[-:]*\s*", "", best[1]).strip() if best else None
            model = model.split(" | ")[0] if model else model
            mk = None
            ys = [m for y, m in makes if y <= bb[1]]
            mk = ys[-1] if ys else carry
            motor = next((nt for nt, nb in notes if abs(((nb[0] + nb[2]) / 2) - xc) < 60 and 0 < bb[1] - nb[1] < 200), None)
            side = "left" if pn.upper().endswith(("-L", "ML", "WML", "LH")) else ("right" if pn.upper().endswith(("-R", "MR", "WMR", "RH")) else None)
            rec = {
                "source": "web-lumax-pv-lighting-catalogue", "source_ref": f"{URL}#p{pno+1}", "source_type": "web",
                "brand": "Lumax", "product_type": cat or "lighting", "name_raw": desc or pn, "part_number": pn,
                "alt_part_numbers": [], "specs": {k: v for k, v in {"side": side, "motor": motor, "catalogue_group": cat}.items() if v},
                "fitment": [], "fitment_raw": [f"{mk or ''} {model or ''}".strip()] if model else [],
                "fits_all_cars": False, "vehicle_segment": "car", "description_raw": None,
                "image_urls": [], "image_files": [], "confidence": "medium" if model and desc else "low",
                "notes": "Pairing of part to model is by page layout (nearest MODEL line above); verify visually. Photo is embedded in PDF only."}
            recs.append(rec)
    # dedupe by part number
    seen, out = set(), []
    for r in recs:
        if r["part_number"] in seen:
            continue
        seen.add(r["part_number"]); out.append(r)
    OUT.parent.mkdir(exist_ok=True)
    with open(OUT, "w") as f:
        for r in out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(out), "records ->", OUT)

if __name__ == "__main__":
    main()
