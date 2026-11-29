"""Extractor: ZIP cabin filter catalogue January 2026 -> raw/zip-cabin-2026-01.jsonl

PDF pages 7-13 are product tiles (photo, fitment text, part number, dimensions); pages 14-19 repeat the range as a
table (PART NO / MODEL / M.R.P.). The tiles are the primary source; the table pages are used to cross-check the part
list and add parts missing from the tiles. The price column is never read.
Run from catalogue/:  python -I extractors/zip_cabin.py   (run after zip_catalogue.py: photos already cropped are reused)
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pymupdf  # noqa: E402

from zip_common import (CACHE_DIR, PDF_DIR, RAW_DIR, build_tile_record, clean, crop_tile_images, expand_part_line,  # noqa: E402
                        extract_oem, finalize, merge_record, new_record, parse_fitment, parse_tile_page, strip_prices,
                        write_jsonl, header_to_make, decide_segment, page_lines)

SOURCE = "zip-cabin-2026-01"
PDF = "ZIP-CABIN-FILTER-CATALOUGE-JANUARY-2026_-1.pdf"
TILE_PAGES = range(7, 14)
TABLE_PAGES = range(14, 20)
# PDF page 7: the first section heading (AUDI) is not text in the PDF; read from the page image.
FIRST_SECTION_OVERRIDE = {7: "AUDI"}


def table_rows(doc) -> dict[str, dict]:
    """Part number -> {desc, header, pdf_page} from the table pages. Prices are dropped."""
    out: dict[str, dict] = {}
    for pno in TABLE_PAGES:
        page = doc[pno - 1]
        lines = page_lines(page)
        heads = [l for l in lines if re.match(r"^SUITABLE FOR", l["text"], re.I)]
        words = [w for w in page.get_text("words") if 60 < w[1] < 770]
        for lo, hi in ((0, 300), (300, 700)):
            half = [w for w in words if lo <= (w[0] + w[2]) / 2 < hi]
            half.sort(key=lambda w: (round(w[1] / 3), w[0]))
            rows, cur = [], None
            for w in half:
                if re.fullmatch(r"Z[A-Z]-\d{4}[A-Z]?(?:/\d{1,4})?", w[4]) and w[0] < lo + 80:
                    cur = {"part": w[4], "y": w[1], "words": []}
                    rows.append(cur)
                elif cur is not None and w[1] - cur["y"] < 40:
                    cur["words"].append(w[4])
            for r in rows:
                for part in expand_part_line(r["part"]):
                    hdr = [h for h in heads if h["y1"] <= r["y"] + 2]
                    out.setdefault(part, {"desc": strip_prices(" ".join(r["words"])), "pdf_page": pno,
                                          "header": max(hdr, key=lambda h: h["y0"])["text"] if hdr else None})
    return out


def main() -> list[dict]:
    doc = pymupdf.open(str(PDF_DIR / PDF))
    recs: dict[str, dict] = {}
    order: list[str] = []
    tiles_by_page: dict = {}
    prev_hdr = None
    for pno in TILE_PAGES:
        page = doc[pno - 1]
        fb = {"text": "SUITABLE FOR " + FIRST_SECTION_OVERRIDE[pno], "y0": 0, "y1": 0, "cx": 0} if pno in FIRST_SECTION_OVERRIDE else prev_hdr
        tiles, last_hdr = parse_tile_page(page, fb)
        tiles_by_page[pno] = [(t, expand_part_line(t["part_text"])) for t in tiles]
        for t in tiles:
            for part in expand_part_line(t["part_text"]):
                rec = build_tile_record(SOURCE, f"{PDF}#p{pno}", t, part, pno)
                if len(expand_part_line(t["part_text"])) > 1:
                    rec["notes"] = (rec["notes"] + "; " if rec["notes"] else "") + f"printed as combined number '{t['part_text']}'"
                if part in recs:
                    recs[part] = merge_record(recs[part], rec)
                else:
                    recs[part] = rec
                    order.append(part)
        prev_hdr = last_hdr or fb
    imgs = crop_tile_images(PDF_DIR / PDF, tiles_by_page, CACHE_DIR, skip_existing=True)  # cabin catalogue has no placeholder tiles
    for part, path in imgs.items():
        if part in recs:
            recs[part]["image_files"] = [path]

    # table pages: cross-check, add parts missing from the tiles
    trows = table_rows(doc)
    added = 0
    for part, r in trows.items():
        if part in recs:
            continue
        make, hseg = header_to_make(r["header"]) if r["header"] else (None, None)
        body = re.sub(r"^(ACTIVATED\s+CARBON\s+)?(CABIN\s+FILTER\s+)?", "", r["desc"], flags=re.I)
        carbon = bool(re.search(r"ACTIVATED|CARBON", r["desc"], re.I)) or part.endswith("C")
        body = clean(re.sub(r"\b(ACTIVATED|CARBON)\b", " ", body, flags=re.I))
        _, alt = extract_oem(body)
        fit, ex = parse_fitment(body, make)
        seg, guessed = decide_segment(hseg, body, make)
        specs = dict(ex)
        if carbon:
            specs["media"] = "activated carbon"
        rec = new_record(SOURCE, f"{PDF}#p{r['pdf_page']}", part, "cabin filter", f"Cabin Filter {part}", alt_part_numbers=alt,
                         specs=specs, fitment=fit, fitment_raw=[body] if body else [], vehicle_segment=seg,
                         confidence="medium", notes="not found as a product tile; taken from the table pages")
        recs[part] = rec
        order.append(part)
        added += 1
    out = [finalize(recs[p]) for p in sorted(order)]
    write_jsonl(RAW_DIR / f"{SOURCE}.jsonl", out)
    print(f"{SOURCE}: {len(out)} records ({added} table-only); table rows parsed {len(trows)}; tile parts {len(order) - added}")
    print("in tiles but not in table pages:", sorted(set(recs) - set(trows)))
    return out


if __name__ == "__main__":
    main()
