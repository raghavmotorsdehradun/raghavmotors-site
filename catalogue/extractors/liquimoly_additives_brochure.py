"""Extractor: Liqui Moly additives brochure (pages 6 to 27, two products per page).

Source: inputs/pdf/Additives Brochure_250415_112506.pdf (text layer). Pages 1 to 5 and 28
are intro / German care-product leftovers and are skipped. Takes product name, pack size
and part number (one record per printed part number; each carries a label-variant code
such as GB-ARAB-F or D-GB-NL-F-E-I, kept in specs.label_variant), the brand's own
description and effect bullets (description_raw), and the pack-shot image (saved to
cache/liquimoly/<article>.png, listed in image_files). The brochure contains no prices.
Writes raw/liquimoly-additives-brochure.jsonl.
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
PDF_NAME = "Additives Brochure_250415_112506.pdf"
PDF = ROOT / "inputs" / "pdf" / PDF_NAME
OUT = ROOT / "raw" / "liquimoly-additives-brochure.jsonl"
IMG_DIR = ROOT / "cache" / "liquimoly"
SOURCE = "liquimoly-additives-brochure-2025-04"

PACK = re.compile(r"^(\d+(?:[.,]\d+)?)\s*(ml|l|g|kg),\s*Part no\.\s*(\d{3,6})(?:\s+(.*))?$", re.I)
CTRL = re.compile(r"[\x00-\x08\x0b-\x1f ​]")
SECTIONS = {
    "FOR MOTOR OILS": "oil additive",
    "FOR GEAR OILS": "oil additive",
    "FOR GASOLINE ENGINES": "fuel additive",
    "FOR DIESEL ENGINES": "fuel additive",
    "FOR DIESEL": "fuel additive",
    "FOR THE RADIATOR": "coolant additive",
}


def clean(t):
    t = CTRL.sub("", t)
    return t.replace("\xad", "\xad")  # keep soft hyphens for join logic, removed in join()


def join_lines(lines):
    out = ""
    for ln in lines:
        ln = ln.strip()
        if not ln:
            continue
        if out.endswith("\xad"):
            out = out[:-1] + ln
        elif out.endswith("-"):
            out += ln
        else:
            out = (out + " " + ln).strip()
    return " ".join(out.replace("\xad", "").split())


def price_list_articles():
    arts = set()
    import liquimoly, liquimoly_2w
    for _p, _s, _t, _f, rows in liquimoly.DATA:
        arts.update(r[0] for r in rows)
    for _p, _s, _t, rows in liquimoly_2w.DATA:
        arts.update(r[0] for r in rows)
    return arts


def page_lines(page):
    out = []
    for b in page.get_text("dict")["blocks"]:
        if b["type"] != 0:
            continue
        for l in b["lines"]:
            sp = l["spans"]
            t = clean("".join(s["text"] for s in sp))
            if t.strip():
                out.append(dict(x=l["bbox"][0], y=l["bbox"][1], size=sp[0]["size"], font=sp[0]["font"], text=t.strip()))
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
    section = {0: None, 1: None}
    for pno in range(5, 27):
        page = doc[pno]
        lines = page_lines(page)
        col = lambda x: 0 if x < 139 else 1
        # section headers (top of page)
        found = {}
        for l in lines:
            if l["y"] < 40 and 14.5 <= l["size"] <= 16.5 and "Medium" in l["font"] and l["text"] in SECTIONS:
                found[col(l["x"])] = SECTIONS[l["text"]]  # "FOR DIESEL" wraps to "ENGINES" on p26
        if found:
            if 0 in found and 1 not in found:
                section = {0: found[0], 1: found[0]}   # a header over the left column covers the page
            else:
                section.update(found)
        imgs = []
        for im in page.get_image_info(xrefs=True):
            x0, y0, x1, y1 = im["bbox"]
            if (x1 - x0) < 170 and (y1 - y0) >= 110 and y0 < 80 and im["height"] >= 450:
                smask = doc.extract_image(im["xref"]).get("smask")
                imgs.append(((x0 + x1) / 2, im["xref"], smask))
        for c in (0, 1):
            cl = [l for l in lines if col(l["x"]) == c]
            names = sorted([l for l in cl if abs(l["size"] - 11.7) < 0.3 and "Black" in l["font"] and 170 < l["y"] < 230],
                           key=lambda l: l["y"])
            name = join_lines([l["text"] for l in names])
            packs = []
            for l in sorted(cl, key=lambda l: l["y"]):
                m = PACK.match(l["text"])
                if m:
                    packs.append(m.groups())
            if not name or not packs:
                problems.append((pno + 1, c, name, packs))
                continue
            desc_lines = [l for l in sorted(cl, key=lambda l: l["y"])
                          if "Bold" in l["font"] and 8.0 <= l["size"] <= 8.4 and not PACK.match(l["text"])
                          and "Part no." not in l["text"] and l["y"] > 200 and l["y"] < 530]
            desc = join_lines([l["text"] for l in desc_lines])
            # effect bullets
            eff_title = [l for l in cl if l["text"] == "Effect:"]
            effect = ""
            if eff_title:
                ey = eff_title[0]["y"]
                title = [l["text"] for l in cl if abs(l["size"] - 9.0) < 0.3 and "Black" in l["font"] and ey < l["y"] < ey + 40]
                bullets, cur = [], None
                for l in sorted([l for l in cl if abs(l["size"] - 7.0) < 0.3 and "Medium" in l["font"] and l["y"] > ey], key=lambda l: l["y"]):
                    t = l["text"]
                    if t.startswith("●"):
                        cur = [t.lstrip("● ").strip()]
                        bullets.append(cur)
                    elif cur is not None:
                        cur.append(t)
                effect = join_lines(title) + " " + "; ".join(join_lines(b) for b in bullets)
                effect = effect.strip()
            description = " ".join(x for x in [desc, ("Effect: " + effect) if effect else ""] if x) or None
            ptype = section[c] or "oil additive"
            if "DEF" in name.split() or name.startswith("DEF "):
                ptype = "car care"
            elif "Radiator" in name:
                ptype = "coolant additive"
            colimg = [i for i in imgs if col(i[0]) == c]
            for qty, unit, art, label in packs:
                pack = f"{float(qty.replace(',', '.')):g} {'L' if unit.lower() == 'l' else unit.lower()}"
                specs = {"pack_size": pack, "liqui_moly_section": section[c] and {v: k for k, v in SECTIONS.items()}.get(section[c], "") or ""}
                specs.pop("liqui_moly_section")
                if label:
                    specs["label_variant"] = label.strip()
                files = []
                if colimg:
                    dest = IMG_DIR / f"{art}.png"
                    if not dest.exists():
                        save_png(doc, colimg[0][1], colimg[0][2], dest)
                    files = [f"cache/liquimoly/{art}.png"]
                notes = "Pack-shot image is the brochure's shared product image (one per product, not per label variant)."
                notes += (" Article number also on the India price list." if art in known else
                          " Article number NOT on the India price lists (Oct 2026): may not be sold in India.")
                recs.append(dict(
                    source=SOURCE, source_ref=f"{PDF_NAME}#p{pno + 1}", source_type="pdf",
                    brand="Liqui Moly", product_type=ptype, name_raw=f"{name} {pack}",
                    part_number=art, alt_part_numbers=[], specs=specs, fitment=[], fitment_raw=[],
                    fits_all_cars=True, vehicle_segment="car", description_raw=description,
                    image_urls=[], image_files=files,
                    confidence="high" if description else "medium", notes=notes))
    for p in problems:
        print("PROBLEM", p, file=sys.stderr)
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"wrote {len(recs)} records to {OUT}")


if __name__ == "__main__":
    sys.exit(main())
