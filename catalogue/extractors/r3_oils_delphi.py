"""Delphi (DRiV / Delphi Technologies aftermarket, Asia Pacific site) lubricants & fluids -> research/r3-delphi.jsonl.
The APAC site has no India-only lubricant page; it prints range descriptions, one coolant pack size and a brake-fluid size list."""
import re, sys, html
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
from bs4 import BeautifulSoup
B = "https://www.delphiautoparts.com"
P = B + "/apac/products-and-technologies/engine-oils"

def lines(u):
    h = fetch(u); s = BeautifulSoup(h, "lxml")
    for x in s(["script", "style"]): x.decompose()
    return [l.strip() for l in s.get_text("\n", strip=True).split("\n") if l.strip()], h

def between(L, a, b):
    i = L.index(a); j = next(k for k in range(i + 1, len(L)) if L[k] == b or L[k].startswith(b))
    return L[i + 1:j]

def run():
    out = []; S = "web-delphi-apac-r3"
    L, h = lines(P)
    img_oil = B + "/images/default-source/engine-oild2f6cd3833984492b878d5e796829f98.png"
    pp = L.index("Prestige Plus"); p = L.index("Prestige")
    d1 = L[pp + 2]; d2 = L[p + 2]
    note = "Delphi APAC page (no India-specific page); no viscosity, API/ACEA, pack sizes or part numbers printed for engine oils."
    out.append(rec(S, P + "#prestige-plus", "Delphi", "engine oil", "Delphi Prestige Plus Fully Synthetic Engine Oil",
        specs={"oil_type": "full synthetic", "range": "Prestige Plus"}, images=[img_oil], desc=d1, conf="low", notes=note))
    out.append(rec(S, P + "#prestige", "Delphi", "engine oil", "Delphi Prestige Semi Synthetic Engine Oil",
        specs={"oil_type": "semi synthetic", "range": "Prestige"}, images=[img_oil], desc=d2, conf="low", notes=note))
    # coolant
    Lc, hc = lines(P + "/coolant")
    oat = next(l for l in Lc if re.match(r"Delphi\s+OAT Coolant is", l.replace("\xa0", " ")))
    oat_d = re.sub(r"\s+", " ", oat)
    img_c = B + "/images/default-source/coolant.jpg"
    out.append(rec(S, P + "/coolant#oat", "Delphi", "coolant", "Delphi OAT Coolant",
        specs={"coolant_type": "OAT (Organic Acid Technology)", "pack_size": "4 L", "service_life": "up to 250,000 km or 54 months as printed"},
        images=[img_c], desc=oat_d.split(". ")[0] + ". " + oat_d.split(". ")[1] + ".", conf="medium",
        notes="Page states 'Supplied in a practical 4-litre packaging format'. Described for passenger cars and light-commercial vehicles."))
    hoat = next(l for l in Lc if l.startswith("Hybrid additive chemistry"))
    out.append(rec(S, P + "/coolant#hoat", "Delphi", "coolant", "Delphi HOAT Coolant",
        specs={"coolant_type": "HOAT (Hybrid Organic Acid Technology)"}, images=[img_c], desc=hoat, conf="low",
        notes="No pack size printed for HOAT."))
    # transmission oil text is printed in the related-products block on the coolant page
    m = re.search(r"Transmission Oil\s+(High performance automatic transmission fluid[^<]*?)Benefits:", html.unescape(re.sub(r"<[^>]+>", " ", hc)).replace("\xa0", " "))
    td = re.sub(r"\s+", " ", m.group(1)).strip() if m else None
    out.append(rec(S, P + "/transmission-oil", "Delphi", "atf", "Delphi Transmission Oil (automatic transmission fluid)",
        specs={}, images=[B + "/images/default-source/oil-1.png"], desc=td, conf="low",
        notes="Description from the range page; no grade/spec/pack printed."))
    # brake fluid
    Lb, hb = lines(P + "/brake-fluid")
    rng = next(l for l in Lb if l.startswith("Our range of glycol-ether"))
    packs = "250 ml; 500 ml; 1 L; 5 L; 20 L"
    img_b = B + "/images/default-source/brake-fluid-1-jpg.png"
    for nm, std in (("DOT 3", "DOT 3"), ("DOT 4", "DOT 4"), ("DOT 4 LV", "DOT 4 LV"), ("DOT 5.1", "DOT 5.1")):
        out.append(rec(S, P + "/brake-fluid#" + nm.lower().replace(" ", "-"), "Delphi", "brake fluid", f"Delphi Brake Fluid {nm}",
            specs={"standard": std, "pack_sizes_listed_for_range": packs}, images=[img_b],
            desc="Delphi's brake fluid has a higher specification than any other on the market. Full range of DOT3, DOT4, DOT4 LV and DOT5.1.", conf="low",
            notes="Page lists 250 ml, 500 ml, 1 L, 5 L and 20 L (bag in a box) bottles for the brake-fluid range as a whole, not per type, so no per-pack records written."))
    out.append(rec(S, P + "/brake-fluid#lhm-plus", "Delphi", "brake fluid", "Delphi Brake Fluid LHM+ (mineral oil based)",
        specs={"standard": "LHM+", "pack_sizes_listed_for_range": packs}, images=[img_b], desc=rng[:500], conf="low",
        notes="Mentioned on the range page as mineral-oil-based LHM+ (special systems)."))
    write("r3-delphi", out)
if __name__ == "__main__": run()
