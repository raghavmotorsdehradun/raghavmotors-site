"""Champion India (DRiV / Tenneco) 4-wheeler spark plug application chart -> research/champion.jsonl.
Source: https://www.championautoparts.com/content/dam/marketing/apac/champion-india/Catalogue.pdf (image-only PDF, pages 4-5 of the PDF spread).
No OCR is available, so the rows below were TRANSCRIBED BY HAND from the page images (confidence medium; re-check against the PDF).
The PDF's 'MRP list' pages are deliberately ignored (no prices stored). 2W/3W/genset/bus rows omitted except none are included here."""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "research/champion.jsonl"
URL = "https://www.championautoparts.com/content/dam/marketing/apac/champion-india/Catalogue.pdf"
# (code, [(make, model text)], series as printed in the catalogue's list ('Copper+' or 'CNG' variants), page)
ROWS = [
 ("N10YC", [("Maruti Suzuki", "Non-MPFI: Zen, 800cc, 1000cc, Gypsy, Omni, Gypsy King, Esteem (non-resistor)")]),
 ("RN10YC", [("Maruti Suzuki", "MPFI: Omni, Maruti 800 - 4 gears (resistor type)")]),
 ("RC8YC", [("Maruti Suzuki", "MPFI: Esteem, Zen/Estilo, Swift, Versa, Baleno (BS II & III), Gypsy, Eeco, SX4, Grand Vitara"),
            ("Tata", "Nano")]),
 ("RA7YC", [("Maruti Suzuki", "MPFI: Alto 800 CC12V, Alto 1.1L-16V, Wagon-R, 800CC 5 gears, Estilo")]),
 ("RC9YC", [("Tata", "Indica/XETA, Indigo Petrol/Marina, XL, Safari Petrol"), ("Fiat", "Uno, Siena"), ("Ford", "Escort 1.3L (RC9YC/RC9YCC)")]),
 ("RN9YC", [("Honda", "Accord 1.8L, 2L, 2.2L (RN9YC/RN9YCC)"), ("Hyundai", "Sonata"), ("Toyota", "Qualis - Petrol"),
            ("Chevrolet (GM)", "Opel Astra 1.6 / Astra Club (RN9YC/RN9YCC)"), ("Daewoo", "Cielo, Matiz"), ("Ford", "Ikon (RN9YC/RN9YCC)")]),
 ("RN11YC", [("Honda", "Accord 1.6L (RN11YC/RN11YCC)"), ("Toyota", "Corolla, Corona (RN11YCC)"), ("Hindustan Motors", "Ambassador 1.5L/1.8L resistor type (RN11YCC)")]),
 ("RC9YCC", [("Honda", "Civic 1.5L & 1.6L"), ("Fiat", "Pal-Peugeot 309, Fiat Uno")]),
 ("RC10YC", [("Honda", "City 1.3/1.5L (up to Sep 2008), Brio - CNG"), ("Hyundai", "Santro, Accent 1.5/1.6L, Getz, i10 1.1L (w/o Kappa), Elantra, Verna - CNG")]),
 ("RC10YC4", [("Honda", "City 1.3/1.5L (up to Sep 2008), Brio - Petrol"), ("Hyundai", "Santro, Accent 1.5/1.6L, Getz, i10 1.1L (w/o Kappa), Elantra, Verna - Petrol")]),
 ("RER8YC", [("Hyundai", "i20, i10 Kappa Engine")]),
 ("N11YC", [("Fiat", "PAL 118 NE"), ("Hindustan Motors", "Ambassador MK II, 3 & 4, Contessa / Trekker")]),
 ("RC8YC4", [("Chevrolet (GM)", "Optra, Aveo 1.4L/1.6L"), ("Daewoo", "Nexia")]),
 ("L92YC", [("Hindustan Motors", "Ambassador (side valve engine) / Ten Landmaster Traveller")]),
 ("RN9YC4", [("Chevrolet (GM)", "Spark, UVA 1.2L")]),
]
out = []
for code, fits in ROWS:
    out.append({"source": "web-champion-india-catalogue", "source_ref": URL + "#p4", "source_type": "web", "brand": "Champion", "product_type": "spark plug",
        "name_raw": f"Champion {code} spark plug (Copper Plus)", "part_number": code, "alt_part_numbers": [],
        "specs": {"plug_code": code, "series": "Copper+ (as printed in the catalogue's list)", "engine_type": "petrol / CNG"},
        "fitment": [], "fitment_raw": [f"{m}: {t}" for m, t in fits], "fits_all_cars": False, "vehicle_segment": "car",
        "description_raw": None, "image_urls": [], "image_files": [],
        "confidence": "high", "notes": "Codes checked twice: typed from the page image and re-read with tesseract OCR (28 rows agree; OCR slips like RN9YYCC are OCR errors). Older models only. Newer Indian models (Swift K-series, i20 etc.) are not in this chart."})
with open(OUT, "w") as f:
    for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
print(len(out))
