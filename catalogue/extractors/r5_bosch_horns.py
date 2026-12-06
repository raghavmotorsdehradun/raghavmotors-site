"""R5: Bosch horn sheet (shop folder 'bosch-vehicle-horns-india-catalogue.pdf', 1 page A3). Earlier rounds could not align the variant names
to the part numbers because the PDF text layer lists them separately; this run read the rendered page: the variant header (Fanfare, Europa, FC4 Disc,
Impact, Mini, Off-Roaders, Sharptone, Symphony, Scarlet) spans its columns. Vehicle-type icons were read by eye (truck, car, van/mini-bus, bus,
motorbike, tractor). -> research/r5-bosch-horns.jsonl (17 records, all part numbers on the sheet; merge by brand + part number).
Run from catalogue/: python3 -I extractors/r5_bosch_horns.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from r5_common import ROOT, base, write

REF = "bosch-vehicle-horns-india-catalogue.pdf#p1"
# series, part number, V, current, dia mm, set/single, icons
H = [
 ("Fanfare EC9C", "6 033 FB1 510-3CT", "12 V", "6 A x 2", "93", "Set", "truck, car"),
 ("Europa", "F 002 H50 904-8F8", "12 V", "4.5 A x 2", "125", "Set", "truck, car"),
 ("Europa", "F 002 H50 909-8F8", "12 V", "4.5 A x 2", "140", "Set", "truck, car"),
 ("Europa", "F 002 H50 910-8F8", "12 V", "4.5 A x 2", "140", "Set", "truck, car"),
 ("Europa", "F 002 H50 911-8F8", "12 V", "4.5 A x 2", "140", "Set", "truck, car"),
 ("FC4 Disc", "0 986 320 191-8F8", "12 V", "4.8 A x 2", "96", "Set", "truck, car, van"),
 ("FC4 Disc", "F 002 H50 941-8F8", "24 V", "3 A x 2", "96", "Set", "bus"),
 ("Impact", "F 002 H10 187-8F8", "12 V", "2.5 A x 2", "90", "Set", "truck, car, van, motorbike"),
 ("Impact", "F 002 H10 188-8F8", "12 V", "2.5 A x 2", "90", "Set", "truck, car, van, motorbike"),
 ("Mini", "0 986 AH0 003-8F8", "12 V", "2 A", "75", "Single", "truck, car, van, motorbike"),
 ("Off-Roaders", "F 002 H10 255-8F8", "12 V", "3 A", "100", "Single", "truck, car, van, motorbike"),
 ("Off-Roaders", "F 002 H10 257-8F8", "12 V", "3 A x 2", "100", "Set", "truck, car, van, tractor"),
 ("Sharptone", "F 002 H50 940-8F8", "12 V", "2 A", "75", "Single", "truck, car, van, motorbike"),
 ("Symphony", "F 002 H10 028-8F8", "12 V", "5 A x 2", "95", "Set", "truck, car, van"),
 ("Symphony", "F 002 H10 944-8F8", "24 V", "6 A x 2", "95", "Set", "bus"),
 ("Scarlet", "F 002 H50 953-8F8", "12 V", "5 A x 2", "110", "Set", "truck, car, van"),
 ("Scarlet", "F 002 H50 950-8F8", "24 V", "4 A x 2", "110", "Set", "bus"),
]
recs = []
for series, pn, v, cur, dia, ss, icons in H:
    car = "car" in icons
    recs.append(base("r5-bosch-horn-sheet", REF, "pdf", "Bosch", "horn", f"Bosch {series} horn {v} {dia} mm {ss.lower()}", pn,
                     specs={"series": series, "voltage": v, "current": cur, "diameter": f"{dia} mm", "set_or_single": ss, "vehicle_types_on_sheet": icons},
                     fits_all_cars=car, vehicle_segment="car" if car else "cv", confidence="high" if series != "Fanfare EC9C" else "medium",
                     notes="Series name read from the header cell above the column on the Bosch horn sheet; vehicle types from the icon row. "
                           "r3-bosch.jsonl names F 002 H50 961/964 as 'Impact', which is not on this sheet (here Impact = F 002 H10 187/188)."
                           + (" 24 V: bus/truck only." if not car else "")))
write(ROOT / "research/r5-bosch-horns.jsonl", recs)
