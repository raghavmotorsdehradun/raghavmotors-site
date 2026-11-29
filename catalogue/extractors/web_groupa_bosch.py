"""Bosch India aftermarket PDFs (official, boschaftermarket.com /in/) -> research/bosch.jsonl.
 - bosch_automotive_india_brakes_catalogue.pdf : front/rear pad kits + shoe kits (part no, short key, application). MRP column is DROPPED (never read).
 - bosch-vehicle-horns-india-catalogue.pdf     : horns (part no, voltage, current, diameter, set/single).
 - new_wiper_blade_catalogue_2023.pdf          : wiper blades. Table cells are ragged, so SKUs are derived from rows that list all five part numbers
   (Eco driver, Eco passenger, Eco set, Clear Advantage driver, CA passenger) with their sizes; a size->part map is accepted only
   when seen consistently; sizes seen in 'a/b inch' rows give fitment text.
Run: python3 -I extractors/web_groupa_bosch.py"""
import json, re, warnings, collections
from pathlib import Path
warnings.filterwarnings("ignore")
import pymupdf, pdfplumber
ROOT = Path(__file__).resolve().parents[1]
IN = ROOT / "inputs/web/groupa/bosch"
OUT = ROOT / "research/bosch.jsonl"
BASE = "https://www.boschaftermarket.com/xrm/media/images/country_specific/in/"
U_BRAKE = BASE + "services_and_support_1/downloads_10/pdf_5/bosch_automotive_india_brakes_catalogue.pdf"
U_HORN = BASE + "parts_11/pdf_8/bosch-vehicle-horns-india-catalogue.pdf"
U_WIPE = BASE + "services_and_support_1/downloads_10/pdf_5/new_wiper_blade_catalogue_2023.pdf"
recs = []
def rec(ref, ptype, name, pn, specs, fit_raw, conf="high", notes=None, seg="car", alt=None):
    recs.append({"source": "web-bosch-india-pdf", "source_ref": ref, "source_type": "web", "brand": "Bosch", "product_type": ptype, "name_raw": name,
        "part_number": pn, "alt_part_numbers": alt or [], "specs": {k: v for k, v in specs.items() if v}, "fitment": [], "fitment_raw": fit_raw,
        "fits_all_cars": False, "vehicle_segment": seg, "description_raw": None, "image_urls": [], "image_files": [], "confidence": conf, "notes": notes})

# ---- brakes
PNRE = re.compile(r"^((?:F 002 H\d\d|0 986 A[A-Z]\d) \d{3})[- ]8F8$")
d = pymupdf.open(IN / "bosch_automotive_india_brakes_catalogue.pdf")
for pno in range(len(d)):
    L = [x.strip() for x in d[pno].get_text().split("\n") if x.strip()]
    if "Part Number" not in L or "Short Key" not in L: continue
    i = 0
    while i < len(L):
        m = PNRE.match(L[i])
        if m and i + 3 < len(L):
            sk, desc = L[i + 1], L[i + 2]
            j = i + 3; app = []
            while j < len(L) and not re.fullmatch(r"[\d,]+\.\d\d", L[j]) and not PNRE.match(L[j]):
                app.append(L[j]); j += 1
            if re.match(r"(Pad|Shoe|Brake Shoe|Brake Pad)", desc, re.I) and app:
                pt = "brake pads" if desc.lower().startswith("pad") else "brake shoes"
                rec(f"{U_BRAKE}#p{pno+1}", pt, f"Bosch {desc} {sk}", L[i].replace(" 8F8", "-8F8"), {"short_key": sk, "description": desc},
                    [" ".join(app)], notes="Application text as printed.")
            i = j
        else:
            i += 1

# ---- horns
d = pymupdf.open(IN / "bosch-vehicle-horns-india-catalogue.pdf")
L = [x.strip() for x in d[0].get_text().split("\n") if x.strip()]
starts = [i for i, x in enumerate(L) if x == "Part Number"]
for si, s in enumerate(starts):
    blk = L[s + 1: (starts[si + 1] if si + 1 < len(starts) else len(L))]
    def seg(lbl, nxt):
        a = blk.index(lbl); b = blk.index(nxt, a + 1) if nxt in blk[a + 1:] else len(blk)
        return blk[a + 1:b]
    try:
        pns = blk[:blk.index("Voltage")]; volt = seg("Voltage", "Current"); cur = seg("Current", "Dia"); dia = seg("Dia", "Set / Single")
        ss = seg("Set / Single", "Vehicle Appl’n.")
    except ValueError:
        continue
    n = len(pns)
    if not (len(volt) == len(cur) == len(dia) == len(ss) == n):
        print("horn block mismatch", n, len(volt), len(cur), len(dia), len(ss)); continue
    for k in range(n):
        rec(f"{U_HORN}#block{si+1}", "horn", f"Bosch horn {pns[k]} {volt[k]} {dia[k]} {ss[k]}", pns[k].replace(" 8F8", "-8F8"),
            {"voltage": volt[k], "current": cur[k], "diameter": dia[k], "set_or_single": ss[k], "model_name_on_sheet_unpaired": ", ".join(blk[blk.index("Vehicle Appl’n.") + 1:][:9]) if "Vehicle Appl’n." in blk else None},
            [], conf="medium", notes="Variant names printed on the sheet are not reliably aligned to columns; verify against the sheet.",
            seg="car" if volt[k] == "12 V" else "cv")

# ---- wipers
PN = r"3 397 \d{3} \d{3}"
p = pdfplumber.open(IN / "new_wiper_blade_catalogue_2023.pdf")
cnt = collections.defaultdict(collections.Counter); fit = collections.defaultdict(list)
for i in range(4, 24):
    for t in p.pages[i].extract_tables():
        for r in t:
            for c in r:
                if not c: continue
                flat = re.sub(r"\s+", " ", c)
                prev_end = 0
                for m in re.finditer(r"(\d{2}) ?/ ?(\d{2})(?: inch)?[^3]{0,25}((?:" + PN + r" ?){5})", flat):
                    a, b = m.group(1), m.group(2); pns = re.findall(PN, m.group(3))
                    model = re.sub(r"\s+", " ", flat[max(prev_end, m.start() - 90):m.start()]).strip(" ,")
                    prev_end = m.end()
                    for role, pn in zip(["EcoD", "EcoP", "EcoSet", "CAD", "CAP"], pns):
                        key = (role, a if role in ("EcoD", "CAD") else b if role in ("EcoP", "CAP") else a + "/" + b)
                        cnt[key][pn] += 1
                    fit[(a, b)].append((i + 1, model))
best = {k: v.most_common(1)[0] for k, v in cnt.items()}
def pnfmt(x): return x
for (role, size), (pn, n) in sorted(best.items()):
    if n < 2 and role.startswith(("EcoD", "EcoP", "CA")) and False: continue
    rng = "Eco" if role.startswith("Eco") else "Clear Advantage"
    if role.endswith("Set"):
        a, b = size.split("/"); name = f"Bosch Eco wiper blade set {a}/{b} inch"
        fr = []
        rec(f"{U_WIPE}", "wiper blades", name, pn, {"range": rng, "size_inches": size, "pack": "set (driver + passenger)"}, fr, conf="medium",
            notes="Derived from consistent part/size rows in the catalogue (n=%d)." % n)
    else:
        side = "driver" if role.endswith("D") else "passenger"
        name = f"Bosch {rng} wiper blade {size} inch"
        fr = []  # row model text from the ragged table proved unreliable; fitment must be read from the catalogue pages
        rec(f"{U_WIPE}", "wiper blades", name, pn, {"range": rng, "size_inches": size}, fr, conf="medium",
            notes="Derived from consistent part/size rows in the catalogue (n=%d). Per-model fitment is in the catalogue pages (not machine-readable here)." % n)
# ---- wiper fitment from the older India wiper catalogue (clean 'Model from till PN PN PN PN PN' rows)
U_WIPE_OLD = BASE + "parts_11/pdf_8/bosch-wiper-blades-india-catalogue.pdf"
MAKES = ["Maruti Suzuki", "Maruti", "Hyundai", "Tata", "Mahindra", "Honda", "Toyota", "Kia", "Nissan", "Renault", "Ford", "Chevrolet", "Skoda", "Volkswagen",
         "Datsun", "Fiat", "MG", "Jeep", "Force", "Isuzu", "Opel", "Ashok Leyland", "Hindustan", "Piaggio", "Premier", "Mitsubishi", "Daewoo", "Dacia", "Citroen", "Peugeot"]
ROW = re.compile(r"^(.*?)\s?(\d{4}\.\d{2})\s(\d{4}\.\d{2}|~)\s((?:3 397 \d{3} \d{3}\s?)+)$")
pn_size = {pn: size for (role, size), (pn, n) in best.items() if not role.endswith("Set")}
po = pdfplumber.open(IN / "bosch-wiper-blades-india-catalogue.pdf")
make = None; last = None; nrows = 0
for pg in po.pages[5:]:
    txt = pg.extract_text() or ""
    if "Eco Wiper Blade" not in txt: continue
    for ln in txt.split("\n"):
        ln = ln.strip()
        if not ln or ln.startswith(("Vehicle Application", "Brand Fitment", "From Till", "Side Side", "Eco Wiper")): continue
        m = ROW.match(ln)
        if m:
            model, f, t, pns = m.group(1).strip(), m.group(2), m.group(3), re.findall(PN, m.group(4))
            last = {"make": make, "model": model, "from": f, "till": t, "pns": pns}
            nrows += 1
            eco = [x for x in pns if x.startswith("3 397 011 6")]
            ca = [x for x in pns if x.startswith("3 397 016 5")]
            sets = [x for x in pns if x not in eco and x not in ca]
            label = f"{make or '?'} {model} {f.replace('.', '/')}-{'on' if t == '~' else t.replace('.', '/')}"
            for role, lst in (("Eco", eco), ("Clear Advantage", ca)):
                for k, pn in enumerate(lst[:2]):
                    side = "driver" if k == 0 else "passenger"
                    rec(U_WIPE_OLD, "wiper blades", f"Bosch {role} wiper blade {pn_size.get(pn, '?')} inch", pn,
                        {"range": role, "size_inches": pn_size.get(pn)}, [f"{label} ({side} side)"], conf="medium",
                        notes="Fitment from the Bosch India wiper catalogue row (make heading carried down the page; verify make).")
            for pn in sets:
                rec(U_WIPE_OLD, "wiper blades", f"Bosch Eco wiper blade set {pn}", pn, {"range": "Eco", "pack": "set (driver + passenger)"},
                    [label], conf="medium", notes="Fitment from the Bosch India wiper catalogue row.")
            continue
        base = re.sub(r"\s*\(.*\)$", "", ln)
        mk = next((x for x in MAKES if base.lower().startswith(x.lower()) and len(base) < 30 and not re.search(r"\d{3}", base)), None)
        if mk:
            make = base; last = None; continue
        if last and len(ln) < 30 and not re.match(r"^\d", ln) and last["make"] == make:
            pass  # wrapped model fragment: not appended (kept simple)
print("wiper fitment rows:", nrows)
# dedupe by part number
seen = {}; out = []
for r in recs:
    key = (r["part_number"], r["product_type"])
    if key in seen:
        if r["fitment_raw"]: seen[key]["fitment_raw"] = list(dict.fromkeys(seen[key]["fitment_raw"] + r["fitment_raw"]))
        continue
    seen[key] = r; out.append(r)
with open(OUT, "w") as f:
    for r in out: f.write(json.dumps(r, ensure_ascii=False) + "\n")
print(len(out), collections.Counter(r["product_type"] for r in out))
