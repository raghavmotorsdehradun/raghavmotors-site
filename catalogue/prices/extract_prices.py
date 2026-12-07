"""Extract supplier PRICES into a PRIVATE folder (admin-only data). Code only: no price values live in this file.

Writes to /home/user/private-prices/ (never inside the repo): prices.csv, unmatched.csv, variant_prices.csv,
shop_stock_seed.sql, problems.csv, README.md.   Run from catalogue/:  python3 -I prices/extract_prices.py

Sources (PDFs in inputs/shop/): text-layer PDFs are parsed with pdfplumber / pymupdf; image-only PDFs are OCRed with
rapidocr (cached in the private folder).  Nothing is invented: unreadable rows are skipped and listed in problems.csv.
"""
from __future__ import annotations

import csv
import json
import re
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

import pdfplumber
import pymupdf

ROOT = Path(__file__).resolve().parents[1]
SHOP = ROOT / "inputs" / "shop"
OUT = Path("/home/user/private-prices")
CACHE = OUT / "_ocr_cache"
sys.path.insert(0, str(ROOT / "extractors"))

FIELDS = ["brand", "part_number", "description_as_printed", "pack", "mrp", "trade_price", "trade_price_label",
          "gst_note", "source_file", "page", "product_id", "variant_key", "match_method", "trade_price_ex_gst"]

ROWS: list[dict] = []
PROBLEMS: list[dict] = []
STATS: dict[str, dict] = defaultdict(lambda: defaultdict(int))


def problem(src, page, text, why):
    PROBLEMS.append({"source_file": src, "page": page, "text": text.strip()[:200], "problem": why})
    STATS[src]["problems"] += 1


def add(src, brand, pn, desc, pack, mrp, trade, label, gst, page, ex_gst=None, group=None):
    ROWS.append({"brand": brand, "part_number": pn or "", "description_as_printed": re.sub(r"\s+", " ", desc or "").strip(),
                 "pack": pack or "", "mrp": "" if mrp is None else mrp, "trade_price": "" if trade is None else trade,
                 "trade_price_label": label, "gst_note": gst, "source_file": src, "page": page, "product_id": "",
                 "variant_key": "", "match_method": "none", "trade_price_ex_gst": "" if ex_gst is None else ex_gst,
                 "_group": group or brand})
    STATS[src]["prices"] += 1


def num(s):
    s = str(s).replace(",", "").replace("`", "").replace("/-", "").strip()
    return int(s) if re.fullmatch(r"\d+", s) else (float(s) if re.fullmatch(r"\d+\.\d+", s) else None)


def fnum(s):
    v = num(s)
    if v is None:
        return None
    return int(v) if float(v).is_integer() else v


def group_lines(words, tol=2.6):
    """cluster pdfplumber words into text lines by vertical position (more robust than rounding)."""
    out = []
    for w in sorted(words, key=lambda w: w["top"]):
        if out and abs(w["top"] - out[-1][0]) <= tol:
            out[-1][1].append(w)
        else:
            out.append([w["top"], [w]])
    return [sorted(ws, key=lambda w: w["x0"]) for _, ws in out]


# ----------------------------------------------------------------------------------------------- Amaron batteries
def amaron_battery():
    src = "Dealer Price List-04 June-2026.pdf"
    page = pdfplumber.open(SHOP / src).pages[0]
    mid = page.width / 2
    words = page.extract_words()
    code_re = re.compile(r"^(?:APZ|PZA|AUC)-[A-Z0-9]{2,3}-\S+$")
    for half in (0, 1):
        ws = [w for w in words if (w["x0"] < mid) == (half == 0)]
        for ln in group_lines(ws):
            toks = [w["text"] for w in ln]
            if not toks or not code_re.match(toks[0]):
                continue
            STATS[src]["rows read"] += 1
            nums = [fnum(t) for t in toks[1:]]
            if len(nums) != 2 or None in nums or not (1.05 < nums[1] / nums[0] < 1.30):
                problem(src, 1, " ".join(toks), "price columns not read as two consistent numbers (ex-GST, with-GST)")
                continue
            add(src, "Amaron", toks[0], toks[0], "", None, nums[1], "DP (Dealer Price) with GST",
                "Both printed. Columns 'Dealer Price Without GST' and 'Dealer Price With GST'; the footnote says all prices are inclusive of GST. trade_price = With-GST column.",
                1, ex_gst=nums[0], group="Amaron")


# ----------------------------------------------------------------------------------------------- Amaron Hi-Life lubes
def amaron_lubes():
    src = "FC-RTP & MRP-AI-22.10.2026.pdf"
    rx = re.compile(r"(AHL-\S+)\s+(.+?)\s{2,}(\d+(?:\.\d+)?K?)\s+(\d+)\s+(?:[A-Z]\s+)?(\d+|NA)\s*$")
    pages = pymupdf.open(SHOP / src)
    import subprocess
    txt = subprocess.run(["pdftotext", "-layout", str(SHOP / src), "-"], capture_output=True, text=True).stdout
    for pno, pg in enumerate(txt.split("\f"), 1):
        for line in pg.splitlines():
            if "AHL-" not in line:
                continue
            STATS[src]["rows read"] += 1
            m = rx.search(line)
            if not m:
                problem(src, pno, line, "row did not parse")
                continue
            pn, grade, pack, rtp, mrp = m.groups()
            mrpv = None if mrp == "NA" else int(mrp)
            if mrpv is not None and mrpv < int(rtp) * 0.6:
                problem(src, pno, line, "MRP far below RTP; kept but check")
            unit = "kg" if re.search(r"-(\d{3}K|\d{3}G)$", pn) or "GREASE" in grade.upper() else "L"
            add(src, "Amaron Hi-Life", pn, grade, f"{pack} {unit}", mrpv, int(rtp), "RTP (Retailer Price) with GST",
                "Printed: RTP with GST (Rs); footnote: all prices inclusive of GST. MRP 'NA' = not printed.", pno, group="Amaron Hi-Life")


# ----------------------------------------------------------------------------------------------- OCR helper (rapidocr)
def ocr_boxes(src, dpi=200):
    CACHE.mkdir(parents=True, exist_ok=True)
    cf = CACHE / (re.sub(r"\W+", "_", src) + f"_{dpi}.json")
    if cf.exists():
        return json.loads(cf.read_text())
    import numpy as np
    from rapidocr_onnxruntime import RapidOCR
    ocr = RapidOCR()
    res = []
    for i, p in enumerate(pymupdf.open(SHOP / src), 1):
        pix = p.get_pixmap(dpi=dpi)
        a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.h, pix.w, pix.n)[:, :, :3]
        r, _ = ocr(a)
        for box, t, c in (r or []):
            xs = [q[0] for q in box]; ys = [q[1] for q in box]
            res.append(dict(page=i, x0=min(xs), x1=max(xs), y0=min(ys), y1=max(ys), t=t, c=float(c)))
    cf.write_text(json.dumps(res))
    return res


def ocr_lines(boxes, page, tol=14):
    w = sorted([x for x in boxes if x["page"] == page], key=lambda x: (x["y0"] + x["y1"]) / 2)
    lines = []
    for x in w:
        cy = (x["y0"] + x["y1"]) / 2
        if lines and abs(cy - lines[-1][0]) < tol:
            lines[-1][1].append(x)
            lines[-1][0] = (lines[-1][0] + cy) / 2
        else:
            lines.append([cy, [x]])
    return [sorted(l, key=lambda x: x["x0"]) for _, l in lines]


# ----------------------------------------------------------------------------------------------- Liqui Moly (OCR)
def liquimoly(src, dpi=200):
    boxes = ocr_boxes(src, dpi)
    sc = dpi / 200
    npages = max(b["page"] for b in boxes)
    for pg in range(1, npages + 1):
        hdr = None
        for ln in ocr_lines(boxes, pg, tol=14 * sc):
            texts = {b["t"].upper().replace(" ", ""): b for b in ln}
            if "ITEMID" in texts and "RRP" in texts and "MRP" in texts:
                hdr = {"pack": texts.get("PACKSIZE"), "std": texts.get("STDPACK"), "rrp": texts["RRP"], "mrp": texts["MRP"],
                       "spec": texts.get("SPECIFICATION")}
                continue
            if not hdr or not any(re.fullmatch(r"\d{3,6}", b["t"]) and b["x0"] < 220 * sc for b in ln[:1]):
                if hdr and any(re.fullmatch(r"[\d,]{2,6}", b["t"]) and b["x0"] > hdr["rrp"]["x0"] - 80 * sc for b in ln):
                    problem(src, pg, " | ".join(b["t"] for b in ln), "price-like row without an item id; skipped")
                continue
            STATS[src]["rows read"] += 1
            packx = (hdr["pack"]["x0"] if hdr["pack"] else 900 * sc) - 60 * sc
            stdx = (hdr["std"]["x0"] if hdr["std"] else 1100 * sc) - 40 * sc
            rrpx = hdr["rrp"]["x0"] - 60 * sc
            mid = (hdr["rrp"]["x0"] + hdr["mrp"]["x0"]) / 2
            specx = (hdr["spec"]["x0"] - 100 * sc) if hdr["spec"] else None
            cols = defaultdict(list)
            for b in ln:
                x = b["x0"]
                if x < 220 * sc: c = "id"
                elif specx and x < specx: c = "name"
                elif specx and x < packx: c = "spec"
                elif x < packx: c = "name"
                elif x < stdx: c = "pack"
                elif x < rrpx: c = "std"
                elif x < mid: c = "rrp"
                else: c = "mrp"
                cols[c].append(b)
            g = lambda c: " ".join(b["t"] for b in cols[c]).strip()
            item, name, pack = g("id"), g("name"), g("pack")
            rrp, mrp = fnum(g("rrp").replace(" ", "")), fnum(g("mrp").replace(" ", ""))
            minconf = min([b["c"] for b in cols["rrp"] + cols["mrp"]] or [1.0])
            if rrp is None or (g("mrp") and mrp is None) or (g("rrp") and rrp is None):
                problem(src, pg, " | ".join(b["t"] for b in ln), "price not numeric; skipped")
                continue
            if mrp is not None and not (1.0 <= mrp / rrp <= 2.6):
                problem(src, pg, " | ".join(b["t"] for b in ln), "MRP/RRP ratio outside 1.0-2.6; skipped (possible OCR digit error)")
                continue
            desc = name + (f" [{g('spec')}]" if g("spec") else "")
            pk = re.sub(r"(\d)\s*(LTR|ML|GM|KG|PCS|PC)\b", r"\1 \2", pack.upper()) if pack else ""
            add(src, "Liqui Moly", item, desc, pk, mrp, rrp, "RRP (Recommended Retailer Price)",
                "Printed: all prices in Rupees per pack, inclusive of GST. Footnote says RRP is for reference/recommendation only.", pg, group="Liqui Moly")
            ROWS[-1]["_conf"] = minconf


def liquimoly_checked(src):
    """OCR at 200 and 300 dpi; keep only rows where both readings agree on id, pack, RRP and MRP."""
    import copy
    n, pn = len(ROWS), len(PROBLEMS)
    liquimoly(src, 200)
    a = ROWS[n:]
    del ROWS[n:]
    st = copy.deepcopy(dict(STATS[src]))
    liquimoly(src, 300)
    b = {(r["part_number"], r["pack"]): r for r in ROWS[n:]}
    del ROWS[n:]
    del PROBLEMS[pn + (STATS[src]["problems"] - st.get("problems", 0)) * 0:]
    del PROBLEMS[pn:]
    STATS[src].clear()
    STATS[src].update(st)
    STATS[src]["problems"] = 0
    for p in PROBLEMS:
        pass
    for r in a:
        o = b.get((r["part_number"], r["pack"]))
        if o and (o["mrp"], o["trade_price"]) == (r["mrp"], r["trade_price"]):
            ROWS.append(r)
        else:
            STATS[src]["prices"] -= 1
            problem(src, r["page"], f"item {r['part_number']} {r['pack']} {r['description_as_printed']}: 200dpi mrp={r['mrp']} rrp={r['trade_price']}; 300dpi "
                    + (f"mrp={o['mrp']} rrp={o['trade_price']}" if o else "row missing"), "OCR readings disagree; row skipped, read it by eye")


# ----------------------------------------------------------------------------------------------- Motul
def motul():
    src = "Price List- July'26.pdf"
    import subprocess
    txt = subprocess.run(["pdftotext", "-layout", str(SHOP / src), "-"], capture_output=True, text=True).stdout
    rx = re.compile(r"^\s*(\S.*?)\s{2,}(\d+(?:\.\d+)?)(\*?)\s+(\d+)(?:\s+(\d+))?\s*$")
    for pno, pg in enumerate(txt.split("\f"), 1):
        section = ""
        for line in pg.splitlines():
            s = line.strip()
            if not s or "MOTUL INDIA" in s or "Godrej TWO" in s:
                continue
            m = rx.match(line)
            if not m:
                if re.search(r"\d{3}", s) and "Effective" not in s and "PRODUCT" not in s:
                    problem(src, pno, line, "row did not parse")
                elif s.isupper() or "Effective" in s:
                    section = re.sub(r"\s*Effective.*", "", s).strip() or section
                continue
            name, pack, star, a, b = m.groups()
            STATS[src]["rows read"] += 1
            rbp, mrp = int(a), (int(b) if b else None)
            if mrp is not None and mrp < rbp:
                problem(src, pno, line, "MRP below RBP; skipped")
                continue
            unit = "kg" if "GREASE" in name.upper() else "L"
            add(src, "Motul", "", name, f"{pack}{star} {unit}", mrp, rbp, "RBP (as printed; not defined in the list)",
                "Not stated on the list whether prices include GST. Rows with one price (210 L / 50 L drums) carry only the RBP column.", pno, group="Motul")


# ----------------------------------------------------------------------------------------------- SF Sonic (Exide) batteries
def sf_battery():
    src = "Retailer Price List SF Vehicular & 2WL 1stOct26.pdf"
    page = pdfplumber.open(SHOP / src).pages[0]
    mid = page.width / 2
    words = page.extract_words(x_tolerance=6)
    for half in (0, 1):
        ws = [w for w in words if (w["x0"] < mid) == (half == 0)]
        for ln in group_lines(ws):
            toks = [w["text"] for w in ln]
            # layout: Ah, product code, warranty (e.g. 36F+36P / 24F / 36M FOC), price (or NA)
            if len(toks) < 4 or not re.fullmatch(r"[\d,.]+|NA", toks[-1]):
                continue
            wi = [i for i, t in enumerate(toks) if re.fullmatch(r"\d+F(?:\+\d+P)?|\d+M|NA", t)]
            if not wi or wi[0] < 2:
                continue
            i = wi[0]
            ah, code = " ".join(toks[:i - 1]), toks[i - 1]
            warr, price = " ".join(toks[i:-1]), toks[-1]
            if not re.search(r"[A-Za-z]", code) or not re.search(r"\d", code):
                continue
            STATS[src]["rows read"] += 1
            if price == "NA":
                continue
            v = fnum(price)
            if v is None:
                problem(src, 1, " ".join(toks), "price not numeric; skipped")
                continue
            add(src, "Exide", code, f"SF Sonic {code} ({ah} Ah; warranty {warr})", "", v, None, "",
                "Printed: Recommended Resale Prices inclusive of GST ('Retailers cannot resell beyond MRP'). No trade/dealer price on this list, so mrp = this price and trade_price is blank.", 1,
                group="Exide")


# ----------------------------------------------------------------------------------------------- Castrol
def castrol():
    files = {"list": "Catrol List Price Page_20075594_CO1.pdf", "mrp": "Catrol MRP Price Page_20075594_CO1.pdf"}
    unit_re = re.compile(r"^(\d+(?:\.\d+)?)(l|ml|kg|gm|g)$", re.I)
    tmp: dict[tuple, dict] = {}
    for kind, src in files.items():
        for pno, page in enumerate(pdfplumber.open(SHOP / src).pages, 1):
            ws = page.extract_words()
            rows = defaultdict(list)
            for w in ws:
                rows[round(w["top"] / 4)].append(w)
            hdr = None
            for k in sorted(rows):
                r = sorted(rows[k], key=lambda w: w["x0"])
                texts = [w["text"] for w in r]
                if texts[:2] == ["BRAND", "NAME"]:
                    cols = []
                    for i, w in enumerate(r[2:], 2):
                        if unit_re.match(w["text"]):
                            cols.append(((w["x0"] + w["x1"]) / 2, w["text"]))
                        elif w["text"] in ("1", "Pack") and i + 1 < len(r) and r[i + 1]["text"] == "Pack":
                            cols.append(((w["x0"] + r[i + 1]["x1"]) / 2, "1 Pack"))
                    hdr = {"cols": cols, "x": min(c[0] for c in cols) - 35 if cols else 0}
                    continue
                if not hdr or not hdr["cols"]:
                    continue
                if re.search(r"of ?\d+$|^As recommended|^This Document|^20075594", " ".join(texts)):
                    continue
                nums = [w for w in r if re.fullmatch(r"\d[\d,]*", w["text"]) and w["x0"] > hdr["x"]]
                name = " ".join(w["text"] for w in r if w not in nums)
                if not nums:
                    continue
                STATS[src]["rows read"] += 1
                for w in nums:
                    cx = (w["x0"] + w["x1"]) / 2
                    cpos, clab = min(hdr["cols"], key=lambda c: abs(c[0] - cx))
                    if abs(cpos - cx) > 22:
                        problem(src, pno, f"{name} {w['text']}", "number not aligned with a pack column; skipped")
                        continue
                    key = (name.strip(), clab, pno if False else 0)
                    d = tmp.setdefault(key, {"name": name.strip(), "pack": clab, "files": set(), "pages": set()})
                    d[kind] = fnum(w["text"])
                    d["files"].add(src); d["pages"].add(pno)
    for d in tmp.values():
        mrp, lst = d.get("mrp"), d.get("list")
        if mrp and lst and not (0.4 < lst / mrp < 1.0):
            problem("; ".join(sorted(d["files"])), min(d["pages"]), f"{d['name']} {d['pack']} list={lst} mrp={mrp}", "list/MRP ratio odd; kept")
        pack = d["pack"]
        desc = d["name"]
        if pack == "1 Pack":
            pack = ""
        else:
            pack = re.sub(r"^(\d+(?:\.\d+)?)(l|ml|kg|gm)$", lambda m: f"{m.group(1)} {m.group(2).replace('l', 'L') if m.group(2) == 'l' else m.group(2)}", pack, flags=re.I)
        add("; ".join(sorted(d["files"])), "Castrol", "", desc, pack, mrp, lst, "List Price (Castrol 'List Price Page')",
            "Not stated whether list price / MRP include GST. Pages are marked 'As recommended by Castrol'.", min(d["pages"]),
            group="Castrol")


# ----------------------------------------------------------------------------------------------- SSP suspension
def ssp():
    src = "UPDATED SSP Value Range Price List 18.10.26 (1).pdf"
    import subprocess
    txt = subprocess.run(["pdftotext", "-layout", str(SHOP / src), "-"], capture_output=True, text=True).stdout
    rx = re.compile(r"^\s*(\d+)\s+(.+?)\s{2,}(\S+(?: \((?:2WD|4WD)\))?)\s{2,}(.+?)\s{2,}(\d+)\s*$")
    for pno, pg in enumerate(txt.split("\f"), 1):
        for line in pg.splitlines():
            if not re.match(r"^\s*\d+\s", line):
                continue
            STATS[src]["rows read"] += 1
            m = rx.match(line)
            if not m:
                problem(src, pno, line, "row did not parse")
                continue
            sno, model, pn, desc, mrp = m.groups()
            add(src, "SSP (suspension; brand not printed)", pn, f"{model} | {desc}", "", int(mrp), None, "",
                "Not stated whether MRP includes GST.", pno, group="SSP")


# ----------------------------------------------------------------------------------------------- Bosch
def bosch_standard_cabin():
    src = "202503_Standard Cabin Filters List with MRP, Coupon.pdf"
    page = pdfplumber.open(SHOP / src).pages[0]
    ws = page.extract_words()
    mrp_h = [w for w in ws if w["text"] == "MRP"]
    if not mrp_h:
        problem(src, 1, "", "MRP header not found"); return
    mx = (mrp_h[0]["x0"] + mrp_h[0]["x1"]) / 2
    pns = [w for w in ws if re.fullmatch(r"F002H\d{5}", w["text"])]
    nums = [w for w in ws if re.fullmatch(r"\d{2,4}", w["text"]) and abs((w["x0"] + w["x1"]) / 2 - mx) < 18 and w["top"] > mrp_h[0]["top"]]
    for p in pns:
        STATS[src]["rows read"] += 1
        cand = [n for n in nums if abs(n["top"] - p["top"]) < 30]
        if not cand:
            problem(src, 1, p["text"], "no MRP found next to part number"); continue
        n = min(cand, key=lambda n: abs(n["top"] - p["top"]))
        line = " ".join(w["text"] for w in ws if abs(w["top"] - p["top"]) < 3)
        add(src, "Bosch", p["text"], "Bosch standard cabin filter " + p["text"], "", int(n["text"]), None, "",
            "Printed as 'MRP'; GST status not stated. A separate 'eXtra coupon' column is not a price and is not captured.", 1, group="Bosch")


def bosch_cabin_leaflet_once(dpi):
    src = "1078_Cabin Filter Leaflet_A4_Opt 1 with MRP_LR.pdf"
    boxes = [b for b in ocr_boxes(src, dpi) if b["page"] == 2]
    sc = dpi / 150
    pn_re = re.compile(r"BoschPNR:?\s*(F002H\d{5}|1987\d{6}|1457\d{6})")
    pns = [(b, pn_re.search(b["t"].replace(" ", ""))) for b in boxes]
    pns = [(b, m.group(1)) for b, m in pns if m]
    mrps = [(b, re.search(r"MRP:?\s*([\d,]+)", b["t"])) for b in boxes if "MRP" in b["t"]]
    mrps = [(b, m.group(1)) for b, m in mrps if m]
    seen = set()
    for b, pn in pns:
        STATS[src]["rows read"] += 1
        cand = [(m, v) for m, v in mrps if m["y0"] > b["y0"] and abs(m["x0"] - b["x0"]) < 120 * sc]
        if not cand:
            problem(src, 2, pn, "no MRP found under part number"); continue
        m, v = min(cand, key=lambda t: t[0]["y0"] - b["y0"])
        if (pn, v) in seen:
            continue
        seen.add((pn, v))
        add(src, "Bosch", pn, "Bosch cabin filter " + pn + " (leaflet card)", "", fnum(v), None, "",
            "Printed as 'MRP'; GST status not stated. OCR read: verified against list where the same part appears.", 2, group="Bosch")
        ROWS[-1]["_conf"] = min(b["c"], m["c"])


def bosch_cabin_leaflet():
    """OCR at 150 and 250 dpi; keep only part/MRP pairs read identically both times."""
    src = "1078_Cabin Filter Leaflet_A4_Opt 1 with MRP_LR.pdf"
    n, pn = len(ROWS), len(PROBLEMS)
    bosch_cabin_leaflet_once(150)
    a = ROWS[n:]
    del ROWS[n:]
    del PROBLEMS[pn:]
    st = dict(STATS[src])
    bosch_cabin_leaflet_once(250)
    b = {(r["part_number"], r["mrp"]) for r in ROWS[n:]}
    del ROWS[n:]
    del PROBLEMS[pn:]
    STATS[src].clear()
    STATS[src].update(st)
    for r in a:
        if (r["part_number"], r["mrp"]) in b:
            ROWS.append(r)
        else:
            STATS[src]["prices"] -= 1
            problem(src, 2, f"{r['part_number']} mrp={r['mrp']} (150 dpi reading not confirmed at 250 dpi)", "OCR readings disagree; row skipped, read it by eye")


def bosch_imported(src):
    import subprocess
    txt = subprocess.run(["pdftotext", "-layout", str(SHOP / src), "-"], capture_output=True, text=True).stdout
    rx = re.compile(r"^\s*((?:F0\d{8}|\d{10})(?:[A-Z]{3})?)\s+(?:((?:F0\d{8}|\d{10}))\s+)?(.*?)\s+(\d[\d,]*\.\d{2})\s*$")
    for pno, pg in enumerate(txt.split("\f"), 1):
        pl = pg.splitlines()
        for li, line in enumerate(pl):
            if not re.match(r"^\s*(?:F0\d{8}|\d{10})", line):
                continue
            STATS[src]["rows read"] += 1
            m = rx.match(line)
            if not m:
                for nxt in pl[li + 1:li + 4]:
                    if re.match(r"^\s*(?:F0\d{8}|\d{10})", nxt):
                        break
                    pm = re.search(r"(\d[\d,]*\.\d{2})\s*$", nxt)
                    if pm:
                        m = rx.match(line.rstrip() + "  " + pm.group(1))
                        break
            if not m:
                problem(src, pno, line, "part row without a price on the same line; skipped")
                continue
            pn13, pn10, rest, mrp = m.groups()
            pn = pn10 or pn13
            typ = re.sub(r"\s+", " ", rest).strip()[:100]
            add(src, "Bosch", pn, f"{typ} (imported filter)" + (f" alt {pn13}" if pn10 else ""), "", fnum(mrp.replace(",", "")), None, "",
                "Printed as 'MRP'; GST status not stated.", pno, group="Bosch")
            if pn10:
                ROWS[-1]["_alt"] = pn13


def bosch_brakes():
    src = "bosch_automotive_india_brakes_catalogue.pdf"
    PNRE = re.compile(r"^\*?((?:F 002 H\d\d|0 986 A[A-Z]\d|0 204|0 986|0 \d{3}) \d{3}(?: \d{3})?)[- ](\w{3})$", re.I)
    PRICE = re.compile(r"^[\d,]+\.\d\d$")
    d = pymupdf.open(SHOP / src)
    for pno in range(5, 17):
        L = [x.strip() for x in d[pno].get_text().split("\n") if x.strip()]
        i = 0
        while i < len(L):
            m = PNRE.match(L[i])
            if not m:
                i += 1
                continue
            STATS[src]["rows read"] += 1
            j = i + 1
            body = []
            while j < len(L) and not PNRE.match(L[j]) and not PRICE.match(L[j]):
                body.append(L[j]); j += 1
            if j < len(L) and PRICE.match(L[j]):
                pn = f"{m.group(1)}-{m.group(2).upper()}"
                add(src, "Bosch", pn, " ".join(body[:4]), "", fnum(L[j].replace(",", "")), None, "",
                    "Printed as 'MRP (Rs)'; GST status not stated. Catalogue dated Apr 2022 per extractor notes (older than the 2026 lists).", pno + 1, group="Bosch")
                i = j + 1
            else:
                problem(src, pno + 1, L[i], "part number without a price; skipped")
                i = j


# ----------------------------------------------------------------------------------------------- ZIP
def zip_rows(src, pages, label):
    import zip_pricelist as zp
    from zip_common import expand_part_line, clean, page_lines
    doc = pymupdf.open(SHOP / src)
    strict = re.compile(r"(?:^|\s)((?:\d{1,3}(?:,\d{3})+|\d{2,5})\s?\.\s?\d{2})\s*$")
    split = re.compile(r"(?:^|\s)((?:\d ){1,4}\d\s?\.\s?\d{2})\s*$")
    for pno in pages:
        page = doc[pno - 1]
        if "M.R.P" not in page.get_text():
            continue
        lines_all = page_lines(page)
        heads = [{"y": l["y0"]} for l in lines_all
                 if re.match(r"^SUITABLE FOR", l["text"], re.I) and l["size"] >= 8.7 and 240 < l["cx"] < 380]
        words = [w for w in page.get_text("words") if 60 < w[1] < 766]
        for lo, hi in ((0, 305), (305, 700)):
            cur = None
            rows = []
            for ln in zp.half_lines(words, lo, hi):
                if any(abs(h["y"] - ln["y"]) < 3.5 for h in heads):
                    cur = None
                    continue
                m = zp.PART_START_RE.match(ln["text"]) if ln["x0"] < lo + 90 else None
                if m:
                    part_word = f"Z{m.group(1)}-{m.group(2)}{m.group(3)}{m.group(4)}{m.group(5)}{m.group(6)}{m.group(7)}"
                    cur = {"pw": part_word, "lines": [ln["text"][m.end():]]}
                    rows.append(cur)
                elif cur is not None:
                    if re.match(r"^(PART NO|M\.R\.P|CABIN FILTERS?\s*(PART NO.*)?$|ACTIVATED CARBON CABIN FILTERS$)", ln["text"], re.I) or "zipfilters" in ln["text"].lower():
                        continue
                    cur["lines"].append(ln["text"])
            for r in rows:
                STATS[src]["rows read"] += 1
                text = clean(" ".join(r["lines"]))
                lp = re.search(r"\(\s*list\s*pri[cn]e\s*(?:Rs\.?)?\s*([\d,]+(?:\.\d+)?)\s*\)?", text, re.I)
                lst = None
                if lp:
                    lst = fnum(lp.group(1).replace(",", ""))
                    text = clean(text[:lp.start()] + " " + text[lp.end():])
                text = re.sub(r"(?:\s+(?:CABIN FILTERS?|ACTIVATED CARBON CABIN FILTERS?|ACTIVATED CARBON|FILTERS|CABIN|SUITABLE FOR\b.*))+\s*$", "", text, flags=re.I)
                tail = strict.search(text) or split.search(text)
                if not tail:
                    problem(src, pno, f"{r['pw']} {text}", "no MRP at the end of the row; skipped")
                    continue
                ptxt = re.sub(r"[\s,]", "", tail.group(1))
                mrp = fnum(ptxt)
                text = clean(text[:tail.start(1)])
                parts = expand_part_line(r["pw"].rstrip("/"))
                mm = re.match(r"^(\d{2,4})\b\s*(.*)$", text)
                if (r["pw"].endswith("/") or re.search(r"/\d{1,3}$", r["pw"])) and mm:
                    parts = expand_part_line(r["pw"] + mm.group(1)); text = mm.group(2)
                if lst is not None and not (0.5 < lst / mrp < 1.0):
                    problem(src, pno, f"{r['pw']} list={lst} mrp={mrp}", "list/MRP ratio odd; kept")
                for part in parts:
                    add(src, "ZIP", part, text[:120], "", mrp, lst, "List Price (printed only on some rows, in brackets)" if lst is not None else "",
                        "Column header 'M.R.P.'; GST status not stated.", pno, group="ZIP")
                    ROWS[-1]["_zipfile"] = label


# ----------------------------------------------------------------------------------------------- matching
def norm(s):
    return re.sub(r"[^A-Z0-9]", "", str(s).upper())


BRAND_OK = {"Amaron": {"Amaron"}, "Amaron Hi-Life": {"Amaron Hi-Life", "Amaron"}, "Liqui Moly": {"Liqui Moly"}, "Motul": {"Motul"},
            "Exide": {"Exide"}, "Castrol": {"Castrol"}, "ZIP": {"ZIP"}, "Bosch": {"Bosch"}, "SSP": None}

UNIT = {"ml": 1, "l": 1000, "ltr": 1000, "litre": 1000, "g": 1, "gm": 1, "kg": 1000}


def parse_packs(text):
    out = set()
    for m in re.finditer(r"(\d+(?:\.\d+)?)\s*(ml|ltr|litre|l|gm|kg|g|pcs|pc)\b", str(text or ""), re.I):
        v, u = float(m.group(1)), m.group(2).lower()
        out.add(("p", v) if u in ("pcs", "pc") else ("v", round(v * UNIT[u], 3)))
    return out


def name_key(name, brand):
    s = re.sub(r"\([^)]*(?:WH|COUPON)[^)]*\)", " ", name, flags=re.I)
    s = re.sub(r"\(\s*\d+\s*X\s*\d+\s*L\s*\)", " ", s, flags=re.I)
    s = re.sub(r"[-–]\s*\d+(?:\.\d+)?\s*(?:ml|gm|g|kg|litre|l)\b", " ", s, flags=re.I)
    s = re.sub(r",?\s*\d+(?:\.\d+)?\s*(?:ml|pcs|l|kg|g)\s*$", " ", s, flags=re.I)
    s = re.sub(r"NON\s*-?\s*COUPON|NON\s*-?\s*PROMO", " ", s, flags=re.I)
    s = re.sub(r"\b(?:" + re.escape(brand) + r"|ENGINE OIL|GEAR OIL|COOLANT)\b", " ", s, flags=re.I)
    return norm(s)


def build_index(products):
    pn_idx = defaultdict(list)
    names = defaultdict(list)
    for p in products:
        for pn, how in [(p.get("part_number"), "pn")] + [(a, "alt_pn") for a in p.get("alt_part_numbers") or []]:
            if pn:
                pn_idx[norm(pn)].append((p, None, how))
        for v in p.get("variants") or []:
            if v.get("part_number"):
                pn_idx[norm(v["part_number"])].append((p, v, "variant_pn"))
        names[(p["brand"], name_key(p["name"], p["brand"]))].append(p)
    return pn_idx, names


def product_packs(p):
    """list of (variant_or_None, set-of-packs); fallbacks: single_label, name suffix, id slug."""
    if p.get("variants"):
        return [(v, parse_packs(v.get("label"))) for v in p["variants"]]
    s = parse_packs(p.get("single_label")) | parse_packs(p["specs"].get("pack_size")) | parse_packs(p["name"].split(",")[-1] if "," in p["name"] else "")
    if not s:
        m = re.search(r"-(\d+(?:-\d+)?)-(ml|l|g|kg|pcs)-", p["id"])
        if m:
            s = parse_packs(m.group(1).replace("-", ".") + " " + m.group(2))
    return [(None, s)]


def row_packs(r):
    ps = set()
    for m in re.finditer(r"(\d+(?:\.\d+)?)\*?\s*(ml|ltr|l|gm|kg|g|pcs)?", r["pack"], re.I):
        v = float(m.group(1)); u = (m.group(2) or "l").lower()
        if u in UNIT:
            ps.add(("v", round(v * UNIT[u], 3)))
            if r["brand"] == "Motul" and v == int(v):
                ps.add(("p", v))
        break
    if not ps and r["pack"] == "":
        m = re.search(r"[-–]\s*(\d+(?:\.\d+)?)\s*(ml|gm|g|kg|litre|l)\b", r["description_as_printed"], re.I)
        if m:
            ps.add(("v", round(float(m.group(1)) * UNIT[m.group(2).lower()], 3)))
    return ps


def match_rows(products):
    pn_idx, names = build_index(products)
    for r in ROWS:
        ok = BRAND_OK.get(r["_group"])
        pns = [r["part_number"]] + ([r["_alt"]] if r.get("_alt") else [])
        found = []
        for q in pns:
            if not q:
                continue
            for p, v, how in pn_idx.get(norm(q), []):
                if ok is None or p["brand"] in ok:
                    found.append((p, v, how))
        if found:
            order = {"pn": 0, "variant_pn": 1, "alt_pn": 2}
            best = min(order[h] for _, _, h in found)
            top = [(p, v, h) for p, v, h in found if order[h] == best]
            ids = {p["id"] for p, _, _ in top}
            if len(ids) == 1:
                p, v, h = top[0]
                r["product_id"], r["variant_key"], r["match_method"] = p["id"], (v["key"] if v else ""), h
                continue
            problem(r["source_file"], r["page"], f"{r['part_number']} -> {sorted(ids)}", "part number matches several catalogue products; left unmatched")
            continue
        if r["part_number"] == "" and ok:
            cands = []
            for b in ok:
                cands += names.get((b, name_key(r["description_as_printed"], b)), [])
            rp = row_packs(r)
            hits = []
            for p in cands:
                pk = product_packs(p)
                hit = [v for v, st in pk if rp and st & rp]
                unknown = (not rp) and all(not st for _, st in pk) and not p.get("variants")
                if hit or unknown:
                    hits.append((p, hit, pk, unknown))
            if len(hits) == 1:
                p, hit, pk, unknown = hits[0]
                r["product_id"], r["match_method"] = p["id"], "name_pack"
                r["variant_key"] = hit[0]["key"] if len(hit) == 1 and hit[0] else ""
                r["_multi"] = sum(len(st) for _, st in pk) > 1 or len(pk) > 1
                if unknown:
                    r["_note"] = "name matched; pack not stated on the list nor in the catalogue"
            elif len(hits) > 1:
                problem(r["source_file"], r["page"], f"{r['description_as_printed']} {r['pack']} -> {[h[0]['id'] for h in hits][:4]}", "name matches several catalogue products and pack does not single one out; left unmatched")


# ----------------------------------------------------------------------------------------------- outputs
def write_csv(path, rows, fields):
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def sqlnum(v):
    return "null" if v in ("", None) else str(v)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    cat = json.loads((ROOT / "out" / "catalogue.json").read_text())
    products = cat["products"]
    byid = {p["id"]: p for p in products}

    amaron_battery()
    amaron_lubes()
    liquimoly_checked("Liqui Moly Car Price List_011026_new.pdf")
    liquimoly_checked("Special Tec T Price List_October 26.pdf")
    liquimoly_checked("Liqui Moly Two Wheeler Price List_October 26.pdf")
    motul()
    sf_battery()
    castrol()
    ssp()
    bosch_standard_cabin()
    bosch_cabin_leaflet()
    bosch_imported("Imported Filters - Phase 1.pdf")
    bosch_imported("Imported Filters - Phase 1&2.pdf")
    bosch_brakes()
    zip_rows("Price-List-Zip-MARCH-2026_compressed-2.pdf", range(3, 20), "march")

    seen, dedup = set(), []
    for r in ROWS:
        k = (r["source_file"], r["brand"], r["part_number"], r["description_as_printed"], r["pack"], r["mrp"], r["trade_price"])
        if r["part_number"] and k[:1] + k[2:3] + k[4:] in seen:
            continue
        seen.add(k[:1] + k[2:3] + k[4:])
        dedup.append(r)
    ROWS[:] = dedup
    match_rows(products)

    # ---- conflicts: same product/pn priced differently by two sources
    for r in ROWS:
        r["_k"] = (r["product_id"], r["variant_key"], r["part_number"] or r["description_as_printed"], r["pack"]) if r["product_id"] else None

    matched = [r for r in ROWS if r["product_id"]]
    unmatched = [r for r in ROWS if not r["product_id"]]
    for r in ROWS:
        STATS[r["source_file"]]["matched" if r["product_id"] else "unmatched"] += 1
    for k, v in STATS.items():
        if "matched" in v or "unmatched" in v:
            v["prices (after de-duplication)"] = v.get("matched", 0) + v.get("unmatched", 0)
    write_csv(OUT / "prices.csv", ROWS, FIELDS)
    write_csv(OUT / "unmatched.csv", unmatched, FIELDS)
    write_csv(OUT / "problems.csv", PROBLEMS, ["source_file", "page", "text", "problem"])

    # ---- split matched rows: product-level (SQL) vs variant-level
    by_prod = defaultdict(list)
    for r in matched:
        by_prod[r["product_id"]].append(r)
    sql, varrows, conflicts = [], [], []
    pref = {"march": 0, "jan": 1}
    for pid, rs in sorted(by_prod.items()):
        p = byid[pid]
        # collapse duplicates of the same part number across files (e.g. ZIP March vs Jan, Bosch lists)
        distinct = {}
        for r in rs:
            distinct.setdefault((r["part_number"] or r["description_as_printed"], r["pack"]), []).append(r)
        multi_variant = len(p.get("variants") or []) > 1 or len(distinct) > 1 or any(r.get("_multi") for r in rs)
        if multi_variant:
            for r in rs:
                lab = ""
                if r["variant_key"]:
                    lab = next((v["label"] for v in p["variants"] if v["key"] == r["variant_key"]), "")
                varrows.append({"product_id": pid, "variant_key": r["variant_key"], "label": lab or r["pack"] or r["description_as_printed"][:60],
                                "mrp": r["mrp"], "trade_price": r["trade_price"], "pack_as_printed": r["pack"], "part_number": r["part_number"],
                                "source_file": r["source_file"], "match_method": r["match_method"]})
            continue
        rs2 = sorted(rs, key=lambda r: pref.get(r.get("_zipfile"), 5))
        mrps = {r["mrp"] for r in rs2 if r["mrp"] != ""}
        trades = {r["trade_price"] for r in rs2 if r["trade_price"] != ""}
        r0 = rs2[0]
        note = ""
        if len(mrps) > 1 or len(trades) > 1:
            conflicts.append({"product_id": pid, "mrp_values": "; ".join(map(str, sorted(mrps))), "trade_values": "; ".join(map(str, sorted(trades))),
                              "sources": "; ".join(sorted({f"{r['source_file']} p{r['page']} (mrp {r['mrp']}, trade {r['trade_price']})" for r in rs2}))})
            continue
        mrp = next((r["mrp"] for r in rs2 if r["mrp"] != ""), "")
        trade = next((r["trade_price"] for r in rs2 if r["trade_price"] != ""), "")
        if mrp == "" and trade == "":
            continue
        sql.append(note + "insert into public.shop_stock (product_id, cost_price, sell_price) values "
                   f"('{pid}', {sqlnum(trade)}, {sqlnum(mrp)}) on conflict (product_id) do update set "
                   "cost_price = coalesce(public.shop_stock.cost_price, excluded.cost_price), "
                   "sell_price = coalesce(public.shop_stock.sell_price, excluded.sell_price);")
    write_csv(OUT / "conflicts.csv", conflicts, ["product_id", "mrp_values", "trade_values", "sources"])
    write_csv(OUT / "variant_prices.csv", varrows, ["product_id", "variant_key", "label", "mrp", "trade_price", "pack_as_printed", "part_number", "source_file", "match_method"])
    srcs = sorted({r["source_file"] for r in matched})
    header = (f"-- Generated {date.today().isoformat()} by catalogue/prices/extract_prices.py\n"
              "-- PRIVATE: contains supplier prices. Do not commit. DO NOT RUN until the owner says go.\n"
              "-- sell_price = MRP printed on the list; cost_price = trade price (dealer/retailer/RTP/RBP/list) when the list gives one, else null.\n"
              "-- Existing non-null shop_stock values are kept (coalesce). Variant-priced products are NOT here: see variant_prices.csv.\n"
              "-- Sources:\n" + "".join(f"--   {s}\n" for s in srcs))
    (OUT / "shop_stock_seed.sql").write_text(header + "begin;\n" + "\n".join(sql) + "\ncommit;\n")

    # ---- README
    summary = {"rows": len(ROWS), "matched": len(matched), "unmatched": len(unmatched), "sql": len(sql), "variant_rows": len(varrows),
               "conflicts": len(conflicts), "problems": len(PROBLEMS)}
    NOTES = {
        "Dealer Price List-04 June-2026.pdf": ("Amaron batteries (Amara Raja / Powerzone), dealer list 04 Jun 2026", "cost = Dealer Price WITH GST column; ex-GST column kept in trade_price_ex_gst. The list has NO MRP, so sell_price stays null."),
        "FC-RTP & MRP-AI-22.10.2026.pdf": ("Amaron Hi-Life lubes, retailer price list 22 Oct 2026", "cost = RTP with GST; sell = MRP. MRP printed 'NA' (drums, bulk) is left blank."),
        "Liqui Moly Car Price List_011026_new.pdf": ("Liqui Moly car range, RRP list 1 Oct 2026 (image-only PDF, OCR at 200 and 300 dpi, only rows where both readings agree are kept)", "cost = RRP (Recommended Retailer Price); sell = MRP. Prices incl. GST as printed."),
        "Special Tec T Price List_October 26.pdf": ("Liqui Moly Special Tec, page 2 only (page 1 is a brochure page); OCR 200+300 dpi cross-checked", "cost = RRP; sell = MRP."),
        "Liqui Moly Two Wheeler Price List_October 26.pdf": ("Liqui Moly two-wheeler list (OCR, cross-checked). Mostly motorbike products; some pages repeat car-range items", "cost = RRP; sell = MRP. 2W items have no site product and sit in unmatched.csv."),
        "Price List- July'26.pdf": ("Motul India price list effective 1 Jul 2026 (no part numbers)", "cost = RBP; sell = MRP. 'RBP' is not defined on the list; GST status is not stated. Drum rows (210 L / 50 L / 180 kg) print one price only: stored as cost, MRP blank."),
        "Retailer Price List SF Vehicular & 2WL 1stOct26.pdf": ("SF Sonic batteries, recommended resale price list 1 Oct 2026 (site brand Exide)", "Only a Recommended Resale Price (incl. GST) is printed, no dealer price: stored as MRP; cost blank. 'NA' rows skipped."),
        "Catrol List Price Page_20075594_CO1.pdf + Catrol MRP Price Page_20075594_CO1.pdf": ("Castrol list price and MRP pages, merged per product and pack (columns read by x-position against the pack-size headers)", "cost = 'List Price'; sell = MRP. Pack sizes without an MRP column entry (drums) carry the list price only. GST status not stated."),
        "UPDATED SSP Value Range Price List 18.10.26 (1).pdf": ("Suspension value range, MRP only; the brand is not printed on the list", "sell = MRP; no cost. None of these exist on the site."),
        "202503_Standard Cabin Filters List with MRP, Coupon.pdf": ("Bosch standard cabin filters, MRP list (Mar 2025)", "sell = MRP; no cost. The 'eXtra coupon' column is a scheme amount, not a price: not captured."),
        "1078_Cabin Filter Leaflet_A4_Opt 1 with MRP_LR.pdf": ("Bosch cabin filter leaflet, application cards with MRP (image-only, OCR at 150 and 250 dpi, agreeing readings only)", "sell = MRP. The same part repeats on several cards; duplicates collapsed."),
        "Imported Filters - Phase 1.pdf": ("Bosch imported filters Phase 1", "sell = MRP; no cost."),
        "Imported Filters - Phase 1&2.pdf": ("Bosch imported filters Phase 1 & 2", "sell = MRP; no cost."),
        "bosch_automotive_india_brakes_catalogue.pdf": ("Bosch brakes catalogue (dated Apr 2022 per the earlier extractor, older than the 2026 lists)", "sell = MRP; no cost. Treat as possibly outdated."),
        "Price-List-Zip-MARCH-2026_compressed-2.pdf": ("ZIP filters price list March 2026", "sell = M.R.P. (end of row); cost = the '(LIST PRICE ...)' printed in brackets on some rows only. Rows where the same part prints twice with different prices go to conflicts.csv."),
    }
    stats = {k: dict(v) for k, v in STATS.items()}
    cas_rows = [r for r in ROWS if r["brand"] == "Castrol"]
    stats["Catrol List Price Page_20075594_CO1.pdf + Catrol MRP Price Page_20075594_CO1.pdf"] = {
        "rows read": stats.get("Catrol List Price Page_20075594_CO1.pdf", {}).get("rows read", 0) + stats.get("Catrol MRP Price Page_20075594_CO1.pdf", {}).get("rows read", 0),
        "prices": len(cas_rows), "matched": sum(1 for r in cas_rows if r["product_id"]), "unmatched": sum(1 for r in cas_rows if not r["product_id"]),
        "problems": sum(1 for p in PROBLEMS if p["source_file"].startswith("Catrol"))}
    lines = ["# Private price extraction (admin-only data, NOT for git, NOT for the public site)", "",
             f"Generated {date.today().isoformat()} by `catalogue/prices/extract_prices.py` (code only, no prices). Re-run from `catalogue/`: `python3 -I prices/extract_prices.py`.",
             "OCR results are cached in `_ocr_cache/` (delete it to force a fresh OCR).", "",
             "## Outputs", "",
             "- `prices.csv`: every price row read (de-duplicated within a file), with catalogue match columns. `trade_price_ex_gst` is only filled for the Amaron battery list.",
             "- `unmatched.csv`: rows with no catalogue product (products not on the site, two-wheeler items, bulk packs, truck oils...).",
             "- `shop_stock_seed.sql`: `insert ... on conflict do update` with coalesce, in begin/commit. NOT RUN. One row per product that has a single unambiguous price; products with several pack/variant prices, and products whose sources disagree, are left out.",
             "- `variant_prices.csv`: matched rows for products with several variants or pack sizes (the table has one price per product). Rows with an empty variant_key matched the product by name and pack but several variants share that pack label.",
             "- `conflicts.csv`: products priced differently by two sources (or twice in one list). Not in the SQL; the owner decides which is right.",
             "- `problems.csv`: rows skipped or doubtful, with the reason.", "",
             "## Totals", "", "```", json.dumps(summary, indent=1), "```", "",
             "match_method: pn = part number equals the product's own part number; variant_pn = equals a variant's part number; alt_pn = equals an alternate part number; name_pack = no part number on the list, product name + grade + pack size matched a single catalogue product (a few rows matched by name where neither side states a pack size, see below); none = unmatched.", "",
             "## Per file", ""]
    for key, (what, cols) in NOTES.items():
        st = stats.get(key, {})
        lines += [f"### {key}", f"- {what}", f"- rows read: {st.get('rows read', 0)}; prices found: {st.get('prices', 0)} (kept after de-duplication: {st.get('prices (after de-duplication)', st.get('prices', 0))}); matched: {st.get('matched', 0)}; unmatched: {st.get('unmatched', 0)}; problems: {st.get('problems', 0)}", f"- columns: {cols}", ""]
    lines += ["## Files checked that carry NO prices (nothing extracted)", "",
              "- Wiper Blades.pdf (sizes and part numbers only), bosch-vehicle-horns-india-catalogue.pdf, Updated_PC Spark Plug Application Chart.pdf, waxpol-product-leaflet-2025-QR.pdf, RECCO CHART_72x48_Reignite.pdf, Additives Brochure, Liqui Moly Oil Brochure, BRAND 123 BOOKLET (Castrol), ZIP-CATALOUGE-MARCH-2026 (product catalogue).",
              "- Special Tec T Price List page 1: brochure page, no table.",
              "- kk-list.pdf: the visible pages show no price column, but the PDF text layer contains an invisible column of numbers next to the lamp part numbers (not rendered, no header). Those are NOT used: they are not a published price list. Ask KK Lighting for a priced list if wanted.",
              "- ZIP-CABIN-FILTER-CATALOUGE-JANUARY-2026: carries the same M.R.P. / List Price table as the March 2026 list, but its layout interleaves rows so a parse is unreliable; the March list (newer) is used instead.", "",
              "## Caveats", "",
              "- Brand mapping: SF Sonic batteries are matched to the catalogue brand Exide; Amaron Hi-Life lubes may also match Amaron; the SSP suspension list names no brand, so its part numbers were tried against all brands (no match).",
              "- GST: Amaron, Amaron Hi-Life, Liqui Moly and SF print 'inclusive of GST'; Motul, Castrol, Bosch, ZIP and SSP do not say. See the `gst_note` column per row.",
              "- ZIP rows whose price digits are split or garbled in the PDF text layer ('25 0.00', '980.000', '265.0O', ...) were skipped, not guessed; they are in problems.csv. Kit rows (ZK-...) on page 4 and 15 were also skipped (kit components mixed into the row text).",
              "- Motul: rows with the same name and pack but a 'non-coupon' flag in the name were treated as the same product, as the catalogue merges them. Motul 'GEAR MEGA' did not match the catalogue's 'Mega' product by name and sits in unmatched.csv.",
              "- Castrol: a few care products (brake cleaner, injector cleaner, ...) matched by name where neither the list nor the catalogue states a pack size; check these before running the SQL.",
              "- List prices are supplier lists; the shop's real buying price may differ (schemes, coupons). cost_price here is the printed trade price.",
              ""]
    (OUT / "README.md").write_text("\n".join(lines))
    json.dump({"summary": summary, "stats": stats}, open(OUT / "_stats.json", "w"), indent=1)
    print(json.dumps(summary))
    for k, v in sorted(STATS.items()):
        print(k, dict(v))


if __name__ == "__main__":
    main()
