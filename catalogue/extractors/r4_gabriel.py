"""Gabriel India (GIL) All Products Catalogue Jun 2025: pages NOT covered by web_groupb_gabriel.py
(strut mounts / strut kits, suspension bush kits, gas springs, drive shafts), cars only. MRP column dropped.
Input: inputs/r4/gabriel/gil25.pdf (downloaded from the URL below). Run with python3 -I."""
import re, sys, json, pymupdf
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "inputs/r4/gabriel/gil25.pdf"
URL = "https://www.anandgroupindia.com/wp-content/uploads/2025/09/GIL-All-Products-Catalogue-Jun25_compressed.pdf"
EXIST = ROOT / "research/gabriel.jsonl"
# (first pdf page, last pdf page, kind)
SECTIONS = [(43, 47, "strut mount / strut kit"), (57, 61, "gas spring"), (65, 69, "suspension bush kit"), (88, 92, "drive shaft")]
PREFIX = {"TK": "Toyota", "MS": "Maruti Suzuki", "HY": "Hyundai", "TM": "Tata", "MM": "Mahindra", "HS": "Honda", "FD": "Ford",
          "GM": "General Motors", "RN": "Renault", "NS": "Nissan", "VW": "Volkswagen", "SK": "Skoda", "FT": "Fiat", "DW": "Daewoo",
          "MB": "Mercedes-Benz", "BM": "BMW", "AU": "Audi", "KA": "Kia", "KI": "Kia", "MG": "MG", "CH": "Chevrolet", "JP": "Jeep",
          "DT": "Datsun", "IS": "Isuzu", "HM": "Hindustan Motors", "MT": "Mitsubishi", "PS": "Citroen"}
SKIP = {"JG", "PR", "VV", "LR", "MN", "PP", "OP"}  # luxury/exotic or non-mainstream
HEADERS = {"MARUTI SUZUKI", "MAHINDRA & MAHINDRA", "GENERAL MOTORS", "HONDA CARS", "HONDA", "HYUNDAI", "TATA", "TATA MOTORS", "TOYOTA", "FORD", "RENAULT",
           "NISSAN", "VOLKSWAGEN", "SKODA", "FIAT", "DAEWOO MOTORS", "KIA", "JEEP", "PSA", "RENAULT & NISAAN", "MAHINDRA", "MERCEDES", "BMW", "AUDI", "CHEVROLET", "MG"}
def app_s_ends(app):
    t = " ".join(app).strip()
    return bool(re.search(r"(\bFR|\bRR|\bLH|\bRH|\bUNI|\)|KIT|SPRING|SHAFT|MOUNT|BUSH|BK)$", t))
def run():
    doc = pymupdf.open(str(PDF))
    have = set()
    if EXIST.exists():
        have = {json.loads(l).get("part_number") for l in open(EXIST)}
    out, seen = [], set()
    for a, b, kind in SECTIONS:
        for pno in range(a - 1, b):
            L = [l.strip().replace("\xa0", " ") for l in doc[pno].get_text().split("\n") if l.strip()]
            i = 0
            while i < len(L):
                if not re.match(r"^AM-[A-Z0-9-]+$", L[i]):
                    i += 1; continue
                code = L[i]; j = i + 1; app = []
                while j < len(L) and not re.fullmatch(r"\d{1,4}", L[j]) and not L[j].startswith("AM-"):
                    app.append(L[j]); j += 1
                pack = L[j] if j < len(L) and re.fullmatch(r"\d{1,4}", L[j]) else None
                i = j + 2
                # wrapped application text printed after the price line (e.g. "NV SPRT STRUT MOUNT FR")
                if i < len(L) and not L[i].startswith("AM-") and L[i] not in HEADERS and not re.fullmatch(r"[\d.]+", L[i]) \
                        and not re.match(r"(ITEM|SUITABLE|STD|PACK|MRP|New|SIDE|ENGINE|DRIVE|SUSPENSION|GAS|\d+$)", L[i]) and not app_s_ends(app):
                    app.append(L[i]); i += 1
                engine = side = None
                toks = app[:]
                if kind == "drive shaft":
                    for t in list(toks):
                        if t in ("PETROL", "DIESEL", "K-SERIES", "CNG"): engine = t.lower(); toks.remove(t)
                        elif t in ("LH", "RH", "LH+RH"): side = t; toks.remove(t)
                app_s = " ".join(toks).strip()
                if not app_s or code in seen or code in have:
                    continue
                pre = app_s.split()[0]
                if pre in SKIP or pre not in PREFIX:
                    continue
                seen.add(code)
                s = re.search(r"\b(LH|RH)\b", app_s)
                pos = "front" if re.search(r"\bFR\b", app_s) else ("rear" if re.search(r"\bRR\b", app_s) else None)
                spec = {"position": pos, "side": side or (s.group(1) if s else None), "engine": engine,
                        "std_pack_qty": pack, "catalogue_application": app_s}
                make = PREFIX[pre]
                out.append({
                    "source": "r4-gabriel-gil-catalogue-2025", "source_ref": f"{URL}#p{pno + 1}", "source_type": "pdf", "brand": "Gabriel",
                    "product_type": kind, "name_raw": f"Gabriel {code} {app_s}", "part_number": code, "alt_part_numbers": [],
                    "specs": {k: v for k, v in spec.items() if v is not None},
                    "fitment": [{"make": make, "model": None, "year_from": None, "year_to": None, "note": app_s}],
                    "fitment_raw": [app_s], "fits_all_cars": False, "vehicle_segment": "car", "description_raw": None,
                    "image_urls": [], "image_files": [], "confidence": "medium",
                    "notes": "GIL All Products Catalogue Jun 2025 (page not covered by the earlier extractor). Application text is abbreviated (make prefix + short model code); models not expanded."})
    p = ROOT / "research/r4-gabriel.jsonl"
    with p.open("w") as f:
        for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    from collections import Counter
    print(len(out), Counter(r["product_type"] for r in out))
run()
