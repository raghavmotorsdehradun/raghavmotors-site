"""Extractor: ZIP price list March 2026 -> raw/zip-pricelist-2026-03.jsonl

The PDF is a two-column table (PART NO / FILTER TYPE / MODEL / M.R.P.). Only part numbers, product types and
applications are read. EVERY price token (M.R.P., "(List Price ...)", bare amounts) is stripped from the text and
nothing price-like is stored. The kit tiles at the bottom of PDF page 15 are read separately.
Run from catalogue/:  python -I extractors/zip_pricelist.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pymupdf  # noqa: E402

from zip_common import (PDF_DIR, RAW_DIR, PART_RE, PREFIX_TYPE, clean, decide_segment, expand_part_line,  # noqa: E402
                        extract_oem, finalize, header_to_make, label_to_type, merge_record, new_record, page_lines,
                        parse_fitment, strip_prices, write_jsonl, MAKE_MAP)

SOURCE = "zip-pricelist-2026-03"
PDF = "Price-List-Zip-MARCH-2026_compressed-2.pdf"
PAGES = range(3, 20)
KIT_TILE_PAGE = 15
KIT_TILE_Y = 345  # kit tiles start below the "SERVICE & FILTER KITS" heading on PDF page 15

PART_START_RE = re.compile(r"^Z\s?([A-Z])\s?-\s?(\d)\s?(\d)\s?(\d)\s?(\d)([A-Z]?)((?:/\d{1,4}[A-Z]?)*/?)(?=\s|$)")
# trailing amount of a price column, also when its digits were split by spaces ("1 5 0.00", "230 .00")
PRICE_TAIL_RE = re.compile(r"(?:\s|^)\d(?:\s?[\d,]){0,7}\s?\.\s?\d{2,3}\s*$")
PRICE_PAREN_RE = re.compile(r"\(\s*list\s*price[^)]*\)?", re.I)
TYPE_RE = re.compile(
    r"^(?P<t>(?:ACTIVATED\s+CARBON\s+)?CABIN\s+FILTER|COMBO\s+OIL\s+FILTER|OIL\s+FILTER\s+CAP|OIL\s+FILTER|AIR\s+FILTER|"
    r"DIESEL\s+FILTER|PETROL\s+FILTER|FOAM\s+FILTER|TRANSMISSION\s+FILTER|CNG\s+FILTER|FUEL\s+STRAINER|FILTER\s+KIT|"
    r"SERVICE\s+KIT|OIL\s+COOLER\s+CAP|UNIVERSAL\s+AIR\s+PURIFIER\s+FILTER|HYDRAULIC\s+FILTER)\b\s*", re.I)

# make abbreviations used in the cabin-filter table (PDF pages 18-19)
MAKE_ABBR = {
    "HYND": "Hyundai", "HND": "Honda", "CHVRLT": "Chevrolet", "FRD": "Ford", "LNDR": "Land Rover", "MRTI": "Maruti",
    "MICOP": "Mini", "MERC": "Mercedes", "FRCE": "Force", "BYD": "BYD", "CITROEN": "Citroen", "FIAT": "Fiat",
    "JEEP": "Jeep", "KIA": "Kia", "ISUZU": "Isuzu", "AUDI": "Audi", "BMW": "BMW",
}


def half_lines(words, lo, hi):
    """Physical text lines (clustered by y) of one table half."""
    half = sorted((w for w in words if lo <= (w[0] + w[2]) / 2 < hi), key=lambda w: (w[1], w[0]))
    lines: list[dict] = []
    for w in half:
        if lines and abs(w[1] - lines[-1]["y"]) < 3.2:
            lines[-1]["words"].append(w)
        else:
            lines.append({"y": w[1], "words": [w]})
    for l in lines:
        l["words"].sort(key=lambda w: w[0])
        l["text"] = clean(" ".join(w[4] for w in l["words"]))
        l["x0"] = l["words"][0][0]
    return lines


def strip_line_prices(t: str) -> str:
    t = PRICE_PAREN_RE.sub(" ", t)
    t = clean(t)
    for _ in range(2):
        t = clean(PRICE_TAIL_RE.sub(" ", t))
    return strip_prices(t)


def parse_rows(doc) -> list[dict]:
    rows: list[dict] = []
    for pno in PAGES:
        page = doc[pno - 1]
        lines = page_lines(page)
        heads = [{"y": l["y0"], "text": l["text"]} for l in lines
                 if re.match(r"^SUITABLE FOR", l["text"], re.I) and l["size"] >= 8.7 and 240 < l["cx"] < 380]
        words = [w for w in page.get_text("words") if 60 < w[1] < 766]
        if pno == KIT_TILE_PAGE:
            words = [w for w in words if w[1] < KIT_TILE_Y]
        for lo, hi in ((0, 305), (305, 700)):
            head = None
            cur = None
            for ln in half_lines(words, lo, hi):
                hd = [h for h in heads if h["y"] <= ln["y"] + 2.5]
                if hd and max(hd, key=lambda h: h["y"])["text"] != head:
                    head, cur = max(hd, key=lambda h: h["y"])["text"], None
                if any(abs(h["y"] - ln["y"]) < 3.5 for h in heads):
                    continue
                m = PART_START_RE.match(ln["text"]) if ln["x0"] < lo + 90 else None
                if m:
                    part_word = f"Z{m.group(1)}-{m.group(2)}{m.group(3)}{m.group(4)}{m.group(5)}{m.group(6)}{m.group(7)}"
                    cur = {"part_word": part_word, "lines": [strip_line_prices(ln["text"][m.end():])], "header": head, "pdf_page": pno}
                    rows.append(cur)
                elif cur is not None:
                    if re.match(r"^(PART NO|M\.R\.P|SUITABLE FOR\b.*MODEL|CABIN FILTERS?\s*(PART NO.*)?$)", ln["text"], re.I):
                        continue
                    cur["lines"].append(strip_line_prices(ln["text"]))
    for r in rows:
        r["text"] = clean(" ".join(r.pop("lines")))
    return rows


def row_to_record(r: dict) -> list[dict]:
    parts = expand_part_line(r["part_word"].rstrip("/"))
    text = strip_prices(r["text"])
    # a combined number printed over two lines, e.g. 'ZC-6303/6' + '306'
    m = re.match(r"^(\d{2,4})\b\s*(.*)$", text)
    if r["part_word"].endswith("/") or re.search(r"/\d{1,3}$", r["part_word"]):
        if m:
            parts = expand_part_line(r["part_word"] + m.group(1))
            text = m.group(2)
    text = re.sub(r"^ACTIVATED\s+CARBON\s+", "ACTIVATED CARBON ", text, flags=re.I)
    tm = TYPE_RE.match(text)
    type_text = clean(tm.group("t")) if tm else None
    body = clean(text[tm.end():]) if tm else text
    make, hseg = header_to_make(r["header"]) if r["header"] else (None, None)
    abbr = None
    first = body.split(" ", 1)[0] if body else ""
    if parts[0].startswith("ZC") and r["pdf_page"] >= 18 and (first.upper() in MAKE_ABBR or first.upper() in MAKE_MAP):
        abbr = first
        make = MAKE_ABBR.get(first.upper()) or MAKE_MAP[first.upper()]
        body = clean(body[len(first):])
    notes = []
    if abbr:
        notes.append(f"make '{make}' expanded from abbreviation '{abbr}' printed in the table")
    ptype, specs = label_to_type(re.sub(r"^ACTIVATED\s+CARBON\s+", "", type_text, flags=re.I)) if type_text else (PREFIX_TYPE.get(parts[0][:2], "unknown"), {})
    if type_text and "combo" in type_text.lower():
        specs["pack"] = "combo oil filter set"
        ptype = "oil filter"
    if parts[0][:2] == "ZD" and "fuel_type" not in specs:
        specs["fuel_type"] = "diesel"
    if parts[0][:2] == "ZP" and "fuel_type" not in specs:
        specs["fuel_type"] = "petrol"
    if (type_text and re.search(r"ACTIVATED", type_text, re.I)) or (parts[0].startswith("ZC") and parts[0].endswith("C")):
        specs["media"] = "activated carbon"
    body = clean(re.sub(r"\b(ACTIVATED\s+CARBON|CARBON\s+ACTIVATED|ACTIVATED|CARBON)\b", " ", body, flags=re.I)) if specs.get("media") else body
    alt: list[str] = []
    fitment: list[dict] = []
    descr_raw = None
    if ptype == "kit":
        contents = []
        for mm in re.finditer(r"(Z[A-Z])\s*-?\s*(\d{4}[A-Z]?)\s*(?:\(\s*(\d)\s*[nN]\s*\))?", body):
            code = f"{mm.group(1)}-{mm.group(2)}"
            if code != parts[0]:
                contents.append(f"{code} x{mm.group(3)}" if mm.group(3) else code)
        if contents:
            specs["kit_contents"] = list(dict.fromkeys(contents))
        descr_raw = body or None
        sm = re.search(r"SUITABLE\s+FOR\s*[:\-]?\s*(.*)$", body, re.I)
        fitraw = [clean(sm.group(1))] if sm else []
        if sm:
            fitment, _ = parse_fitment(sm.group(1), make)
        elif re.search(r"CAV TYPE PUMP", body, re.I):
            fitraw = ["CAV TYPE PUMP"]
    else:
        fitraw = [body] if body else []
        if body:
            _, alt = extract_oem(body)
            fitment, ex = parse_fitment(body, make)
            specs.update({k: v for k, v in ex.items() if k not in specs})
    seg, guessed = decide_segment(hseg, " ".join([body, r["header"] or ""]), make)
    conf = "high" if body else "low"
    if guessed:
        notes.append(f"vehicle_segment guessed from keywords in section/description: {seg}")
        conf = "medium" if conf == "high" else conf
    if not body:
        notes.append("no application text read for this row")
    out = []
    for part in parts:
        rec = new_record(SOURCE, f"{PDF}#p{r['pdf_page']}", part, ptype, clean(f"{type_text or ''} {body}"), alt_part_numbers=list(alt),
                         specs=dict(specs), fitment=[dict(f) for f in fitment], fitment_raw=list(fitraw), vehicle_segment=seg,
                         description_raw=descr_raw, confidence=conf, notes="; ".join(notes) or None)
        if len(parts) > 1:
            rec["notes"] = (rec["notes"] + "; " if rec["notes"] else "") + f"printed as combined number '{r['part_word']}'"
        out.append(rec)
    return out


def kit_tiles(doc) -> list[dict]:
    """Kit tiles on PDF page 15 (below 'SERVICE & FILTER KITS'): part number in a white box, text below it."""
    page = doc[KIT_TILE_PAGE - 1]
    lines = page_lines(page)
    out = []
    for p in [l for l in lines if l["color"] == 0xFFFFFF and re.fullmatch(r"ZK-\d{4}", l["text"]) and l["y0"] > KIT_TILE_Y]:
        col = [l for l in lines if abs(l["cx"] - p["cx"]) <= 75 and p["y0"] < l["y0"] < p["y0"] + 48 and l["color"] != 0xFFFFFF]
        nxt = [l for l in lines if abs(l["cx"] - p["cx"]) <= 75 and l["y0"] > p["y0"] + 5 and l["color"] == 0xFFFFFF]
        lim = min([l["y0"] for l in nxt] + [p["y0"] + 48])
        txt = clean(" ".join(l["text"] for l in sorted(col, key=lambda l: (l["y0"], l["x0"])) if l["y0"] < lim))
        lab = [l for l in lines if l["color"] == 0xFFFFFF and re.fullmatch(r"(FILTER|SERVICE) KIT", l["text"], re.I)
               and abs(l["cx"] - p["cx"]) <= 40 and 0 < p["y0"] - l["y0"] < 25]
        kind = lab[0]["text"].upper() if lab else "FILTER KIT"
        out.append({"part_word": p["text"], "text": f"{kind} {txt}", "header": None, "pdf_page": KIT_TILE_PAGE})
    return out


def main() -> list[dict]:
    doc = pymupdf.open(str(PDF_DIR / PDF))
    rows = parse_rows(doc)
    kit_rows = kit_tiles(doc)
    recs: dict[str, dict] = {}
    for r in rows + kit_rows:
        for rec in row_to_record(r):
            p = rec["part_number"]
            recs[p] = merge_record(recs[p], rec) if p in recs else rec
    out = [finalize(recs[p]) for p in sorted(recs)]
    write_jsonl(RAW_DIR / f"{SOURCE}.jsonl", out)
    print(f"{SOURCE}: {len(out)} records from {len(rows)} table rows + {len(kit_rows)} kit tiles")
    return out


if __name__ == "__main__":
    main()
