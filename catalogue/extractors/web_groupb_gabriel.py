"""Gabriel India (GIL) All Products Catalogue Jun 2025 (anandgroupindia.com) -> 4W shock absorbers, struts, brake pads, suspension parts.
MRP column is dropped."""
import re, sys, pymupdf
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from web_groupb_common import rec, write, ROOT

PDF = ROOT / "inputs/web/groupb/gabriel_GIL_All_Products_Catalogue_Jun25.pdf"
URL = "https://www.anandgroupindia.com/wp-content/uploads/2025/09/GIL-All-Products-Catalogue-Jun25_compressed.pdf"
SECTIONS = [(13, 19, "shock absorber"), (26, 41, "strut"), (70, 78, "suspension part"), (79, 87, "brake pads")]
PREFIX = {"TK": "Toyota", "MS": "Maruti Suzuki", "HY": "Hyundai", "TM": "Tata", "MM": "Mahindra", "HS": "Honda", "HN": "Honda", "FD": "Ford",
          "GM": "General Motors", "RN": "Renault", "NS": "Nissan", "VW": "Volkswagen", "SK": "Skoda", "FT": "Fiat", "DW": "Daewoo", "MB": "Mercedes-Benz",
          "BM": "BMW", "M&M": "Mahindra", "VV": "Volvo", "MT": "Mitsubishi", "LR": "Land Rover", "PP": "Premier", "ICM": "ICML", "DT": "Datsun", "OP": "Opel", "JP": "Jeep", "HS-BRIO": "Honda", "HM": "Hindustan Motors", "MN": "Mini", "AU": "Audi", "JG": "Jaguar", "KA": "Kia", "KI": "Kia", "MG": "MG", "IS": "Isuzu", "CH": "Chevrolet", "HM": "Hindustan Motors"}
POS = [(r"\bFR\b", "front"), (r"\bRR\b", "rear")]

def run():
    doc = pymupdf.open(str(PDF))
    out, seen = [], set()
    for a, b, ptype in SECTIONS:
        header = None
        for pno in range(a - 1, b):
            L = [l.strip().replace("\xa0", " ") for l in doc[pno].get_text().split("\n") if l.strip()]
            i = 0
            while i < len(L):
                l = L[i]
                if re.match(r"^AM-[A-Z0-9-]+$", l):
                    code = l
                    j = i + 1
                    app = []
                    while j < len(L) and not re.fullmatch(r"\d{1,4}", L[j]) and not L[j].startswith("AM-"):
                        app.append(L[j]); j += 1
                    pack = L[j] if j < len(L) and re.fullmatch(r"\d{1,4}", L[j]) else None
                    i = j + 2  # skip pack + MRP
                    app_s = " ".join(app).strip()
                    if not app_s or code in seen:
                        continue
                    seen.add(code)
                    pos = next((v for pat, v in POS if re.search(pat, app_s)), None)
                    side = "LH" if re.search(r"\bLH\b", app_s) else ("RH" if re.search(r"\bRH\b", app_s) else None)
                    make = PREFIX.get(app_s.split()[0])
                    typ = "gas" if re.search(r"\bGAS\b", app_s) else ("oil" if re.search(r"\bOIL\b", app_s) else None)
                    pt = ptype
                    if ptype == "shock absorber" and "STRUT" in app_s:
                        pt = "strut"
                    out.append(rec("web-gabriel-gil-catalogue-2025", f"{URL}#p{pno + 1}", "Gabriel", pt, f"Gabriel {code} {app_s}",
                                   part_number=code,
                                   specs={"position": pos, "side": side, "damper_type": typ, "std_pack_qty": pack,
                                          "catalogue_application": app_s},
                                   fitment=[{"make": make, "model": None, "year_from": None, "year_to": None, "note": app_s}] if make else [],
                                   fitment_raw=[app_s], confidence="medium",
                                   notes="GIL All Products Catalogue Jun 2025 (list format; application is abbreviated: make prefix + short model code, models not expanded). Prices dropped. "
                                         "Make decoded from the code prefix of the application text; null if the prefix is not one of the known abbreviations."))
                    continue
                m = re.fullmatch(r"[A-Z][A-Z &./()-]{2,30}", l)
                if m and not l.startswith(("ITEM", "SUITABLE", "STD", "PACK", "MRP", "NEW", "CV", "STRUTS", "SHOCK", "4W", "SUSPENSION", "BRAKE", "GAS", "DRIVE")) and l in (
                        "TOYOTA", "MARUTI SUZUKI", "HYUNDAI", "TATA", "TATA MOTORS", "MAHINDRA", "HONDA", "FORD", "FORD INDIA", "GENERAL MOTORS", "GM", "RENAULT",
                        "NISSAN", "VOLKSWAGEN", "SKODA", "FIAT", "DAEWOO MOTORS", "MERCEDEZ", "BMW", "AUDI", "JAGUAR", "KIA", "MG", "CHEVROLET", "ISUZU",
                        "HONDA SIEL", "MAHINDRA & MAHINDRA", "HINDUSTAN MOTORS", "MITSUBISHI", "OPEL", "VOLVO", "LAND ROVER"):
                    header = l.title()
                i += 1
    write("gabriel", out)

if __name__ == "__main__":
    run()
