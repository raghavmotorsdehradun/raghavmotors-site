"""TVS Girling (Brakes India) New Arrival table -> RawRecords for car/LCV parts not already held.
Source: https://partscatalogue.brakesindia.com/NewArrival.aspx (official Brakes India parts catalogue, public static page).
Input: inputs/r4/html/tvsg_NewArrival.aspx.html (saved copy). Run with python3 -I."""
import re, json, html
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "inputs/r4/html/tvsg_NewArrival.aspx.html"
URL = "https://partscatalogue.brakesindia.com/NewArrival.aspx"
EXIST = Path("/tmp/claude-0/-home-user/8f910bfd-3969-53fe-b493-7ac96a78a86d/scratchpad/existing/TVS_Girling.tsv")
MAKES = {"MARUTI SUZUKI (MSIL)": "Maruti Suzuki", "MSIL": "Maruti Suzuki", "HYUNDAI": "Hyundai", "TATA (TML)": "Tata", "MAHINDRA & MAHINDRA (M&M)": "Mahindra",
         "MAHINDRA (M&M)": "Mahindra", "HONDA": "Honda", "TOYOTA": "Toyota", "TOYOTA (TKML)": "Toyota", "KIA": "Kia", "RENAULT": "Renault", "NISSAN": "Nissan",
         "FORD": "Ford", "VOLKSWAGEN (VW)": "Volkswagen", "VOLKS WAGEN (VW)": "Volkswagen", "VW": "Volkswagen", "SKODA": "Skoda", "MG MOTOR": "MG", "FIAT": "Fiat",
         "JEEP": "Jeep", "CHEVROLET (GMI)": "Chevrolet", "MITSUBISHI": "Mitsubishi", "AUDI": "Audi", "ASHOK LEYLAND (AL)": "Ashok Leyland", "AL": "Ashok Leyland"}
BAD = re.compile(r"HCV|TRUCK|TIPPER|\bBUS\b|LPT|TRACTOR|PRIMA|VOLVO|DAIMLER|EICHER|MAN\b|TMTL|VARIOUS", re.I)
BADNAME = re.compile(r"VALVE|BOOSTER|ACTUATOR|DIAPHRAGM|REPAIR KIT|SHOE ASSEMBLY DIA|CSC|C S C|ADU|CARTRIDGE", re.I)
def clean(x): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", x))).strip().replace("​", "")
def ptype(n):
    n = n.upper()
    for k, v in [("BRAKE PAD", "brake pad"), ("ROTOR", "brake disc"), ("LINED SHOE", "brake shoe"), ("SLIDING PIN", "caliper sliding pin kit"),
                 ("CALIPER", "brake caliper"), ("W C ASSY", "wheel cylinder"), ("WHEEL CYLINDER", "wheel cylinder"), ("CMC", "clutch master cylinder"),
                 ("CLUTCH MASTER", "clutch master cylinder"), ("PCMC", "brake master cylinder"), ("M C", "master cylinder kit"), ("HOSE", "brake hose"),
                 ("CARRIER", "caliper carrier kit"), ("KIT DISC", "disc brake kit")]:
        if k in n: return v
    return n.lower()
def main():
    have = {l.split("\t")[0] for l in open(EXIST)}
    h = SRC.read_text()
    out, seen = [], set()
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", h, flags=re.S):
        c = [clean(x) for x in re.findall(r"<td[^>]*>(.*?)</td>", r, flags=re.S)]
        if len(c) < 6: continue
        _, make_raw, model, name, pn_raw, rel = c[:6]
        if BAD.search(make_raw + " " + model) or BADNAME.search(name): continue
        makes = [MAKES[m.strip()] for m in make_raw.split(" / ") if m.strip() in MAKES]
        if not makes: continue
        pn_raw = pn_raw.strip(">").strip()
        m = re.match(r"^(\d{8}) - FRONT (\d{8}) - REAR$", pn_raw)
        pns = [(m.group(1), "front"), (m.group(2), "rear")] if m else [(p.strip(), None) for p in pn_raw.split("/") if re.fullmatch(r"\d{8}", p.strip())]
        if not pns: continue
        multi = len(pns) > 1 and not m
        pos = "front" if re.search(r"FRONT", name + " " + model, re.I) else ("rear" if re.search(r"REAR", name + " " + model, re.I) else None)
        segs = "lcv" if re.search(r"BOLERO PICK|MAXX|SUPRO|SUPER CARRY|INTRA|DOST|ACE|WINGER|TRIBER", model, re.I) and not re.search(r"TRIBER", model, re.I) else "car"
        fit = []
        chunks = [x.strip() for x in model.split("/") if x.strip()]
        for mk in makes:
            if len(makes) == 1:
                for ch in chunks:
                    simple = re.fullmatch(r"[A-Za-z0-9 \-]+", ch) and not re.search(r"TYPE|FROM|GEN|REAR|FRONT|PRIOR|OLD|NEW|PETROL|DIESEL|\bMM\b|CALIPER", ch, re.I)
                    fit.append({"make": mk, "model": ch.title() if simple else None, "year_from": None, "year_to": None, "note": None if simple else ch})
            else:
                fit.append({"make": mk, "model": None, "year_from": None, "year_to": None, "note": model})
        for pn, ppos in pns:
            if pn in have or pn in seen: continue
            seen.add(pn)
            out.append({"source": "r4-tvs-girling-brakesindia-newarrival", "source_ref": f"{URL}#{pn}", "source_type": "web", "brand": "TVS Girling",
                        "product_type": ptype(name), "name_raw": f"TVS Girling {pn} {name}", "part_number": pn, "alt_part_numbers": [],
                        "specs": {k: v for k, v in {"position": ppos or pos, "catalogue_name": name, "released": rel}.items() if v},
                        "fitment": fit, "fitment_raw": [f"{make_raw}: {model}"], "fits_all_cars": False, "vehicle_segment": segs,
                        "description_raw": None, "image_urls": [], "image_files": [], "confidence": "low" if multi else "high",
                        "notes": ("Row lists several part numbers for several models; the page does not map number to model. " if multi else "") +
                                 "Brakes India (TVS Girling) official parts catalogue, New Arrival table (release month in specs)."})
    with (ROOT / "research/r4-tvs-girling.jsonl").open("w") as f:
        for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    from collections import Counter
    print(len(out), Counter(r["product_type"] for r in out))
main()
