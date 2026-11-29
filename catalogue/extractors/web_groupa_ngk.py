"""NGK India 4-wheeler spark plug application charts (official PDFs from ngkntk.in/wp-content/uploads/2020/02/) -> research/ngk.jsonl.
Layout: company heading (e.g. 'MARUTI SUZUKI INDIA LTD.'), then model recommendation text (may wrap), then the plug code on its own line.
We emit one record per (series, plug code) with all model texts merged into fitment_raw (with make). No prices in these charts."""
import json, re, warnings
from pathlib import Path
warnings.filterwarnings("ignore")
import pymupdf
ROOT = Path(__file__).resolve().parents[1]
IN = ROOT / "inputs/web/groupa/ngk"
OUT = ROOT / "research/ngk.jsonl"
BASE = "https://www.ngkntk.in/wp-content/uploads/2020/02/"
FILES = {"4-Wheeler-Application-Chart-Conventional-Plug.pdf": ("Conventional (standard nickel)", "spark plug"),
         "4-Wheeler-Application-Chart-G-Power.pdf": ("G-Power (platinum)", "spark plug"),
         "4-Wheeler-Application-Chart-High-Ignitability.pdf": ("High Ignitability", "spark plug"),
         "4-Wheeler-Application-Chart-Iridium-Plugs.pdf": ("Iridium IX", "spark plug")}
MAKE = {"MARUTI": "Maruti Suzuki", "HYUNDAI": "Hyundai", "TATA": "Tata", "GENERAL MOTORS": "Chevrolet (GM)", "HONDA": "Honda", "TOYOTA": "Toyota",
        "MAHINDRA": "Mahindra", "FORD": "Ford", "RENAULT": "Renault", "NISSAN": "Nissan", "FIAT": "Fiat", "SKODA": "Skoda", "VOLKSWAGEN": "Volkswagen",
        "KIA": "Kia", "MG": "MG", "HINDUSTAN": "Hindustan Motors", "FORCE": "Force Motors", "DAIMLER": "Mercedes", "BMW": "BMW", "ISUZU": "Isuzu"}
CODE = re.compile(r"^(?=.*\d)[A-Z][A-Z0-9]{1,7}(?:-[A-Z0-9]{1,4})?(?:/[A-Z0-9-]{3,12})?$")
by = {}
for fn, (series, ptype) in FILES.items():
    d = pymupdf.open(IN / fn)
    make = None; buf = []
    for pno in range(len(d)):
        L = [x.strip() for x in d[pno].get_text().split("\n") if x.strip()]
        i = 0
        while i < len(L):
            x = L[i]
            up = x.upper()
            if x.isupper() and re.search(r"\b(LTD|LIMITED|PVT|INDIA|MOTORS)\b", x) and not CODE.match(x) and len(x) > 6 and "CHART" not in x:
                # heading, maybe wrapped
                head = x
                while not re.search(r"(LTD\.?|LIMITED)$", head) and i + 1 < len(L) and L[i + 1].isupper() and i < len(L) - 1 and len(head) < 60:
                    i += 1; head += " " + L[i]
                make = next((v for k, v in MAKE.items() if k in head.upper()), head.title()); buf = []
            elif CODE.match(x) and x not in ("MPFI", "SUV", "BS-VI", "GM") and buf and make:
                key = (series, x.split("/")[0])
                e = by.setdefault(key, {"fn": fn, "codes": x, "fit": [], "pg": pno + 1})
                e["fit"].append(f"{make}: {' '.join(buf).replace('- ', '-')}"); buf = []
            elif x in ("Company", "Model Recommendation List") or x.lower().startswith("4 - wheeler") or x in ("Conventional", "G-Power", "(Platinum)", "Iridium", "High-", "Ignitability"):
                pass
            else:
                buf.append(x)
            i += 1
out = []
for (series, code), e in by.items():
    out.append({"source": "web-ngk-india-application-charts", "source_ref": BASE + e["fn"], "source_type": "web", "brand": "NGK", "product_type": "spark plug",
        "name_raw": f"NGK {code} spark plug ({series})", "part_number": code, "alt_part_numbers": [c for c in e["codes"].split("/")[1:]],
        "specs": {"series": series, "plug_code": code, "engine_type": "petrol"}, "fitment": [], "fitment_raw": list(dict.fromkeys(e["fit"])),
        "fits_all_cars": False, "vehicle_segment": "car", "description_raw": None, "image_urls": [], "image_files": [], "confidence": "medium",
        "notes": "Application chart (Indian market models). Chart lists the recommended plug per model group; check gap/thread on the NGK part finder."})
with open(OUT, "w") as f:
    for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
print(len(out))
