"""r8: Super Circle (SC) brake pads and brake shoes for passenger cars, from the shop folder's
"MRP LIST OF SC BRAKE PADS, BRAKE SHOES & BRAKE LININGS ... w.e.f. 20.04.2026" (inputs/r8/PC-CV-MRP260415-1*.pdf).

Columns are read by x position from each page's own header row. MRP columns are NEVER read here
(prices go only to the private admin price file, see prices/). Commercial-vehicle pads and the rivet
brake-lining section are skipped (trucks / lining sets, not car parts the site lists).
Writes research/r8-super-circle.jsonl: one record per SC ref number, with every car it is listed for.
"""
import re
import sys
from collections import OrderedDict
from pathlib import Path

import pdfplumber

sys.path.insert(0, str(Path(__file__).resolve().parent))
from r5_common import ROOT, base, write  # noqa: E402

PDF = next((ROOT / "inputs" / "r8").glob("PC-CV-MRP*.pdf"))
OUT = ROOT / "research" / "r8-super-circle.jsonl"
SRC = "r8-super-circle-pc-2026-04"

# Section headings as printed -> make for the fitment text ("" = the model text already names it)
MAKES = {
    "ASHOK LEYLAND": "Ashok Leyland", "DAEWOO": "Daewoo", "DATSUN": "Datsun", "FIAT": "Fiat", "FORCE": "Force",
    "FORD": "Ford", "GM": "", "HINDUSTAN MOTORS": "Hindustan Motors", "HONDA": "Honda", "HYUNDAI": "Hyundai",
    "ISUZU": "Isuzu", "JEEP": "Jeep", "KIA": "Kia", "MAHINDRA": "Mahindra", "MARUTI": "Maruti Suzuki",
    "MITSUBISHI": "Mitsubishi", "MORRIS GARAGES": "MG", "NISSAN": "Nissan", "PAL": "Premier", "PIAGGIO": None,
    "PSA": "Citroen", "RENAULT": "Renault", "ROVER": "Land Rover", "SKODA": "Skoda", "TATA": "Tata",
    "TOYOTA": "Toyota", "VOLKSWAGEN": "Volkswagen", "EICHER": None, "VOLVO": None,
}
COLS = ["fr1", "sys1", "qual", "ref1", "mrp1", "fr2", "sys2", "ref2", "mrp2"]
REF = re.compile(r"^[A-Z]{1,3}\d{3,5}[A-Z]{0,3}$")

# spelling fixes for the printed fitment text (so the car decoder recognises the model)
TYPO = [(r"\bTUV3OO\b", "TUV300"), (r"\bROXX\b", "THAR ROXX"), (r"\bCRUZ\b", "CRUZE"), (r"\bETOIS\b", "ETIOS"),
        (r"\bOCTIVA\b", "OCTAVIA"), (r"\bSANTA ?FEE\b", "SANTA FE"), (r"\bSANTAFEE\b", "SANTA FE"), (r"\bHYUANDAI\b", "HYUNDAI"),
        (r"\bJEETA\b", "JETTA"), (r"\bFLUDIC\b", "FLUIDIC"), (r"\bERITIGA\b", "ERTIGA"), (r"\bMAHINDERA\b", "MAHINDRA"),
        (r"\bFIGGO\b", "FIGO"), (r"\bBREEZA\b", "BREZZA"), (r"\bMOBILO\b", "MOBILIO"), (r"^Maruti Suzuki 800\b", "Maruti Suzuki Maruti 800")]


def fix_fit(t):
    for a, b in TYPO:
        t = re.sub(a, b, t, flags=re.I)
    return t


def page_rows(page):
    words = page.extract_words()
    q = next((w for w in words if w["text"] == "Quality"), None)
    if q is None:
        return [], None
    hdr = [w for w in words if abs(w["top"] - q["top"]) < 3 and w["x0"] > 200 and w["text"] in ("F/R", "System", "Quality", "Ref.", "MRP")]
    hdr.sort(key=lambda w: w["x0"])
    if len(hdr) < 9:
        return [], None
    xs = [w["x0"] for w in hdr[:9]]
    top0 = hdr[0]["top"]
    # boundaries halfway between header starts (ref columns are wider: shift left a little)
    bounds = [xs[0] - 12] + [(xs[i] + xs[i + 1]) / 2 - (6 if COLS[i + 1].startswith("ref") else 0) for i in range(8)]
    lines = OrderedDict()
    for w in words:
        if w["top"] <= top0 + 4:
            continue
        key = round(w["top"] / 3)
        lines.setdefault(key, []).append(w)
    rows = []
    for ws in lines.values():
        ws.sort(key=lambda w: w["x0"])
        row = {"name": []}
        for w in ws:
            if w["x0"] < bounds[0]:
                row["name"].append(w["text"])
                continue
            i = max(i for i, b in enumerate(bounds) if w["x0"] >= b)
            row.setdefault(COLS[i], []).append(w["text"])
        d = {k: " ".join(v) for k, v in row.items()}
        d["_full"] = " ".join(w["text"] for w in ws)
        rows.append(d)
    return rows, bounds


def main():
    items = OrderedDict()  # (kind, ref) -> record data
    make = None
    model = None
    section = "pc"
    prev_pos = None
    with pdfplumber.open(PDF) as pdf:
        for page in pdf.pages:
            rows, _ = page_rows(page)
            for r in rows:
                name = r.get("name", "").strip()
                full = r.pop("_full", "")
                if "COMMERCIAL VEHICLE BRAKE PADS" in full:
                    section = "cv"
                if "BRAKE LININGS (WITH RIVETS)" in full:
                    section = "lining"
                if section != "pc" or name.startswith(("Page ", "MRP LIST", "FOR PASSENGER", "PASSENGER CAR", "Name")):
                    continue
                data = {k: v for k, v in r.items() if k != "name" and v and v != "-"}
                if name and not data:
                    if name in MAKES:
                        make, model = MAKES[name], None
                    continue
                if name:
                    model = name
                if make is None or model is None:
                    continue
                fit = f"{make} {model}".strip()
                pos1 = r.get("fr1", "").strip()
                if pos1 in ("F", "R"):
                    prev_pos = pos1
                elif not name:
                    pos1 = prev_pos  # continuation row (e.g. the SP version of the pad above): same position
                ref1 = r.get("ref1", "").replace(" ", "").replace("*", "")
                if ref1 and REF.match(ref1):
                    qual = "Super Premium" if ref1.endswith("SP") else None
                    sysn = r.get("sys1", "").strip() if r.get("sys1", "").strip() not in ("", "-") else None
                    it = items.setdefault(("pad", ref1), {"fits": [], "pos": set(), "qual": qual, "page": page.page_number})
                    it["fits"].append(fit + (f" ({sysn} caliper)" if sysn else ""))
                    if pos1 in ("F", "R"):
                        it["pos"].add(pos1)
                ref2 = r.get("ref2", "").replace(" ", "").replace("*", "")
                if ref2 and REF.match(ref2):
                    sysn = r.get("sys2", "").strip() if r.get("sys2", "").strip() not in ("", "-") else None
                    it = items.setdefault(("shoe", ref2), {"fits": [], "pos": set(), "qual": None, "page": page.page_number})
                    it["fits"].append(fit + (f" ({sysn} brakes)" if sysn else ""))
                    it["pos"].add("R")
    recs = []
    for (kind, ref), it in items.items():
        pos = sorted(it["pos"])
        where = {("F",): "Front", ("R",): "Rear", ("F", "R"): "Front and rear"}.get(tuple(pos))
        fits = list(OrderedDict.fromkeys(it["fits"]))
        if kind == "pad":
            ptype = "brake pads"
            label = f"{where} Brake Pads" if where else "Brake Pads"
            specs = {"position": where.lower() if where else None, "series": it["qual"]}
        else:
            ptype = "brake shoes"
            label = "Rear Brake Shoes"
            specs = {"position": "rear"}
        recs.append(base(SRC, f"{PDF.name}#p{it['page']}", "pdf", "Super Circle", ptype,
                         f"Super Circle {label} {ref}", ref, specs=specs, fitment_raw=[fix_fit(f) for f in fits], confidence="high",
                         notes="SC (Super Circle Auto Ltd) passenger-car list w.e.f. 20.04.2026. Fitment text as printed; "
                               "TYPE I/II etc. are the list's own generation labels. Prices not read."))
    write(OUT, recs)
    pads = sum(1 for k in items if k[0] == "pad")
    print(f"pads {pads}, shoes {len(items) - pads}")


if __name__ == "__main__":
    main()
