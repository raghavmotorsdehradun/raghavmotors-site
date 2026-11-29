"""Shared helpers for the ZIP Filters PDF extractors (catalogue, cabin catalogue, price list).

Never captures prices: price tokens and "(List Price ...)" fragments are dropped at text level.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
PDF_DIR = ROOT / "inputs" / "pdf"
RAW_DIR = ROOT / "raw"
CACHE_DIR = ROOT / "cache" / "zip"

# A ZIP part number as printed: ZO-1161, ZC-6355C, ZK-8006 ...
PART_RE = re.compile(r"\bZ[A-Z]\s?-\s?\d{4}[A-Z]?\b")
PART_LINE_RE = re.compile(r"^Z[A-Z]-\d{4}[A-Z]?(?:\s*/\s*(?:Z[A-Z]-)?\d{1,4}[A-Z]?|\s*-\s*\d{4}[A-Z]?)*$")

PREFIX_TYPE = {
    "ZO": "oil filter",
    "ZA": "air filter",
    "ZD": "fuel filter",   # diesel
    "ZP": "fuel filter",   # petrol
    "ZC": "cabin filter",
    "ZK": "kit",
    "ZT": "transmission filter",
    "ZF": "foam filter",
    "ZL": "oil cooler cap",
    "ZR": "desiccant pouch",
    "ZS": "oil filter (steering)",
    "ZG": "cng filter",
}

# --------------------------------------------------------------------------- text helpers

def clean(s: str) -> str:
    s = s.replace(" ", " ").replace("–", "-")
    return re.sub(r"\s+", " ", s).strip()


def norm_part(s: str) -> str:
    """'ZO- 1161' / 'ZA 4156' -> 'ZO-1161'."""
    m = re.match(r"^(Z[A-Z])\s*-?\s*(\d{4}[A-Z]?)$", s.strip().upper())
    return f"{m.group(1)}-{m.group(2)}" if m else s.strip()


def expand_part_line(text: str) -> list[str]:
    """'ZC-6303/6306' -> ['ZC-6303', 'ZC-6306']."""
    text = re.sub(r"^(Z[A-Z]-\d{4}[A-Z]?)\s*-\s*(\d{4}[A-Z]?)$", r"\1/\2", text.strip())   # 'ZC-6002-6003'
    text = text.replace(" ", "")
    parts = text.split("/")
    first = parts[0]
    out = [first]
    pre = first[:3]
    for p in parts[1:]:
        if p.startswith("Z"):
            out.append(norm_part(p))
        elif p.isdigit() and len(p) < 4:          # 'ZA-4057/73' -> ZA-4073
            out.append(first[: len(first) - len(p)] + p)
        else:
            out.append(norm_part(pre + p))
    return out


PRICE_RE = re.compile(r"\(\s*list\s*price[^)]*\)?|\bM\.?R\.?P\.?|(?<![\d.])(?:\d{1,3}(?:,\d{3})+|\d{2,})\.\d{2}(?![\d])|[`\u20b9]", re.I)


def strip_prices(s: str) -> str:
    return clean(PRICE_RE.sub(" ", s))


# --------------------------------------------------------------------------- fitment parsing

NM_PROTECT = [(re.compile(r"\bN\s*/\s*M\b", re.I), "N_M"), (re.compile(r"\bO\s*/\s*M\b", re.I), "O_M")]
SET_RE = re.compile(r"\(?\s*SET\s*OF\s*(\d+)\s*PCS?\.?\s*\)?", re.I)
YEAR_RE = re.compile(r"\b((?:19|20)\d{2})\s*(?:to|-)\s*((?:19|20)\d{2})\b", re.I)
YEAR_ON_RE = re.compile(r"\b((?:19|20)\d{2})\s*(?:on|onwards|onward|\+)\b", re.I)
NOTE_RE = re.compile(
    r"\b(PETROL|DIESEL|DSL\.?|CNG|LPG|HYBRID|\d\.\d\s?(?:L|LTR|LTRS)\b|\d\s?LTR|\d\s?L\b|N_M|O_M|T-\s?\d|BS-?\s?(?:\d|VI|IV|III)|"
    r"\d(?:ST|ND|RD|TH)\s+GEN|PAPER TYPE|PLASTIC (?:NET|CASING)|WITH CAP)\b",
    re.I,
)


YEARISH_RE = re.compile(r"^(?:from\s+|to\s+)?(?:19|20)\d{2}(?:\s*(?:on|onwards?|\+|to|-)\s*(?:(?:19|20)\d{2})?)?$", re.I)


def _is_oem_group(inner: str) -> bool:
    if YEAR_RE.search(inner):
        return False
    inner = "/".join(t for t in inner.split("/") if not YEARISH_RE.match(t.strip()))
    return any(len(re.findall(r"\d", t)) >= 4 and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 \-]{3,}", t.strip()) for t in inner.split("/"))


def extract_oem(text: str) -> tuple[str, list[str]]:
    """Pull OEM / cross-reference numbers out of parenthesised groups. Returns (text_without, numbers)."""
    nums: list[str] = []

    def repl(m: re.Match) -> str:
        inner = m.group(1)
        if _is_oem_group(inner):
            for t in inner.split("/"):
                t = clean(t)
                t = re.sub(r"^(\d{5,6}) (\d{4,6})$", r"\1\2", t)  # number split by a line wrap
                if len(re.findall(r"\d", t)) >= 3 and t.upper() not in ("PETROL", "DIESEL"):
                    nums.append(t)
            return " "
        return m.group(0)

    text = re.sub(r"\(([^()]*)\)", repl, text)
    # unclosed paren with OEM numbers at the end of the text
    m = re.search(r"\(([^()]*)$", text)
    if m and _is_oem_group(m.group(1)):
        for t in m.group(1).split("/"):
            t = clean(t)
            if len(re.findall(r"\d", t)) >= 3:
                nums.append(t)
        text = text[: m.start()]
    # bare letter+digit cross numbers outside parens (LX2046, PU8008) -- needs >=4 digits
    for m in re.finditer(r"\b([A-Z]{1,3}\s?\d{4,}[A-Z]?)\b", text):
        tok = m.group(1)
        if re.match(r"^(TO|ON|OF|UP|FROM|BS|MY|T)\s?\d", tok, re.I) or re.search(r"\s?(19|20)\d{2}$", tok):
            continue
        if not re.match(r"^(ZO|ZA|ZD|ZP|ZC|ZK|ZT)", tok) and not re.match(r"^(XUV|FZ|SZ|NS|RS|CB|KTM|LF|GT)\s?\d{1,3}$", tok):
            nums.append(clean(tok))
    seen, out = set(), []
    for n in nums:
        if n not in seen:
            seen.add(n)
            out.append(n)
    return clean(text), out


def parse_fitment(text: str, make: str | None, segment_note: str | None = None) -> tuple[list[dict], dict]:
    """Split a printed model line into structured fitment entries (best effort; raw text is kept separately)."""
    extras: dict = {}
    t = clean(text)
    t = re.sub(r"\bSUITABLE\s+FOR\s*[:\-]?", "", t, flags=re.I)
    m = SET_RE.search(t)
    if m:
        extras["pack_size"] = f"set of {m.group(1)} pcs"
        t = SET_RE.sub(" ", t)
    t = re.sub(r"\(\s*\d+\s*pcs\.?\s*\)", " ", t, flags=re.I)
    t = re.sub(r"\(\s*\d+\s*[nN]\s*\)", " ", t)
    for rx, tok in NM_PROTECT:
        t = rx.sub(tok, t)
    t, _ = extract_oem(t)
    t = t.replace("ACTIVATED CARBON", " ").replace("Activated Carbon", " ")
    entries: list[dict] = []
    for piece in re.split(r"\s*/\s*", t):
        piece = clean(piece.strip(" ,;-"))
        if not piece:
            continue
        y_from = y_to = None
        ym = YEAR_RE.search(piece)
        if ym:
            y_from, y_to = int(ym.group(1)), int(ym.group(2))
            piece = clean(YEAR_RE.sub(" ", piece))
        else:
            ym = YEAR_ON_RE.search(piece)
            if ym:
                y_from = int(ym.group(1))
                piece = clean(YEAR_ON_RE.sub(" ", piece))
        notes = []
        for nm in NOTE_RE.finditer(piece):
            tok = nm.group(0).upper().replace("_", "/")
            notes.append(clean(tok))
        model = clean(NOTE_RE.sub(" ", piece))
        model = clean(re.sub(r"\(\s*\)", " ", model)).strip(" ()-,")
        model = model.replace("(", " ").replace(")", " ")
        model = clean(model)
        if not model and not notes:
            continue
        entries.append({
            "make": make,
            "model": model or None,
            "year_from": y_from,
            "year_to": y_to,
            "note": ", ".join(dict.fromkeys(notes)) or None,
        })
    return entries, extras


# --------------------------------------------------------------------------- sections / segments

MAKE_MAP = {
    "LAND LOVER": "Land Rover",            # sic in the catalogue; corrected
    "MORRIS GARAGES-MG": "MG",
    "MINI COOPER": "Mini",
    "SSANG YONG": "SsangYong",
    "HINDUSTAN MOTORS": "Hindustan Motors",
    "ASK LYD": "Ashok Leyland",            # abbreviation printed in the catalogue
    "ASHOK LEYLAND": "Ashok Leyland",
    "MHNDR": "Mahindra",                   # abbreviation printed in the catalogue
    "SML ISUZU": "SML Isuzu",
    "BHARAT BENZ": "Bharat Benz",
    "TT": "Tata",                          # 'TT' = Tata (the tiles read "TATA TRUCKS AND BUSES MODELS"); abbreviation printed
    "CHVRLT": "Chevrolet", "DWOO": "Daewoo", "FRD": "Ford", "HM": "Hindustan Motors", "HYND": "Hyundai",
    "FRCE": "Force", "HND": "Honda", "MRTI": "Maruti", "MTSBSH": "Mitsubishi", "NSSN": "Nissan", "OPL": "Opel",
    "RENLT": "Renault", "SKD": "Skoda", "SNLK": "Sonalika", "TYT": "Toyota", "VW": "Volkswagen", "MHNDR": "Mahindra",
    "JCB EARTH MOVERS": "JCB",
    "BYD": "BYD",
    "BMW": "BMW",
    "JCB": "JCB",
    "KIA": "Kia",
}

NONCAR_HEADERS = [
    (re.compile(r"TWO-?\s?WHEELERS?", re.I), "2w"),
    (re.compile(r"TRACTORS?", re.I), "tractor"),
    (re.compile(r"TRUCKS?\b|\bBUSES\b|EARTH\s*MOVERS", re.I), "cv"),
]
LCV_RE = re.compile(r"\b(ACE|DOST|PARTNER|MAXX|MAXIMO|PICK ?-?UP|TRAX|TRAVELLER|SUPER CARRY|INTRA|GIO|SUPRO|JEETO|IRIS|MAGIC|D-?MAX|LCV|MITR)\b", re.I)
TRUCK_RE = re.compile(r"\b(TRUCKS?|BUSES|BUS|TIPPER|PRIMA|SIGNA|LPT|CUMMINS|TRACTOR|TRACTORS)\b", re.I)
THREEW_RE = re.compile(r"\b(APE|AUTO|3W|3 WHEELER|BAJAJ|RE|RE COMPACT|TVS KING|PIAGGIO|E-?RICKSHAW)\b", re.I)


def header_to_make(text: str) -> tuple[str | None, str | None]:
    """'SUITABLE FOR LAND LOVER' -> (make, header_segment). header_segment None means passenger default."""
    h = clean(re.sub(r"^SUITABLE\s+FOR\s*", "", text, flags=re.I)).strip()
    seg = None
    for rx, s in NONCAR_HEADERS:
        if rx.search(h):
            seg = s
            break
    if re.search(r"THREE\s+WHEEL|3\s*-?\s*WHEEL", h, re.I):
        return None, "3w/lcv"
    if seg in ("2w", "tractor"):
        return None, seg
    base = re.sub(r"\s*(TRUCKS AND BUSES|TRUCKS|BUSES)\s*$", "", h, flags=re.I).strip()
    if re.fullmatch(r"JCB EARTH MOVERS", base, re.I):
        base = "JCB"
    up = base.upper()
    if re.search(r"MISCELLAN", up):
        return None, seg or "tractor"
    if re.search(r"HIGH\s*-?\s*END", up):
        return None, seg
    make = MAKE_MAP.get(up) or MAKE_MAP.get(re.sub(r"\s+", " ", up)) or base.title()
    return make, seg


def decide_segment(header_seg: str | None, text: str, make: str | None) -> tuple[str, bool]:
    """Returns (segment, guessed)."""
    if header_seg in ("2w", "tractor", "cv"):
        return header_seg, False
    if header_seg == "cv-default":
        # catalogue pages printed 27-29 are the truck / bus / tractor pages
        if re.search(r"TRACTOR", text, re.I):
            return "tractor", False
        if LCV_RE.search(text) and not re.search(r"\bBUS\b|TRUCK", text, re.I):
            return "lcv", True
        return "cv", False
    if header_seg == "3w/lcv":
        if THREEW_RE.search(text):
            return "3w", True
        return "lcv", True
    if TRUCK_RE.search(text):
        return ("tractor" if re.search(r"TRACTOR", text, re.I) else "cv"), True
    if make in ("Ashok Leyland",) and LCV_RE.search(text):
        return "lcv", True
    if LCV_RE.search(text) and make in ("Tata", "Mahindra", "Force", "Ashok Leyland", "SML Isuzu", "Isuzu", None):
        return "lcv", True
    return "car", False


# --------------------------------------------------------------------------- records

def label_to_type(label: str) -> tuple[str, dict]:
    """Printed tile label -> (product_type, specs)."""
    l = clean(label).lower()
    specs: dict = {}
    if "kit" in l:
        specs["kit_type"] = "service kit" if "service" in l else "filter kit"
        return "kit", specs
    if l.startswith("diesel"):
        specs["fuel_type"] = "diesel"
        return "fuel filter", specs
    if l.startswith("petrol"):
        specs["fuel_type"] = "petrol"
        return "fuel filter", specs
    if l.startswith("oil filter tray"):
        specs["pack"] = clean(label)
        return "oil filter", specs
    if "oil cooler cap" in l:
        return "oil cooler cap", specs
    if "oil filter cap" in l:
        return "oil filter cap", specs
    if "oil filter steering" in l:
        return "oil filter (steering)", specs
    if "universal air" in l or "purifier" in l:
        return "cabin air purifier filter", specs
    if "transmission" in l:
        return "transmission filter", specs
    if l.startswith("cng"):
        return "cng filter", specs
    if l.startswith("foam"):
        return "foam filter", specs
    for k in ("oil filter", "air filter", "cabin filter"):
        if l.startswith(k):
            return k, specs
    return l, specs


def new_record(source: str, ref: str, part: str, product_type: str, name_raw: str, **kw) -> dict:
    rec = {
        "source": source,
        "source_ref": ref,
        "source_type": "pdf",
        "brand": "ZIP",
        "product_type": product_type,
        "name_raw": name_raw,
        "part_number": part,
        "alt_part_numbers": [],
        "specs": {},
        "fitment": [],
        "fitment_raw": [],
        "fits_all_cars": False,
        "vehicle_segment": "unknown",
        "description_raw": None,
        "image_urls": [],
        "image_files": [],
        "confidence": "high",
        "notes": None,
    }
    rec.update(kw)
    return rec


def merge_record(a: dict, b: dict) -> dict:
    """Merge b (same part number, another occurrence) into a."""
    for n in b["alt_part_numbers"]:
        if n not in a["alt_part_numbers"]:
            a["alt_part_numbers"].append(n)
    for f in b["fitment_raw"]:
        if f not in a["fitment_raw"]:
            a["fitment_raw"].append(f)
    for f in b["fitment"]:
        if f not in a["fitment"]:
            a["fitment"].append(f)
    for k, v in b["specs"].items():
        a["specs"].setdefault(k, v)
    if b["source_ref"] not in a["source_ref"].split("; "):
        a["source_ref"] += "; " + b["source_ref"]
    if not a["description_raw"]:
        a["description_raw"] = b["description_raw"]
    if a["vehicle_segment"] != b["vehicle_segment"] and b["vehicle_segment"] != "unknown":
        segs = a.setdefault("_segs", {a["vehicle_segment"]})
        segs.add(b["vehicle_segment"])
    a["image_files"] = list(dict.fromkeys(a["image_files"] + b["image_files"]))
    rank = {"high": 3, "medium": 2, "low": 1}
    if rank[b["confidence"]] < rank[a["confidence"]]:
        a["confidence"] = b["confidence"]
    return a


def finalize(rec: dict) -> dict:
    segs = rec.pop("_segs", None)
    if segs and len(segs) > 1:
        order = ["car", "suv", "lcv", "cv", "tractor", "3w", "2w", "unknown"]
        rec["vehicle_segment"] = sorted(segs, key=order.index)[0]
        extra = "appears under several vehicle segments: " + ", ".join(sorted(segs))
        rec["notes"] = (rec["notes"] + "; " if rec["notes"] else "") + extra
    return rec


def write_jsonl(path: Path, recs: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as fh:
        for r in recs:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")


# --------------------------------------------------------------------------- tile page parser

LABEL_RE = re.compile(
    r"^(oil filter|air filter|diesel filter|petrol filter|cabin filter|foam filter|transmission filter|cng filter|"
    r"oil cooler cap|oil filter cap|service kit|filter kit|universal air|purifier filter|fuel filter)\b",
    re.I,
)
DIM_RE = re.compile(r"^\d{2,3}\s?x\s?\d{1,3}\s?x\s?\d{2,3}$", re.I)


def page_lines(page) -> list[dict]:
    out = []
    for b in page.get_text("dict")["blocks"]:
        if b["type"]:
            continue
        for l in b["lines"]:
            spans = [s for s in l["spans"] if s["text"].strip()]
            if not spans:
                continue
            txt = "".join(s["text"] for s in l["spans"])
            s0 = spans[0]
            x0, y0, x1, y1 = l["bbox"]
            out.append({"x0": x0, "y0": y0, "x1": x1, "y1": y1, "cx": (x0 + x1) / 2, "text": clean(txt),
                        "size": s0["size"], "color": s0["color"], "font": s0["font"]})
    return out


def is_part_line(l: dict) -> bool:
    return l["color"] == 0xFFFFFF and bool(PART_LINE_RE.match(l["text"].replace(" ", "")))


def find_headers(lines: list[dict]) -> list[dict]:
    hs = []
    cand = [l for l in lines if l["size"] > 11.5 and "Geometric" in l["font"]]
    cand.sort(key=lambda l: (l["y0"], l["x0"]))
    used = set()
    for i, l in enumerate(cand):
        if i in used:
            continue
        if not re.match(r"^SUITABLE\s+FOR", l["text"], re.I):
            continue
        text = l["text"]
        y1 = l["y1"]
        x0, x1 = l["x0"], l["x1"]
        for j, m in enumerate(cand):
            if j in used or j == i:
                continue
            if 0 < m["y0"] - l["y0"] < 26 and not re.match(r"^SUITABLE\s+FOR", m["text"], re.I) and abs(m["cx"] - l["cx"]) < 140:
                text += " " + m["text"]
                y1 = max(y1, m["y1"])
                x0, x1 = min(x0, m["x0"]), max(x1, m["x1"])
                used.add(j)
        hs.append({"text": clean(text), "y0": l["y0"], "y1": y1, "cx": (x0 + x1) / 2})
    return hs


def parse_tile_page(page, prev_header: dict | None, col_half: float = 70.0):
    """Returns (tiles, headers). tiles: list of dicts with part(s), label, desc lines, dims, header."""
    lines = page_lines(page)
    headers = find_headers(lines)
    parts = [l for l in lines if is_part_line(l)]
    dims = [l for l in lines if DIM_RE.match(l["text"]) and l["size"] < 7]
    tiles = []
    for p in parts:
        col = [l for l in lines if abs(l["cx"] - p["cx"]) <= col_half and l is not p]
        labels = [l for l in col if l["y1"] <= p["y0"] + 1 and (l["size"] >= 9.5 or (l["size"] >= 7.7 and "Bold" in l["font"])) and l["color"] != 0xFFFFFF
                  and "Geometric" not in l["font"] and LABEL_RE.match(l["text"]) and p["y0"] - l["y0"] < 150]
        label = max(labels, key=lambda l: l["y0"]) if labels else None
        label_lines = [label] if label else []
        # two-line labels ("UNIVERSAL AIR" / "PURIFIER FILTER")
        if label:
            for l in col:
                if l is not label and 0 < l["y0"] - label["y0"] < 14 and LABEL_RE.match(l["text"]) and (l["size"] >= 9.5 or "Bold" in l["font"]) and l["y1"] <= p["y0"]:
                    label_lines.append(l)
        top = label["y0"] if label else p["y0"] - 60
        desc, carbon = [], False
        for l in sorted(col, key=lambda l: (l["y0"], l["x0"])):
            if l in label_lines or l["color"] == 0xFFFFFF or DIM_RE.match(l["text"]) or "Geometric" in l["font"]:
                continue
            if re.match(r"^ACTIVATED\s+CARBON$", l["text"], re.I) and top - 2 <= l["y0"] <= p["y1"] + 16:
                carbon = True
                continue
            if top - 1 < l["y0"] < p["y0"] - 1 and l["size"] < 12 and l["y0"] < 760:
                desc.append(l)
        dim = None
        for d in dims:
            if p["cx"] - 100 <= d["x0"] + 70 <= p["cx"] + 28 and -6 <= d["y0"] - p["y0"] <= 16 and d["x0"] < p["x0"]:
                dim = d["text"]
        # headers above this tile
        hcand = [h for h in headers if h["y1"] <= p["y0"]]
        hdr = prev_header
        if hcand:
            ymax = max(h["y0"] for h in hcand)
            group = [h for h in hcand if abs(h["y0"] - ymax) < 14]
            hdr = min(group, key=lambda h: abs(h["cx"] - p["cx"]))
        tiles.append({
            "part_text": p["text"], "pbox": (p["x0"], p["y0"], p["x1"], p["y1"]),
            "label": clean(" ".join(l["text"] for l in label_lines)) if label_lines else None,
            "label_y": label["y0"] if label else None,
            "desc_lines": [l["text"] for l in desc], "desc_min_x0": min([l["x0"] for l in desc + label_lines + [p]]),
            "carbon": carbon, "dim": dim, "header": hdr,
        })
    last_hdr = None
    if headers:
        ymax = max(h["y0"] for h in headers)
        last_hdr = max((h for h in headers if abs(h["y0"] - ymax) < 14), key=lambda h: h["cx"])
    return tiles, last_hdr


def build_tile_record(source: str, ref: str, tile: dict, part: str, page_no: int, truck_pages: range = range(0)) -> dict:
    label = tile["label"] or ""
    ptype, specs = label_to_type(label) if label else (PREFIX_TYPE.get(part[:2], "unknown"), {})
    if not label and part[:2] == "ZD":
        specs["fuel_type"] = "diesel"
    if not label and part[:2] == "ZP":
        specs["fuel_type"] = "petrol"
    desc = clean(" ".join(tile["desc_lines"]))
    hdr = tile["header"]
    make, hseg = header_to_make(hdr["text"]) if hdr else (None, None)
    if tile["carbon"] or part.endswith("C") and ptype == "cabin filter" and False:
        specs["media"] = "activated carbon"
    if make:
        specs["make_basis"] = "make taken from the catalogue section heading (a part can list models of other makes)"
    if tile["dim"]:
        specs["dimensions_mm"] = tile["dim"].replace(" ", "")
    notes = []
    alt: list[str] = []
    fitment: list[dict] = []
    fitraw: list[str] = []
    descr_raw = None
    if ptype == "kit":
        contents = []
        for m in re.finditer(r"(Z[A-Z])\s*-?\s*(\d{4}[A-Z]?)\s*\(?\s*(\d+)?\s*[nNiI]?\s*\)?", desc):
            code = f"{m.group(1)}-{m.group(2)}"
            if code == part:
                continue
            qty = None
            qm = re.match(r"\s*\(?\s*(\d)\s*[nNiI]\s*\)", desc[m.start() + len(m.group(1)) + len(m.group(2)) + 1:])
            if qm:
                qty = int(qm.group(1))
            contents.append(f"{code} x{qty}" if qty else code)
        contents = list(dict.fromkeys(contents))
        if contents:
            specs["kit_contents"] = contents
        pm = re.search(r"\((\d+)\s*pcs\.?\)", desc, re.I)
        if pm:
            specs["pieces_in_kit"] = int(pm.group(1))
        descr_raw = desc or None
        sm = re.search(r"SUITABLE\s+FOR\s*[:\-]?\s*(.*)$", desc, re.I)
        if sm:
            fitraw = [clean(sm.group(1))]
            fitment, ex = parse_fitment(sm.group(1), make)
            ex.pop("pack_size", None)
    else:
        if desc:
            fitraw = [desc]
            txt_wo, alt = extract_oem(desc)
            fitment, ex = parse_fitment(desc, make)
            specs.update({k: v for k, v in ex.items() if k not in specs})
    if tile["carbon"]:
        specs["media"] = "activated carbon"
    seg_text = " ".join([desc, label, hdr["text"] if hdr else ""])
    seg, guessed = decide_segment("cv-default" if (hseg is None and page_no in truck_pages and make) else hseg, seg_text, make)
    conf = "high"
    if not label:
        conf = "medium"
        notes.append("tile label (filter type) not found; type taken from part-number prefix")
    if not desc and ptype != "kit":
        conf = "low" if not fitraw else conf
        notes.append("no fitment text printed/located for this part")
    if guessed:
        notes.append(f"vehicle_segment guessed from keywords in section/description: {seg}")
        if conf == "high":
            conf = "medium"
    if make and hdr:
        raw_make = clean(re.sub(r"^SUITABLE\s+FOR\s*", "", hdr["text"], flags=re.I))
        if raw_make.upper() != make.upper() and make:
            notes.append(f"make '{make}' normalised from section heading '{raw_make}'")
    name = clean(f"{label} {part}") if label else part
    rec = new_record(source, ref, part, ptype, name, alt_part_numbers=alt, specs=specs, fitment=fitment,
                     fitment_raw=fitraw, vehicle_segment=seg, description_raw=descr_raw, confidence=conf,
                     notes="; ".join(notes) or None)
    return rec


# --------------------------------------------------------------------------- tile photos

def _thumb(doc, xref):
    """16x16 grayscale fingerprint of an embedded image (alpha composited on white), or None."""
    from PIL import Image
    import io
    try:
        pix = pymupdf.Pixmap(doc, xref)
        if pix.alpha or pix.colorspace is None or pix.colorspace.n != 3:
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
    except Exception:
        return None
    return list(img.convert("L").resize((16, 16)).getdata())


def crop_tile_images(pdf_path: Path, tiles_by_page: dict[int, list[tuple[dict, list[str]]]], outdir: Path,
                     dpi: int = 300, skip_existing: bool = False,
                     placeholder_ref: str | None = None) -> dict[str, str]:
    """Render the product photo of each tile (text removed) to outdir/<part>.png.

    The tile cell is the smallest grey background rectangle that contains the part-number box; the photo is the
    part of the cell left of the tile's text. Tiles showing the printed 'NO IMAGE AVAILABLE' placeholder
    (recognised by fingerprint against the tile of `placeholder_ref`) or an empty crop are skipped.
    Returns {part_number: path relative to catalogue/}.
    """
    from PIL import Image
    import io

    outdir.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(str(pdf_path))
    pending: list[tuple[list[str], object, list | None]] = []
    for pno, items in sorted(tiles_by_page.items()):
        page = doc[pno - 1]
        cells = [pymupdf.Rect(i["bbox"]) for i in page.get_image_info() if 90 <= i["bbox"][2] - i["bbox"][0] <= 160 and 45 <= i["bbox"][3] - i["bbox"][1] <= 110]
        infos = [(pymupdf.Rect(i["bbox"]), i["xref"]) for i in page.get_image_info(xrefs=True) if i["xref"]]
        words = page.get_text("words")
        for w in words:
            page.add_redact_annot(pymupdf.Rect(w[:4]))
        page.apply_redactions(images=0, graphics=0)
        for tile, parts in items:
            px0, py0, px1, py1 = tile["pbox"]
            c = pymupdf.Point((px0 + px1) / 2, (py0 + py1) / 2)
            cand = [r for r in cells if r.contains(c)]
            if not cand:
                continue
            cell = min(cand, key=lambda r: r.get_area())
            x1 = min(cell.x1, tile["desc_min_x0"] - 9)
            clip = pymupdf.Rect(cell.x0 + 1, cell.y0 + 1, x1, cell.y1 - 1)
            if clip.width < 22 or clip.height < 30:
                continue
            inside = [(r, xr) for r, xr in infos if clip.intersects(r) and 12 < r.width < cell.width - 5 and 12 < r.height < cell.height + 20 and r != cell]
            if not inside:      # the 'NO IMAGE AVAILABLE' placeholder is vector art: no raster photo in the tile
                continue
            thumb = None
            pix = page.get_pixmap(dpi=dpi, clip=clip)
            img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
            lo, hi = img.convert("L").getextrema()
            sat = max(img.resize((16, 16)).convert("HSV").getchannel(1).getextrema())
            if hi - lo < 40 and sat < 60:
                continue
            pending.append((parts, img, thumb))
    ref = next((t for parts, _, t in pending if placeholder_ref in parts and t), None) if placeholder_ref else None

    def is_placeholder(t):
        return bool(ref and t and sum(abs(a - b) for a, b in zip(ref, t)) / (255 * len(ref)) < 0.04)

    done: dict[str, str] = {}
    for parts, img, thumb in pending:
        if is_placeholder(thumb):
            continue
        for part in parts:
            if part in done:
                continue
            dest = outdir / f"{part}.png"
            if not (skip_existing and dest.exists()):
                img.save(dest, optimize=True)
            try:
                done[part] = str(dest.relative_to(ROOT))
            except ValueError:
                done[part] = str(dest)
    return done
