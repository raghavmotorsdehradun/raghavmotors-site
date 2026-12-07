"""r8: Sofima filters (UFI Filters India) from the shop folder:
  - inputs/r8/Lv-Catalogue-Sofima-Filters-2024-2.pdf  "Product Range LV 2024-2025": one cell per part with
    part number, filter type, OE ref, applications and a product photo (side label = car maker);
  - inputs/r8/sofima-filters-price-list-29-08-2025-pdf.pdf  India price list: part no., description, suitability.
    LP and MRP columns are NEVER read here (prices go only to the private admin price file, see prices/).
The two European leaflets/booklet in the folder (2017/2018) list European part numbers only: not used for products.

Writes research/r8-sofima.jsonl and the catalogue photos (embedded image + its transparency mask, upscaled 3x
with Lanczos because the PDF photos are only ~150 px wide) to imagepipe/raw/sofima/r8_<pn>.png, listed in
imagepipe/sources-r8-sofima.jsonl for the image pipeline and its independent review.
"""
import json
import re
import sys
from collections import OrderedDict, defaultdict
from pathlib import Path

import pdfplumber
import pymupdf
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from r5_common import ROOT, base, write  # noqa: E402

IN = ROOT / "inputs" / "r8"
CAT = IN / "Lv-Catalogue-Sofima-Filters-2024-2.pdf"
PL = IN / "sofima-filters-price-list-29-08-2025-pdf.pdf"
OUT = ROOT / "research" / "r8-sofima.jsonl"
IMGDIR = ROOT / "imagepipe" / "raw" / "sofima"
SOURCES = ROOT / "imagepipe" / "sources-r8-sofima.jsonl"

PN = re.compile(r"^S\s?[0-9A-Z]{4}\s?[A-Z]{1,3}\d?$")
PN_LOOSE = re.compile(r"S\s?[0-9A-Z]{4}\s?[A-Z]{1,3}\d?")
SIDE_MAKES = {"MARUTI SUZUKI": "Maruti Suzuki", "HYUNDAI": "Hyundai", "TATA": "Tata", "MAHINDRA": "Mahindra",
              "TOYOTA": "Toyota", "CHEVROLET": "Chevrolet", "FORD": "Ford", "HONDA": "Honda", "RENAULT": "Renault",
              "SKODA": "Skoda", "VOLKSWAGEN": "Volkswagen", "FIAT": "Fiat", "NISSAN": "Nissan", "KIA": "Kia",
              "JEEP": "Jeep", "MG": "MG"}


# spelling fixes for the printed fitment text (so the car decoder recognises the model)
TYPO = [(r"\bTUV3OO\b", "TUV300"), (r"\bROXX\b", "THAR ROXX"), (r"\bCRUZ\b", "CRUZE"), (r"\bETOIS\b", "ETIOS"),
        (r"\bOCTIVA\b", "OCTAVIA"), (r"\bSANTA ?FEE\b", "SANTA FE"), (r"\bSANTAFEE\b", "SANTA FE"), (r"\bHYUANDAI\b", "HYUNDAI"),
        (r"\bJEETA\b", "JETTA"), (r"\bFLUDIC\b", "FLUIDIC"), (r"\bERITIGA\b", "ERTIGA"), (r"\bMAHINDERA\b", "MAHINDRA"),
        (r"\bFIGGO\b", "FIGO"), (r"\bBREEZA\b", "BREZZA"), (r"\bMOBILO\b", "MOBILIO"), (r"^Maruti Suzuki 800\b", "Maruti Suzuki Maruti 800")]


def fix_fit(t):
    for a, b in TYPO:
        t = re.sub(a, b, t, flags=re.I)
    return t

def norm_pn(s):
    s = re.sub(r"\s+", "", s.upper())
    m = re.match(r"^S([0-9A-Z]{4})([A-Z0-9]+)$", s)
    return f"S {m.group(1)} {m.group(2)}" if m else s


def kind_of(text):
    t = (text or "").upper()
    if "KIT" in t:
        return "filter kit"
    if "CABIN" in t or "POLLEN" in t or "ANTIVIRUS" in t or "CARBON" in t or "C/F" in t:
        return "cabin filter"
    if "AIR" in t or "A/F" in t:
        return "air filter"
    if "OIL" in t:
        return "oil filter"
    if "FUEL" in t or "DIESEL" in t or "PETROL" in t or "CAV" in t:
        return "fuel filter"
    return None


def kind_from_suffix(pn):
    suf = pn.split()[-1] if " " in pn else ""
    if suf.startswith("A"):
        return "air filter"
    if suf.startswith(("C",)) or suf.startswith("KN"):
        return "cabin filter"
    if suf.startswith(("R", "PE", "OC")):
        return "oil filter"
    if suf.startswith(("B", "NR", "NE", "NC", "GC", "N")):
        return "fuel filter"
    if suf.startswith("K"):
        return "filter kit"
    return None


def lines_of(page):
    out = []
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            t = " ".join(s["text"] for s in l["spans"]).strip()
            if t:
                out.append({"t": t, "bbox": l["bbox"], "size": l["spans"][0]["size"], "dir": l["dir"]})
    return out


def catalogue():
    doc = pymupdf.open(CAT)
    cells = OrderedDict()
    for pno in range(2, doc.page_count):
        page = doc[pno]
        L = lines_of(page)
        side = [l for l in L if l["dir"] != (1.0, 0.0)]
        heads = [l for l in L if l["size"] > 14 and PN.match(l["t"].strip())]
        imgs = []
        for im in page.get_images(full=True):
            if im[1] == 0 and im[5] == "DeviceGray":
                continue
            for r in page.get_image_rects(im[0]):
                if r.width < 500:
                    imgs.append((im[0], im[1], r))
        for h in heads:
            x0, y0, x1, y1 = h["bbox"]
            cx = (x0 + x1) / 2
            col = (30 + 180 * int((cx - 30) // 180), 30 + 180 * (int((cx - 30) // 180) + 1))
            below = [o for o in heads if o is not h and col[0] <= (o["bbox"][0] + o["bbox"][2]) / 2 < col[1] and o["bbox"][1] > y0 + 5]
            ybot = min([o["bbox"][1] for o in below], default=790) - 2
            inside = [l for l in L if l is not h and l["dir"] == (1.0, 0.0) and col[0] - 5 <= l["bbox"][0] < col[1] and y0 <= l["bbox"][1] < ybot]
            ktxt = " ".join(l["t"] for l in inside if 8 < l["size"] < 12 and "APPLICATION" not in l["t"].upper())
            oe = None
            app = []
            for l in inside:
                t = l["t"]
                if t.upper().startswith("OE REF"):
                    oe = (t.split(".", 1)[1].strip() if "." in t else None) or oe
                elif l["size"] < 6.2 and re.match(r"^[0-9A-Z][0-9A-Z -]{5,}$", t):
                    oe = oe or t  # OE number printed on its own line after "OE REF."
                elif l["size"] < 8 and "APPLICATION" not in t.upper():
                    app.append((l["bbox"][1], l["bbox"][0], t))
            app = " ".join(t for _, _, t in sorted(app))
            app = re.sub(r"^APPLICATION-?\s*", "", app.strip(), flags=re.I)
            # maker from the rotated side label whose vertical extent covers this cell
            make = None
            for s in side:
                sy0, sy1 = s["bbox"][1], s["bbox"][3]
                if sy0 - 60 <= y0 <= sy1 + 60 and s["t"].strip().upper() in SIDE_MAKES:
                    make = SIDE_MAKES[s["t"].strip().upper()]
            if make is None and len({s["t"].strip().upper() for s in side} & set(SIDE_MAKES)) == 1:
                make = SIDE_MAKES[next(iter({s["t"].strip().upper() for s in side} & set(SIDE_MAKES)))]
            cell_imgs = [(xref, sm, r) for xref, sm, r in imgs if col[0] - 5 <= (r.x0 + r.x1) / 2 < col[1] and y1 - 5 <= (r.y0 + r.y1) / 2 < ybot]
            pn = norm_pn(h["t"])
            cells[pn] = {"page": pno + 1, "type_text": ktxt, "oe": oe, "app": app, "make": make, "imgs": cell_imgs}
    return doc, cells


def price_list():
    rows = OrderedDict()
    with pdfplumber.open(PL) as pdf:
        for page in pdf.pages:
            words = page.extract_words()
            lines = defaultdict(list)
            for w in words:
                lines[round(w["top"])].append(w)
            anchors = []
            for top, ws in sorted(lines.items()):
                left = " ".join(w["text"] for w in sorted(ws, key=lambda w: w["x0"]) if w["x0"] < 95)
                m = PN_LOOSE.search(left.replace("(W.T)", ""))
                if m and left.strip().startswith("S"):
                    anchors.append((top, norm_pn(m.group(0)), left))
            if not anchors:
                continue
            acc = {a[1]: {"desc": [], "suit": [], "top": a[0], "raw": a[2]} for a in anchors}
            for top, ws in sorted(lines.items()):
                near = min(anchors, key=lambda a: abs(a[0] - top))
                if abs(near[0] - top) > 22:
                    continue
                d = acc[near[1]]
                for w in sorted(ws, key=lambda w: w["x0"]):
                    if 95 <= w["x0"] < 205:
                        d["desc"].append((top, w["x0"], w["text"]))
                    elif 205 <= w["x0"] < 465:
                        d["suit"].append((top, w["x0"], w["text"]))
            for pn, d in acc.items():
                rows.setdefault(pn, {
                    "desc": " ".join(t for *_, t in sorted(d["desc"])),
                    "suit": " ".join(t for *_, t in sorted(d["suit"])),
                    "page": page.page_number, "wt": "(W.T)" in d["raw"]})
    return rows


SKIP_SUIT = re.compile(r"\b(TRUCK|BAJAJ|BAJA|PIAGGIO|APE|TRACTOR|RE COMAPCT|GC-1000|MAXIMO|DOST|ACE|SUPER CARRY|INTRA|MAGIC|EICHER|ASHOK|BUS)\b", re.I)


def save_img(doc, pn, cell):
    if not cell["imgs"]:
        return None
    xref, smask, r = max(cell["imgs"], key=lambda t: t[2].width * t[2].height)
    pix = pymupdf.Pixmap(doc, xref)
    if pix.n - pix.alpha >= 4:
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    im = Image.frombytes("RGB" if pix.n == 3 else "RGBA" if pix.n == 4 else "L", (pix.width, pix.height), pix.samples).convert("RGB")
    if smask:
        mp = pymupdf.Pixmap(doc, smask)
        mask = Image.frombytes("L", (mp.width, mp.height), mp.samples).resize(im.size)
        im = im.convert("RGBA")
        im.putalpha(mask)
    im = im.resize((im.width * 3, im.height * 3), Image.LANCZOS)
    IMGDIR.mkdir(parents=True, exist_ok=True)
    f = IMGDIR / f"r8_{pn.replace(' ', '').lower()}.webp"
    im.save(f, quality=92, method=6)
    return f, (pix.width, pix.height)


def main():
    doc, cells = catalogue()
    pl = price_list()
    recs, srcs = [], []
    allpn = list(OrderedDict.fromkeys(list(cells) + list(pl)))
    skipped = []
    for pn in allpn:
        c, p = cells.get(pn), pl.get(pn)
        suit = (p or {}).get("suit", "")
        app = (c or {}).get("app", "")
        kind = kind_of((c or {}).get("type_text")) or kind_of((p or {}).get("desc")) or kind_from_suffix(pn)
        if re.fullmatch(r"KT?\d", pn.split()[-1]):   # K2 / KT2 suffix = service kit
            kind = "filter kit"
        fits = []
        if app:
            make = (c or {}).get("make")
            names_make = re.search(r"\b(MARUTI|SUZUKI|HYUNDAI|TATA|MAHINDRA|M&M|TOYOTA|CHEVROLET|FORD|HONDA|RENAULT|SKODA|VW|VOLKSWAGEN|FIAT|NISSAN|KIA|JEEP|MG|DATSUN)\b", app.upper())
            fits.append(f"{make} {app}" if make and not names_make else app)
        if suit and suit.upper() not in app.upper():
            fits.append(suit)
        if not fits:
            skipped.append((pn, fits))
            continue
        if kind is None:
            skipped.append((pn, fits, "type?"))
            continue
        if kind == "filter kit":   # combo packs of filters that are listed on their own: not separate products
            skipped.append((pn, fits, "service kit"))
            continue
        label = {"air filter": "Air Filter", "cabin filter": "Cabin Filter", "oil filter": "Oil Filter",
                 "fuel filter": "Fuel Filter", "filter kit": "Service Filter Kit"}[kind]
        tt = ((c or {}).get("type_text") or "") + " " + ((p or {}).get("desc") or "")
        specs = {}
        if "CAP" in tt.upper().split():
            label = "Oil Cooler Cap"; kind = "oil filter"
        elif kind == "cabin filter" and ("ANTIVIRUS" in tt.upper() or pn.endswith("KN2")):
            label = "Cabin Filter"; specs["series"] = "Antivirus"; specs["media"] = "antivirus (D+fend)"
        elif kind == "cabin filter" and "CARBON" in tt.upper() or pn.split()[-1].startswith("CA"):
            label = "Cabin Filter"; specs["series"] = "Activated Carbon"; specs["media"] = "activated carbon"
        if kind == "filter kit":
            inner = re.findall(r"S\s?[0-9A-Z]{4}\s?[A-Z]{1,3}\d?", suit)
            if inner:
                specs["kit_contents"] = ", ".join(norm_pn(x) for x in inner)
        rec = base("r8-sofima", f"{(CAT if c else PL).name}#p{(c or p)['page']}", "pdf", "Sofima", kind,
                   f"Sofima {label} {pn}", pn,
                   alt_part_numbers=[x.strip(" +") for x in re.split(r"[,/]", (c or {}).get("oe") or "") if x.strip()],
                   specs=specs, fitment_raw=[fix_fit(f) for f in fits], confidence="high" if c else "medium",
                   notes="Sofima (UFI Filters) India: " + ("LV product range 2024-25 catalogue" if c else "") +
                         (" + " if c and p else "") + ("price list 29/8/2025 (application text only, prices not read)" if p else "") +
                         ". Fitment text as printed.")
        if c:
            got = save_img(doc, pn, c)
            if got:
                f, native = got
                rel = str(f.relative_to(ROOT))
                srcs.append({"keys": [], "pn": pn, "url": rel, "page": f"inputs/r8/{CAT.name}#p{c['page']}",
                             "shows": f"Sofima's own product photo printed in the cell for {pn} in its LV product range "
                                      f"2024-25 catalogue (page {c['page']}), taken from the PDF with its transparency mask; "
                                      f"native {native[0]}x{native[1]} px, upscaled 3x, so it is soft.",
                             "kind": "exact", "native_low_res": True})
        recs.append(rec)
    write(OUT, recs)
    json.dump(srcs, open(ROOT / "cache" / "r8-sofima-sources.json", "w"), indent=1)
    print(f"catalogue cells {len(cells)}, price-list rows {len(pl)}, both {len(set(cells) & set(pl))}, "
          f"records {len(recs)}, photos {len(srcs)}, skipped {len(skipped)}")
    for s in skipped[:40]:
        print("  skip", s)


if __name__ == "__main__":
    main()
