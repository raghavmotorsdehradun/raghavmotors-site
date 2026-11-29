"""Extractor: Liqui Moly engine oil brochure (pages 2 to 26, two products per page).

Source: inputs/pdf/Liqui Moly Oil Brochure_250415_112430.pdf (text layer).
Takes product name, pack sizes with article numbers, the brand's own product text
(description_raw), specifications and approvals, and the pack-shot image (saved to
cache/liquimoly/<article>.png with transparency, listed in image_files).
No prices appear in the brochure. One record per pack size / article number.
Records whose article number is also on the India price lists are marked in notes so
the harness can merge them by part_number. Writes raw/liquimoly-oil-brochure.jsonl.
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
PDF_NAME = "Liqui Moly Oil Brochure_250415_112430.pdf"
PDF = ROOT / "inputs" / "pdf" / PDF_NAME
OUT = ROOT / "raw" / "liquimoly-oil-brochure.jsonl"
IMG_DIR = ROOT / "cache" / "liquimoly"
SOURCE = "liquimoly-oil-brochure-2025-04"

PACK = re.compile(r"(\d+(?:[.,]\d+)?)\s*(l|ml|g|kg)\s+(\d{3,6})\b", re.I)
KEYS = ("ACEA", "API", "ILSAC", "JASO")


def price_list_articles():
    """Article numbers already on the India price lists (for the notes field only)."""
    arts = set()
    import liquimoly, liquimoly_special_tec, liquimoly_2w
    for _p, _s, _t, _f, rows in liquimoly.DATA:
        arts.update(r[0] for r in rows)
    arts.update(r[0] for r in liquimoly_special_tec.ROWS)
    for _p, _s, _t, rows in liquimoly_2w.DATA:
        arts.update(r[0] for r in rows)
    return arts


CTRL = re.compile(r"[\x00-\x08\x0b-\x1f\xad\u200b]")


def clean(t):
    return CTRL.sub("", t)


def block_text(b):
    return clean("\n".join("".join(s["text"] for s in l["spans"]) for l in b["lines"]))


def tidy_list(t):
    """Normalise bullet / separator noise in OEM lists."""
    t = t.replace("•", ";")
    t = re.sub(r"\s+", " ", t)
    t = re.sub(r"\s+;", ";", t)
    t = re.sub(r"/;\s*", "/ ", t)
    t = re.sub(r"(;\s*)+", "; ", t).strip(" ;")
    return t


def parse_spec(text):
    """Split a 'Specifications and approvals' block into (std dict, oem string)."""
    lines = [l for l in text.split("\n")]
    entries = []  # [key, [values]]
    cur = None
    cont = False
    for raw in lines:
        if "\t" in raw:
            k, v = raw.split("\t", 1)
            k, v = k.strip(), v.strip()
            if k:
                cur = [k, [v] if v else []]
                entries.append(cur)
                cont = False
            else:
                cont = True
                if v and cur:
                    cur[1].append(v)
        else:
            t = raw.strip()
            if not t:
                continue
            if cur and (not cur[1] or cont):
                cur[1].append(t)
                cont = False
            else:
                entries.append([t, []])
                cur = None
    std, oem = {}, []
    for k, vals in entries:
        v = " / ".join(x for x in vals if x).replace("  ", " ").strip()
        if k.rstrip(":").upper() in KEYS:
            std[k.rstrip(":").lower()] = v
        elif k.lower().startswith(("specifications", "liqui moly")):
            continue
        else:
            oem.append(f"{k} {v}".strip())
    return std, "; ".join(oem)


def parse_column(page, rect):
    blocks = [b for b in page.get_text("dict", clip=rect)["blocks"] if b["type"] == 0]
    name, packs, desc, spec_txt, rec_txt = None, [], [], None, None
    for b in sorted(blocks, key=lambda b: b["bbox"][1]):
        spans = [s for l in b["lines"] for s in l["spans"]]
        txt = block_text(b)
        if any("Bold" in s["font"] and s["size"] > 12 for s in spans) and name is None:
            name = " ".join(" ".join(t.split()) for t in txt.split("\n")).strip()
            continue
        if txt.lstrip().startswith("Specifications and approvals"):
            spec_txt = txt
            continue
        if txt.lstrip().startswith("LIQUI MOLY also recommends") or txt.lstrip().startswith("LIQUI MOLY recommendation"):
            rec_txt = (rec_txt + "\n" if rec_txt else "") + txt
            continue
        m = PACK.search(txt.replace("\t", " ").replace("\n", " "))
        if m and len(txt) < 40:
            packs.append((m.group(1).replace(",", "."), m.group(2).lower(), m.group(3)))
            continue
        if spans and max(s["size"] for s in spans) >= 6.5 and min(s["size"] for s in spans) >= 5.5 and all(s["font"] == "DINPro" for s in spans) and len(txt) > 40:
            desc.append(txt)
    return name, packs, " ".join(" ".join(desc).replace("-\n", "").replace("\n", " ").split()), spec_txt, rec_txt


def pack_images(page, doc):
    """Return list of (x_center, xref, smask) for large pack-shot images."""
    out = []
    for im in page.get_image_info(xrefs=True):
        x0, y0, x1, y1 = im["bbox"]
        if im["height"] >= 250 and (y1 - y0) > 60:
            smask = doc.extract_image(im["xref"]).get("smask")
            out.append(((x0 + x1) / 2, im["xref"], smask))
    return out


def save_png(doc, xref, smask, path):
    pm = pymupdf.Pixmap(doc, xref)
    if pm.colorspace.n != 3:
        pm = pymupdf.Pixmap(pymupdf.csRGB, pm)
    if smask:
        pm = pymupdf.Pixmap(pm, pymupdf.Pixmap(doc, smask))
    pm.save(path)


def main():
    doc = pymupdf.open(PDF)
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    known = price_list_articles()
    recs, problems = [], []
    for pno in range(1, 26):
        page = doc[pno]
        w = page.rect.width / 2
        imgs = pack_images(page, doc)
        for col in (0, 1):
            rect = pymupdf.Rect(col * w, 0, (col + 1) * w, page.rect.height)
            name, packs, desc, spec_txt, rec_txt = parse_column(page, rect)
            if not name or not packs:
                problems.append((pno + 1, col, name, packs))
                continue
            std, oem = parse_spec(spec_txt) if spec_txt else ({}, "")
            rec_std, rec_oem = ({}, "")
            if rec_txt:
                body = rec_txt.split("\n", 1)[1] if "\n" in rec_txt else ""
                # drop the boilerplate lines of the 'also recommends' text
                body = re.sub(r"(?s)^.*?(?:required:|recommendation:)\s*", "", rec_txt) if ("required:" in rec_txt or "recommendation:" in rec_txt) else body
                rec_std, rec_oem = parse_spec("Specifications\n" + body)
            visc = re.search(r"\b(\d{1,2}W-\d{1,3})\b", name)
            colimgs = [i for i in imgs if (i[0] < w) == (col == 0)]
            for qty, unit, art in packs:
                specs = {"pack_size": f"{float(qty):g} {unit.upper() if unit == 'l' else unit}"}
                if visc:
                    specs["viscosity"] = visc.group(1)
                for k, v in std.items():
                    specs[k] = v
                if oem:
                    specs["oem_approvals"] = tidy_list(oem)
                if rec_std or rec_oem:
                    specs["oem_recommended"] = tidy_list("; ".join(x for x in [
                        "; ".join(f"{k.upper()} {v}" for k, v in rec_std.items()), rec_oem] if x))
                files = []
                if colimgs:
                    dest = IMG_DIR / f"{art}.png"
                    if not dest.exists():
                        save_png(doc, colimgs[0][1], colimgs[0][2], dest)
                    files = [f"cache/liquimoly/{art}.png"]
                notes = "Pack-shot image is the brochure's shared product image (one image per product, not per pack size)."
                if art in known:
                    notes += " Article number also on the India price list."
                else:
                    notes += " Article number NOT on the India price lists (Oct 2026): may not be sold in India."
                recs.append(dict(
                    source=SOURCE, source_ref=f"{PDF_NAME}#p{pno + 1}", source_type="pdf",
                    brand="Liqui Moly", product_type="engine oil",
                    name_raw=f"{name} {specs['pack_size']}", part_number=art, alt_part_numbers=[],
                    specs=specs, fitment=[], fitment_raw=[], fits_all_cars=False,
                    vehicle_segment="car", description_raw=desc or None,
                    image_urls=[], image_files=files,
                    confidence="high" if desc and std else "medium", notes=notes))
    for p in problems:
        print("PROBLEM", p, file=sys.stderr)
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(recs)} records to {OUT} ({len({r['source_ref'] + r['name_raw'].rsplit(' ', 2)[0] for r in recs})} products)")


if __name__ == "__main__":
    sys.exit(main())
