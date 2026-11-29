"""Lumax 4W bulb catalogue (4WBulbCataloge.pdf, 24 pp, text layer unreliable) -> cache/groupa/lumax_bulbs.jsonl, merged with the lamp records into research/lumax.jsonl.
Method: render each page at 200 dpi, OCR with tesseract (sparse mode), anchor on every 'PART NO. : <code>' banner; the description line
('HLB 12V 60/55W H4 (P43T) CLEAR') is the nearest text line below the banner in the same grid cell; the product photo is cropped from the render
between banner and description (cache/groupa/lumax/bulb_<part>.png). SAP code / SPKG / MOQ printed in the cells are ignored. No prices in this PDF.
Run after web_groupa_lumax.py. Requires tesseract."""
import json, os, re, subprocess, tempfile, warnings
from pathlib import Path
warnings.filterwarnings("ignore")
import pymupdf
ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "inputs/web/groupa/lumax/4WBulbCataloge.pdf"
URL = "https://www.lumaxworld.in/aftermarket/downloads/4WBulbCataloge.pdf"
OUT = ROOT / "cache/groupa/lumax_bulbs.jsonl"
IMGDIR = ROOT / "cache/groupa/lumax"; IMGDIR.mkdir(parents=True, exist_ok=True)
DPI = 200; K = 72 / DPI
env = dict(os.environ, OMP_THREAD_LIMIT="1")

import numpy as np
from scipy import ndimage
from PIL import Image

DESC_RE = re.compile(r"\b(HLB|FLB|LED|HID|BLB|BULB|LGHT|INDICT|TAIL|WEDGE|CANBUS)\b|\d+V\b", re.I)

def banners(page):
    """Red 'PART NO. : xxx' banners: find by colour, read the white text inside by OCR (inverted, upscaled)."""
    pix = page.get_pixmap(dpi=150); im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    a = np.asarray(im).astype(int)
    red = (a[:, :, 0] > 180) & (a[:, :, 1] < 90) & (a[:, :, 2] < 90)
    red = ndimage.binary_closing(red, structure=np.ones((5, 9)))
    red = ndimage.binary_opening(red, structure=np.ones((9, 25)))
    lab, n = ndimage.label(red)
    out = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        h = sl[0].stop - sl[0].start; w = sl[1].stop - sl[1].start
        if 150 < w < 600 and 25 < h < 80:
            crop = im.crop((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop))
            c = np.asarray(crop).astype(int)
            white = (c[:, :, 0] > 190) & (c[:, :, 1] > 190) & (c[:, :, 2] > 190)
            bw = Image.fromarray(np.where(white, 0, 255).astype("uint8")).resize((crop.width * 3, crop.height * 3))
            with tempfile.TemporaryDirectory() as td:
                png = os.path.join(td, "b.png"); bw.save(png)
                r = subprocess.run(["tesseract", png, "stdout", "--psm", "7", "-c", "tessedit_char_whitelist=0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-/.:"],
                                   capture_output=True, text=True, env=env)
            txt = r.stdout.strip().replace(" ", "")
            m = re.search(r"NO\.?:?(.*)$", txt)
            code = (m.group(1) if m else txt).strip(":. ")
            k = 72 / 150
            out.append((code, (sl[1].start * k, sl[0].start * k, sl[1].stop * k, sl[0].stop * k)))
    return out

def main():
    d = pymupdf.open(PDF); out = []; seen = set()
    for pno in range(2, 24):
        page = d[pno]
        tl = [(t, bb) for t, bb in ((("".join(sp["text"] for sp in l["spans"]).strip()), l["bbox"]) for b in page.get_text("dict")["blocks"] for l in b.get("lines", [])) if t]
        bl = banners(page)
        if not bl:  # pages without red banners (wedge/LED/HID layouts): PART NO. text anchors from the text layer
            wd = page.get_text("words")
            for w in wd:
                if w[4].upper() == "PART":
                    same = sorted([x for x in wd if abs(x[1] - w[1]) < 4 and x[0] > w[2] and x[0] < w[2] + 220], key=lambda x: x[0])
                    toks = [x for x in same if x[4].strip(": ") and x[4].upper().strip(".") != "NO"]
                    if toks:
                        bl.append(("".join(x[4].strip(":") for x in toks[:2]).strip(":. "), (w[0], w[1], max(x[2] for x in toks[:2]), w[3])))
        for code, bb in bl:
            code = re.sub(r"^PART", "", code); code = re.sub(r"PART$", "", code)
            code = re.sub(r"(RL)[A-Z0-9]$", r"\1", code).replace("/SO", "/90").strip("-")
            if not re.match(r"^(12|24)V?-", code): continue
            if len(code) < 6 or code in seen or not re.search(r"\d", code): continue
            seen.add(code)
            cx0, cx1 = bb[0] - 10, bb[2] + 10
            cands = [(t, b) for t, b in tl if DESC_RE.search(t) and "SAP" not in t.upper() and b[1] > bb[3] + 40 and b[1] < bb[3] + 230 and (b[0] + b[2]) / 2 > cx0 and (b[0] + b[2]) / 2 < cx1 and not t.upper().startswith("PART")]
            cands.sort(key=lambda x: x[1][1])
            desc = None; dy = None
            if cands:
                desc = " ".join(t for t, b in cands if abs(b[1] - cands[0][1][1]) < 4); dy = cands[0][1][1]
                # second wrapped line (e.g. PREMIUM) is not part of the name
            img = []
            if dy:
                clip = pymupdf.Rect(max(0, bb[0] - 5), bb[3] + 3, min(page.rect.width, bb[2] + 5), dy - 3)
                if clip.height > 40:
                    fp = IMGDIR / ("bulb_" + re.sub(r"[^A-Za-z0-9._-]+", "_", code) + ".png")
                    if not fp.exists(): page.get_pixmap(dpi=110, clip=clip).save(fp)
                    img = [str(fp.relative_to(ROOT))]
            m = re.search(r"(\d+)\s?V\s+(\d+(?:/\d+)?)\s?W\s+(H\d+\w*|HB\d|[A-Z]\d+W?)?\s*(\([^)]*\))?\s*(CLEAR|YELLOW|BLUE|WHITE|AMBER)?", desc or "", re.I)
            volt = m.group(1) if m else None
            blob = (desc or "") + code
            kind = "LED bulb" if "LED" in blob.upper() else "HID bulb kit" if "HID" in blob.upper() else "halogen bulb" if re.search(r"HLB|FLB|RL$", blob) else "bulb"
            out.append({"source": "web-lumax-4w-bulb-catalogue", "source_ref": f"{URL}#p{pno+1}", "source_type": "web", "brand": "Lumax", "product_type": kind,
                "name_raw": desc or code, "part_number": code, "alt_part_numbers": [],
                "specs": {k: v for k, v in {"voltage": f"{volt}V" if volt else None, "wattage": (m.group(2) + "W") if m else None, "bulb_type": m.group(3) if m else None,
                          "cap": m.group(4).strip("()") if m and m.group(4) else None, "colour": m.group(5) if m else None}.items() if v},
                "fitment": [], "fitment_raw": [], "fits_all_cars": False, "vehicle_segment": "car" if volt in (None, "12") else "cv", "description_raw": None,
                "image_urls": [], "image_files": img, "confidence": "medium" if desc and m else "low",
                "notes": "Part number read by OCR from the red banner (check characters), description from the PDF text layer by position, photo cropped from the page render."})
    with open(OUT, "w") as f:
        for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(out), "->", OUT)
    pv = ROOT / "cache/groupa/lumax_pvlighting.jsonl"
    with open(ROOT / "research/lumax.jsonl", "w") as f:
        for src in (pv, OUT):
            if src.exists(): f.write(src.read_text())
    print("merged -> research/lumax.jsonl")
main()
