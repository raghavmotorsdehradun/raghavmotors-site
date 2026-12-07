"""R5: Bosch India brakes catalogue (shop folder copy, 19 pp, Apr 2022) and the Bosch horn sheet.
Earlier rounds (research/bosch.jsonl) took pad kits and shoe kits whose part number had no '*' mark. This script adds:
 - the starred pad/shoe kits (ceramic, coated red, new Honda/Toyota/Suzuki rows) that were skipped,
 - brake discs, wheel cylinder assemblies and kits, liner kits, brake fluid, and the actuation parts (master cylinders, clutch master/slave
   cylinders, boosters, kits) as one record per part number (applications from every section merged into fitment_raw),
 - horns: per-model names for the horn sheet are on page 1 only as an unaligned list, so no new horns (see notes).
The MRP column is never read. Run from catalogue/: python3 -I extractors/r5_bosch_brakes.py"""
import json, re, sys, warnings
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
warnings.filterwarnings("ignore")
import pymupdf
from r5_common import ROOT, base, write

PDF = ROOT / "inputs/r5/bosch_automotive_india_brakes_catalogue.pdf"
SRC = "r5-bosch-brakes-pdf"
PNRE = re.compile(r"^\*?((?:F 002 H\d\d|0 986 A[A-Z]\d|0 204|0 986|0 \d{3}) \d{3}(?: \d{3})?)[- ](\w{3})$", re.I)
PRICE = re.compile(r"^[\d,]+\.\d\d$")
KEY = re.compile(r"^[A-Z]{2}\d{3,4}$")
SKIP_LINES = {"Part Number", "Short Key", "Description", "Application", "MRP (`)", "MRP (`) "}

def rows():
    d = pymupdf.open(PDF)
    out = []
    for pno in range(6, 16):
        L = [x.strip() for x in d[pno].get_text().split("\n") if x.strip()]
        head = None; i = 0
        while i < len(L):
            m = PNRE.match(L[i])
            if m:
                j = i + 1; body = []
                while j < len(L) and not PNRE.match(L[j]) and not PRICE.match(L[j]):
                    body.append(L[j]); j += 1
                skip_price = 1 if j < len(L) and PRICE.match(L[j]) else 0
                out.append((pno + 1, head, m.group(1), m.group(2).upper(), body, L[i].startswith("*")))
                i = j + skip_price
            else:
                if not re.fullmatch(r"[\d,.\s]+", L[i]) and L[i] not in SKIP_LINES and not PRICE.match(L[i]): head = L[i]
                i += 1
    return out

def pn_fmt(core, suf): return f"{core}-{suf}"

LCV = re.compile(r"\b(Ace|Super Ace|Venture|207|407|608|609|709|Dost|Ap[eé]|Maxximo|Gio\b|Alfa|Jeeto|Supro|Trax|Max\b|Traveller|Winger|Judo|Cruiser|Gama|Excel|FC ?1\d\d|Magic|Iris|Zip|Mega|RTV|Contessa|Isuzu|Pushpak|Trekker|Sumo|Safari|Camper|Commander|Armada|Jeep|Bolero|Tavera|M4|Xenon|Super Carry|Spacio|Quanto|Interim)\b", re.I)
CV = re.compile(r"\b(407|608|609|709|Dost|Ap[eé]|FC ?1\d\d|RTV|Contessa|Isuzu|Pushpak|Trekker|BTL)\b", re.I)
GOODS = re.compile(r"\b(Ace|Super Ace|Venture|Dost|Ap[eé]|Gio\b|Alfa|Maxximo|Jeeto|Supro|Magic|Iris|Zip|Mega|Super Carry|Winger|Traveller|Max\b)\b", re.I)
def segment(text):
    if CV.search(text): return "cv"
    if GOODS.search(text): return "lcv"
    return "car"

def classify(desc):
    d = desc.lower()
    if "disc" in d and "brake" in d: return "brake disc"
    if re.search(r"w/c|wheel cylinder", d): return "wheel cylinder kit" if "kit" in d else "wheel cylinder"
    if "liner" in d or d in ("standard",) or "oversize" in d or d.startswith("std"): return "brake liner kit"
    if d.startswith("dot"): return "brake fluid"
    if "pad" in d: return "brake pads"
    if "shoe" in d: return "brake shoes"
    if "booster" in d: return "brake booster"
    if re.search(r"clutch master|\bcmc\b", d): return "clutch master cylinder kit" if "kit" in d else "clutch master cylinder"
    if re.search(r"clutch slave|\bcsc\b|\bcs\b", d): return "clutch slave cylinder kit" if "kit" in d else "clutch slave cylinder"
    if re.search(r"tmc|master", d): return "brake master cylinder kit" if "kit" in d else "brake master cylinder"
    if re.search(r"lspv|load sensing|valve", d): return "brake pressure valve"
    return "brake system part"

def parse_body(body):
    b = list(body); key = None
    if b and KEY.match(b[0]): key = b.pop(0)
    if not b: return key, "", []
    desc = b.pop(0)
    while b and (desc.count("(") > desc.count(")") or b[0] in ("Frt.", "Rr.", "mm)") or b[0].startswith("mm")):
        desc += " " + b.pop(0)
    if desc == "Brake Disc Rh." or desc == "Brake Disc Lh.": pass
    return key, desc, b

existing = set()
for f in ["bosch.jsonl", "r3-bosch.jsonl"]:
    for l in open(ROOT / "research" / f):
        existing.add(json.loads(l)["part_number"].replace(" ", "").upper())

by_pn = {}
for page, head, core, suf, body, star in rows():
    key, desc, app = parse_body(body)
    if not desc: continue
    pn = pn_fmt(core, suf)
    flat = pn.replace(" ", "").upper()
    if flat in existing and not star:  # already extracted by web_groupa_bosch.py (pad/shoe kits)
        continue
    ctx = (head or "")
    if head and (head.startswith("Foundation Mechanism") or head == "MRP"): ctx = ""
    apptext = re.sub(r"\s+", " ", " ".join(app)).strip()
    if desc.startswith("DOT"):
        apptext = ""
    ent = by_pn.setdefault(pn, {"key": key, "desc": desc, "apps": [], "pages": set(), "ctx": set(), "star": star})
    ent["pages"].add(page)
    if not apptext: txt = ""
    elif not ctx or ctx.lower() in apptext.lower(): txt = apptext
    elif apptext.lower() in ctx.lower(): txt = ctx
    else: txt = f"{ctx}: {apptext}"
    if txt and txt not in ent["apps"]: ent["apps"].append(txt)
    if ctx: ent["ctx"].add(ctx)

recs = []
for pn, e in by_pn.items():
    desc = e["desc"]; pt = classify(desc)
    allapp = " ".join(e["apps"])
    seg = segment(allapp + " " + " ".join(e["ctx"])) if pt != "brake fluid" else "car"
    specs = {"short_key": e["key"], "description": desc}
    m = re.search(r"DOT\s*(\d)\D+(\d+)\s*ml", desc)
    if m: specs.update({"dot_grade": f"DOT {m.group(1)}", "pack_size": f"{m.group(2)} ml"})
    m = re.search(r"\(([\d.]+)\s*mm\)", desc)
    if m: specs["bore_mm"] = m.group(1)
    if re.search(r"(?i)ceramic", desc + allapp): specs["compound"] = "ceramic"
    if re.search(r"(?i)coated red", desc): specs["finish"] = "coated (red)"
    if re.search(r"(?i)\b(frt|front)\b", desc): specs["position"] = "front"
    elif re.search(r"(?i)\b(rr|rear)\b", desc): specs["position"] = "rear"
    pages = ",".join(f"p{p}" for p in sorted(e["pages"]))
    dn = desc if (pt != "brake liner kit" or "liner" in desc.lower()) else f"Brake liner kit ({desc})"
    first = e["apps"][0] if e["apps"] else ""
    if pt == "brake fluid": name = f"Bosch brake fluid {desc}"
    elif first and len(first) <= 55 and pt in ("brake pads", "brake shoes", "brake disc", "wheel cylinder", "wheel cylinder kit", "brake liner kit"):
        name = f"Bosch {dn} for {first}"
    else:
        name = f"Bosch {dn}" + (f" ({e['key']})" if e["key"] else f" {pn}")
    recs.append(base(SRC, f"{PDF.name}#{pages}", "pdf", "Bosch", pt, name[:120], pn, specs=specs, fitment_raw=e["apps"],
                     fits_all_cars=(pt == "brake fluid"), vehicle_segment=seg, confidence="high" if e["apps"] or pt == "brake fluid" else "medium",
                     notes="Bosch Braking Systems catalogue, Version 2, April 2022 (MRP column not read). Application text as printed; "
                           "section headings (vehicle make/model groups) prefixed where they add the make." + (" Part number is starred in the catalogue (newer line)." if e["star"] else "")))
write(ROOT / "research/r5-bosch-brakes.jsonl", recs)
import collections
print(collections.Counter(r["product_type"] for r in recs)); print(collections.Counter(r["vehicle_segment"] for r in recs))
