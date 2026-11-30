"""Castrol India car engine oils (MAGNATEC, EDGE, GTX) -> research/r3-castrol.jsonl. Needs consent cookie r_ind=true."""
import re, sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
from bs4 import BeautifulSoup
BASE = "https://www.castrol.com"
SRC = "web-castrol-in-r3"
HDR = re.compile(r"^Castrol (?:MAGNATEC|EDGE|GTX)\b.*\d{1,2}W-\d{2}.*$")

def lines(htm):
    s = BeautifulSoup(htm, "lxml")
    for x in s(["script", "style"]): x.decompose()
    L = [l.strip() for l in s.get_text("\n", strip=True).split("\n") if l.strip()]
    return L[L.index("Main Content"):]

def clean_desc(parts):
    out = []
    for p in parts:
        if re.search(r"\bRs\b|₹|Save fuel|Save up to|Savings basis|^\*+$|^\d$|^\^$", p): continue
        out.append(p)
    return " ".join(out)

imgs_all = {}
def run():
    out = []
    for fam, slug in [("MAGNATEC", "magnatec"), ("EDGE", "edge"), ("GTX", "gtx")]:
        url = f"{BASE}/en_in/india/home/products/our-brands/automotive/{slug}.html"
        htm = fetch(url, cookie="r_ind=true")
        imgs = [BASE + m for m in re.findall(r'(/content/dam/[^"\' ]*?(?:products/2026|highlander-packshots/pco)/[^"\' ]+?\.(?:png|jpg))(?:\.img[^"\' ]*)?["\' ]', htm)]
        imgs = list(dict.fromkeys(imgs)); imgs_all[slug] = imgs
        L = lines(htm)
        seen = set()
        for k, l in enumerate(L):
            if not HDR.match(l) or l in seen: continue
            if not any(x.startswith("Meets or exceeds") for x in L[k+1:k+3]): continue
            seen.add(l)
            j = k + 2
            specs_l = []
            while j < len(L) and not L[j].startswith(("Useful", "Type", "Product Data")):
                specs_l.append(L[j].lstrip("·").strip()); j += 1
            typ = None; desc = []; app = None
            for jj in range(j, min(j + 60, len(L))):
                if L[jj] == "Type": typ = L[jj+1]
                if L[jj] == "Description":
                    q = jj + 1
                    while q < len(L) and L[q] not in ("Application",) and not HDR.match(L[q]) and len(desc) < 4:
                        desc.append(L[q]); q += 1
                if L[jj] == "Application": app = L[jj+1]; break
                if jj > j and HDR.match(L[jj]) and L[jj] != l: break
            grade = re.search(r"\b(\d{1,2}W-\d{2})\b", l).group(1)
            low = l.lower()
            cand = [p for p in imgs if grade.lower() in p.lower()
                    and ("suv" in p.lower()) == ("suv" in low) and ("hybrid" in p.lower()) == ("hybrid" in low)
                    and ("diesel" in p.lower()) == ("diesel" in low) and ("euro" in p.lower()) == ("euro" in low)
                    and ("essential" in p.lower().replace("gtxessential", "essential")) == ("essential" in low)
                    and ("-t.jpg" in p.lower()) == low.endswith(" t")]
            pack = None
            if cand:
                pm = re.search(r"[-_](\d(?:_\d)?)l[-_.]", cand[0].lower())
                if pm: pack = pm.group(1).replace("_", ".") + " L"
            api = [s for s in specs_l if s.upper().startswith("API")]
            acea = [s for s in specs_l if s.upper().startswith("ACEA")]
            ilsac = [s for s in specs_l if s.upper().startswith("ILSAC")]
            oem = [s for s in specs_l if s not in api + acea + ilsac and not s.startswith("SAE")]
            fuel = None
            if app:
                a = app.lower()
                parts = [w for w in ("petrol", "diesel", "cng", "hybrid") if w in a]
                fuel = ", ".join(parts) or None
            if "Diesel" in l and not fuel: fuel = "diesel"
            ot = typ
            if not ot and "Essential" in l: ot = None
            elif not ot:
                ot = "Synthetic blend" if re.search(r"synthetic blend", " ".join(L[k:k+60]), re.I) and fam == "GTX" and "20W-50" not in l and "15W-40" not in l else ("Conventional / mineral" if fam == "GTX" else None)
            desc_t = clean_desc(desc)
            if not desc_t and app: desc_t = app
            if not desc_t and fam == "GTX":
                gl = " ".join(L[k-60:k+60]) if "Ultraclean" in l else " ".join(L)
                if "Ultraclean" in l:
                    desc_t = "Castrol GTX Ultraclean is a synthetic blend engine oil available in 5W-30 grade. Its double-action formula has been proven to clean away the sludge that can block engine oilways and helps prevent new sludge formation thanks to its synthetic technology."
                else:
                    desc_t = "Castrol GTX is a premium conventional motor oil that has been helping to extend engine life for over 50 years. It is specially engineered to prevent the harmful build-up of sludge."
            specs = {"viscosity": grade, "api": ", ".join(api) or None, "acea": ", ".join(acea) or None,
                     "ilsac": ", ".join(ilsac) or None, "oil_type": ot, "fuel": fuel,
                     "oem_approvals": "; ".join(oem) or None, "pack_size": pack, "range": fam,
                     "application": app}
            note = "Castrol India page prints no pack-size list or part numbers; pack_size is only the size shown in the packshot file name."
            fr = [o for o in oem if "approved" in o.lower()]
            out.append(rec(SRC, f"{url}#{re.sub(r'[^a-z0-9]+','-',l.lower())}", "Castrol", "engine oil", l,
                           specs=specs, images=cand, desc=desc_t or None, conf="medium", notes=note,
                           fitment_raw=fr))
    # GTX SUV has a different page layout (text printed on the GTX page: synthetic blend, API SL, ACEA A3/B4)
    gimgs = [p for p in imgs_all.get("gtx", []) if "gtxsuv-5w-30" in p]
    out.append(rec(SRC, f"{BASE}/en_in/india/home/products/our-brands/automotive/gtx.html#castrol-gtx-suv-5w-30", "Castrol", "engine oil", "Castrol GTX SUV 5W-30",
        specs={"viscosity": "5W-30", "api": "API SL", "acea": "ACEA A3/B4", "oil_type": "Synthetic blend", "fuel": "petrol, diesel", "range": "GTX"},
        images=gimgs, desc="Castrol GTX SUV is a synthetic blend engine oil available in 5W-30 grade. Its double-action formula has been proven to clean away the sludge that can block engine oilways and helps prevent new sludge. It is specially designed to tackle challenges of SUV engines which run under heavy loads and for long hours.",
        conf="medium", notes="Page prints no pack-size list or part numbers. Fuel taken from the page text (gasoline and diesel engines under heavy load)."))
    # Castrol India product finder (same API the site's "What oil for my car?" page uses): products not on the three range pages
    FB = "https://www.castrol.com/castrol-global-oil-selector-maps/api/oil-selector-experience-api/api/v1"
    allp = jget(FB + "/products/all", ["countryCode: IND", "languageCode: ENG"]) or []
    norm = lambda n: re.sub(r"[^a-z0-9]", "", n.lower().replace("castrol", ""))
    have = {norm(r["name_raw"]) for r in out}
    added = 0
    for p in allp:
        if p["productCategoryId"] not in (21, 1, 2, 3): continue
        nm = p["name"].strip()
        if not nm.lower().startswith("castrol"): nm = "Castrol " + nm.upper().replace("MAGNATEC", "MAGNATEC") if not nm.startswith("Magnatec") else "Castrol " + nm.replace("Magnatec", "MAGNATEC")
        if norm(nm) in have: continue
        d = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", p["description"].split("<tr>")[0])).strip()
        sp = re.search(r"Specifications/Approvals:.*?</b></td></tr>(.*)", p["description"], re.S)
        items = []
        if sp:
            txt = re.sub(r"<[^>]+>", " ", sp.group(1)); items = [x.strip() for x in re.split(r"[•\n]", txt) if x.strip()]
        api = [x for x in items if x.upper().startswith("API")]; acea = [x for x in items if x.upper().startswith("ACEA")]; ilsac = [x for x in items if x.upper().startswith("ILSAC")]
        oem = [x for x in items if x not in api + acea + ilsac]
        if not api: api = list(dict.fromkeys(re.findall(r"API [A-Z]{2}(?:-\d)?(?:/[A-Z]{2}(?:-\d)?)?(?: Plus)?", d)))
        if not acea: acea = list(dict.fromkeys(re.findall(r"ACEA [A-Z]\d(?:/[A-Z]\d(?:-\d+)?)?(?:, ?[A-Z]\d)?", d)))
        gr = re.search(r"\b(\d{1,2}W-\d{2})\b", nm)
        low = d.lower()
        fuel = ", ".join(w for w in ("petrol", "diesel", "cng", "hybrid") if w in low) or None
        ot = "full synthetic" if re.search(r"full synthetic", low) else ("synthetic blend" if "synthetic blend" in low else ("conventional / mineral" if "conventional" in low else None))
        pm = re.search(r"[-_ ](\d(?:\.\d)?)\s?l\b|[-_](\d)l[-_.]", p["packartUrl"].lower())
        pack = (pm.group(1) or pm.group(2)) + " L" if pm else None
        out.append(rec(SRC, f"{BASE}/en_in/india/home/product-finder.html#product-{p['id']}", "Castrol", "engine oil", nm,
            specs={"viscosity": gr.group(1) if gr else None, "api": ", ".join(api) or None, "acea": ", ".join(acea) or None, "ilsac": ", ".join(ilsac) or None,
                   "oil_type": ot, "fuel": fuel, "oem_approvals": "; ".join(oem) or None, "pack_size": pack, "range": nm.split()[1]},
            images=[p["packartUrl"]], desc=d[:500], conf="medium",
            notes="From Castrol India product finder (/castrol-global-oil-selector-maps API, country IND); no pack list or part numbers; pack_size only from packshot file name where it shows one."))
        added += 1
    print("finder products added", added, "of", len(allp))
    write("r3-castrol", out)
if __name__ == "__main__": run()
