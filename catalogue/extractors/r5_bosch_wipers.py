"""R5: Bosch wiper programme part-number reference from the shop PDF 'Wiper Blades.pdf' (image-only: p2 table read from a 130 dpi render and
transcribed by hand; sizes double-checked against research/bosch.jsonl and r3-bosch.jsonl, no conflicts) -> research/r5-bosch-wipers.jsonl.
Adds size (inch/mm), range and single/set to part numbers that already exist (the build merges by brand + part number); no new fitment.
Run from catalogue/: python3 -I extractors/r5_bosch_wipers.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from r5_common import ROOT, base, write

REF = "Wiper Blades.pdf#p2"
# (part number tail 3 397 xxx xxx, inches, mm)
ECO = [("011 642", "12", "300"), ("011 643", "14", "350"), ("011 644", "16", "400"), ("011 645", "17", "425"), ("011 646", "18", "450"),
       ("011 647", "19", "475"), ("011 648", "20", "500"), ("011 649", "21", "525"), ("011 650", "22", "550"), ("011 651", "24", "600"), ("011 652", "26", "650")]
CA = [("016 574", "13", "340"), ("016 575", "15", "375"), ("016 576", "16", "400"), ("016 577", "17", "425"), ("016 578", "18", "450"),
      ("016 579", "19", "475"), ("016 580", "20", "500"), ("016 581", "21", "525"), ("016 582", "22", "550"), ("016 583", "24", "600"), ("016 584", "26", "650")]
ECOSET = [("004 875", "13/13", "325/325"), ("005 291", "16/16", "400/400"), ("005 292", "17/17", "430/430"), ("005 293", "18/18", "450/450"),
          ("005 294", "19/19", "480/480"), ("005 295", "20/20", "500/500"), ("005 296", "22/22", "550/550"), ("010 050", "20/17", "500/430"),
          ("010 051", "20/18", "500/450"), ("010 053", "21/19", "530/480"), ("010 054", "18/16", "450/400"), ("010 055", "22/16", "550/400"),
          ("010 057", "24/16", "610/400"), ("010 060", "22/14", "550/350"), ("010 292", "24/19", "610/480"), ("010 296", "21/12", "530/300")]
AERO = [("006 942", "15", "380"), ("006 943", "16", "400"), ("006 944", "17", "425"), ("006 945", "18", "450"), ("006 946", "19", "475"),
        ("006 947", "20", "500"), ("006 948", "21", "530"), ("006 949", "22", "550"), ("006 950", "23", "575"), ("006 951", "24", "600"), ("006 952", "26", "650")]
CA_TEXT = ("Bosch Clear Advantage wiper blades: pre-assembled double locking connector; uniform pressure across the entire blade; no wiper claws "
           "holding the rubber; optimised wiping performance; designed for tropical climate.")
recs = []
def add(rows, rng, pack, label, desc=None):
    for tail, inch, mm in rows:
        pn = f"3 397 {tail}"
        recs.append(base("r5-bosch-wiper-pdf", REF, "pdf", "Bosch", "wiper blade",
                         f"Bosch {label} wiper blade{'' if pack == 'single' else ' set'} {inch} inch ({mm} mm)", pn,
                         specs={"range": rng, "pack": "single" if pack == "single" else "set (driver + passenger)", "size_inches": inch, "size_mm": mm},
                         description_raw=desc, confidence="high", vehicle_segment="car",
                         notes="Size from the Bosch Wiper Blade Programme part number reference page. Sets list driver/passenger side lengths."))
add(ECO, "Eco", "single", "Eco")
add(CA, "Clear Advantage", "single", "Clear Advantage", CA_TEXT)
add(ECOSET, "Eco", "set", "Eco")
add(AERO, "Aerotwin", "single", "Aerotwin")
write(ROOT / "research/r5-bosch-wipers.jsonl", recs)
