"""Extractor: ZIP Filters catalogue March 2026 -> raw/zip-catalogue-2026-03.jsonl

Product pages (PDF pages 12-44) are tile grids: type label, model text, part number in a green box.
Pages 45-54 are a numeric index (cross-checked; parts only in the index are emitted with low confidence).
Run from catalogue/:  python -I extractors/zip_catalogue.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pymupdf  # noqa: E402

from zip_common import (CACHE_DIR, crop_tile_images, PDF_DIR, RAW_DIR, PART_RE, clean, expand_part_line, finalize, merge_record, new_record,  # noqa: E402
                        parse_tile_page, build_tile_record, write_jsonl, page_lines, label_to_type, extract_oem, parse_fitment, decide_segment, header_to_make)

SOURCE = "zip-catalogue-2026-03"
PDF = "ZIP-CATALOUGE-MARCH-2026-1_compressed.pdf"
TILE_PAGES = range(12, 45)     # 1-based PDF pages
INDEX_PAGES = range(45, 55)

# PDF page 37 (High-end luxury cars): the first section heading (AUDI) is not text in the PDF; read from the page image.
FIRST_SECTION_OVERRIDE = {37: "AUDI"}

IDX_PREFIX = [
    (re.compile(r"^OIL COOLER CAP", re.I), "ZL"), (re.compile(r"^OIL FILTER CAP", re.I), "ZL"), (re.compile(r"^OIL FILTER STEERING|^STEERING", re.I), "ZS"),
    (re.compile(r"^OIL FILTER", re.I), "ZO"), (re.compile(r"^AIR FILTER|^UNIVERSAL AIR", re.I), "ZA"),
    (re.compile(r"^PETROL FILTER|^FUEL STRAINER", re.I), "ZP"), (re.compile(r"^DIESEL FILTER", re.I), "ZD"),
    (re.compile(r"^CABIN FILTER", re.I), "ZC"), (re.compile(r"^TRANSMISSION", re.I), "ZT"),
    (re.compile(r"^FOAM FILTER", re.I), "ZF"), (re.compile(r"^CNG", re.I), "ZG"),
]


def parse_toc(doc) -> dict[int, list[str]]:
    """Printed catalogue page -> list of 'SUITABLE FOR' section names from the contents pages (PDF pages 2-3)."""
    toc: dict[int, list[str]] = {}
    for pno in (2, 3):
        lines = page_lines(doc[pno - 1])
        nums = [l for l in lines if re.fullmatch(r"\d{2}", l["text"])]
        for l in lines:
            m = re.match(r"^SUITABLE FOR\s+(.*)$", l["text"], re.I)
            if not m:
                continue
            near = [n for n in nums if abs(n["y0"] - l["y0"]) < 6 and n["x1"] < l["x0"]]
            if near:
                n = min(near, key=lambda n: abs(n["y0"] - l["y0"]))
                toc[int(n["text"])] = [clean(x) for x in m.group(1).split(",") if clean(x)]
    return toc


def toc_fallback(toc, pno, prev_hdr):
    """Header for tiles above the first printed heading of a page (the first section is sometimes not text)."""
    if pno in FIRST_SECTION_OVERRIDE:
        return {"text": "SUITABLE FOR " + FIRST_SECTION_OVERRIDE[pno], "y0": 0, "y1": 0, "cx": 0, "from_toc": True}
    names = toc.get(pno - 11)
    if not names:
        return prev_hdr
    pseudo = {"text": "SUITABLE FOR " + names[0], "y0": 0, "y1": 0, "cx": 0, "from_toc": True}
    if prev_hdr and header_to_make(prev_hdr["text"]) == header_to_make(pseudo["text"]):
        return prev_hdr
    return pseudo


def parse_index(doc) -> list[dict]:
    """Rows of the numeric 'table of content': numeric code, description, printed catalogue page."""
    rows = []
    for pno in INDEX_PAGES:
        lines = page_lines(doc[pno - 1])
        lines = [l for l in lines if l["y0"] > 60 and l["y0"] < 765]
        for half in (0, 1):
            xmin, xmax = (0, 322) if half == 0 else (322, 700)
            col = [l for l in lines if xmin <= l["x0"] < xmax]
            codes = [l for l in col if re.fullmatch(r"\d{4}(?:\s*/\s*\d{4})?", l["text"].strip()) and l["x0"] < xmin + 70]
            codes.sort(key=lambda l: l["y0"])
            for i, c in enumerate(codes):
                nxt = codes[i + 1]["y0"] if i + 1 < len(codes) else 770
                prv = codes[i - 1]["y0"] if i > 0 else 0
                # description lines: right of the code, between half-way to neighbours
                lo = c["y0"] - (c["y0"] - prv) * 0.45 if i > 0 else c["y0"] - 6
                hi = c["y0"] + (nxt - c["y0"]) * 0.55 if i + 1 < len(codes) else c["y0"] + 14
                d = [l for l in col if l is not c and l["x0"] > c["x1"] - 2 and lo - 1 <= l["y0"] < hi - 1 and l["color"] != 0xFFFFFF]
                d.sort(key=lambda l: (round(l["y0"]), l["x0"]))
                text = clean(" ".join(l["text"] for l in d))
                pg = None
                m = re.search(r"\s(\d{1,2})$", text)
                if m:
                    pg = int(m.group(1))
                    text = text[: m.start()]
                rows.append({"code": c["text"].replace(" ", ""), "desc": text, "cat_page": pg, "pdf_page": pno})
    return rows


def index_part_numbers(rows: list[dict]) -> dict[str, dict]:
    out = {}
    for r in rows:
        pre = next((p for rx, p in IDX_PREFIX if rx.match(r["desc"])), None)
        if not pre:
            continue
        for code in r["code"].split("/"):
            out[f"{pre}-{code}"] = r
    return out


def main() -> list[dict]:
    doc = pymupdf.open(str(PDF_DIR / PDF))
    recs: dict[str, dict] = {}
    order: list[str] = []
    toc = parse_toc(doc)
    tiles_by_page: dict = {}
    prev_hdr = None
    unlabelled = []
    for pno in TILE_PAGES:
        page = doc[pno - 1]
        tiles, last_hdr = parse_tile_page(page, toc_fallback(toc, pno, prev_hdr))
        tiles_by_page[pno] = [(t, expand_part_line(t["part_text"])) for t in tiles]
        for t in tiles:
            ref = f"{PDF}#p{pno}"
            for part in expand_part_line(t["part_text"]):
                rec = build_tile_record(SOURCE, ref, t, part, pno, truck_pages=range(38, 41))
                if len(expand_part_line(t["part_text"])) > 1:
                    rec["notes"] = (rec["notes"] + "; " if rec["notes"] else "") + f"printed as combined number '{t['part_text']}'"
                if part in recs:
                    recs[part] = merge_record(recs[part], rec)
                else:
                    recs[part] = rec
                    order.append(part)
        prev_hdr = last_hdr or prev_hdr

    imgs = crop_tile_images(PDF_DIR / PDF, tiles_by_page, CACHE_DIR, placeholder_ref="ZS-1043")
    for part, path in imgs.items():
        if part in recs:
            recs[part]["image_files"] = [path]
    for f in CACHE_DIR.glob("*.png"):        # stale crops from earlier runs (e.g. 'no image' placeholders)
        if f.stem not in imgs and f.stem in recs:
            f.unlink()

    # index cross-check
    idx_rows = parse_index(doc)
    idx = index_part_numbers(idx_rows)
    added = 0
    for part, r in idx.items():
        if part in recs:
            continue
        ptype, specs = label_to_type(re.match(r"^(OIL COOLER CAP|OIL FILTER CAP|OIL FILTER|AIR FILTER|PETROL FILTER|DIESEL FILTER|CABIN FILTER|TRANSMISSION FILTER|FOAM FILTER|CNG FILTER|FUEL STRAINER)", r["desc"], re.I).group(1)) \
            if re.match(r"^(OIL COOLER CAP|OIL FILTER CAP|OIL FILTER|AIR FILTER|PETROL FILTER|DIESEL FILTER|CABIN FILTER|TRANSMISSION FILTER|FOAM FILTER|CNG FILTER|FUEL STRAINER)", r["desc"], re.I) else ("unknown", {})
        body = re.sub(r"^(OIL COOLER CAP|OIL FILTER CAP|OIL FILTER|AIR FILTER|PETROL FILTER|DIESEL FILTER|CABIN FILTER|TRANSMISSION FILTER|FOAM FILTER|CNG FILTER|FUEL STRAINER)\s*", "", r["desc"], flags=re.I)
        txt, alt = extract_oem(body)
        fit, ex = parse_fitment(body, None)
        specs.update(ex)
        seg, guessed = decide_segment(None, body, None)
        rec = new_record(SOURCE, f"{PDF}#p{r['pdf_page']}", part, ptype, r["desc"], alt_part_numbers=alt, specs=specs,
                         fitment=fit, fitment_raw=[body] if body else [], vehicle_segment=seg, confidence="medium",
                         notes="listed only in the numeric index (no product tile found), part number and text as printed in the index"
                               + ("; vehicle_segment guessed from keywords" if guessed else ""))
        recs[part] = rec
        order.append(part)
        added += 1
    out = [finalize(recs[p]) for p in sorted(order)]
    write_jsonl(RAW_DIR / f"{SOURCE}.jsonl", out)
    print(f"{SOURCE}: {len(out)} records ({added} index-only); index rows {len(idx_rows)}, index parts {len(idx)}")
    return out


if __name__ == "__main__":
    main()
