"""Mobil India passenger-car oils (engine, ATF, gear) -> research/r3-mobil.jsonl; OEM recommendation pages -> cache for recommendations."""
import re, sys, gzip, json
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
from bs4 import BeautifulSoup
SM = "https://www.mobil.co.in/en-IN/-/media/files/wep/sitemapxml/mobil-in/sitemap-en-in-pages-0.gz?sc_lang=en-in&hash=F25763F2B432163D7657D2A06333BEAF"
BASE = "https://www.mobil.co.in"
ENG = re.compile(r"oil-lubricants/(mobil-1-(?!v-twin)|mobil-1$|mobil-super-(all|1000|3000|friction)|mobil-special-20w|mobil-diesel-special|mobil-super-diesel)")
OTH = re.compile(r"oil-lubricants/(mobil-atf|mobil-dexron|mobilube-(gx|ls|fe|hd|sh))")
ORG = re.compile(r"^[A-Za-z./ ]{1,18}$")
EXCL_SLUG = re.compile(r"moto|4t|racing|v-twin|2t|delvac|gas-engine")

def page_lines(h):
    s = BeautifulSoup(h, "lxml")
    for x in s(["script", "style"]): x.decompose()
    L = [l.strip() for l in s.get_text("\n", strip=True).split("\n") if l.strip()]
    i = next(k for k, l in enumerate(L) if l.startswith("All website features"))
    return L[i + 3:]

def pairs(block):
    out, k = [], 0
    while k < len(block):
        l = block[k]
        if k + 1 < len(block) and not re.search(r"\d", l) and (l.isupper() or l in ("API", "ILSAC", "ACEA", "GM", "JASO")) and len(l) <= 18 and l != "API SN Resource Conserving":
            out.append(f"{l} {block[k+1]}"); k += 2
        else:
            out.append(l); k += 1
    return out

def run():
    xml = gzip.decompress(fetch(SM, binary=True)).decode()
    urls = [u for u in re.findall(r"<loc>([^<]+)", xml) if "/our-products/oil-lubricants/" in u]
    sel = [u for u in urls if (ENG.search(u) or OTH.search(u)) and not EXCL_SLUG.search(u)]
    out, skipped = [], []
    for u in dict.fromkeys(sel):
        L = page_lines(fetch(u))
        name = L[0].replace("™", "").strip()
        kind = L[1].strip()
        txt = " ".join(L)
        ai = next((k for k, l in enumerate(L) if l == "Applications"), None)
        app = ""
        if ai:
            seg_ = []
            for x in L[ai + 1: ai + 8]:
                if x.startswith(("Specifications and Approvals", "Properties and")): break
                seg_.append(x)
            app = " ".join(seg_)
        if re.search(r"mobil-diesel-special|mobil-super-diesel|mobilube-hd|series$|mobilube-gx$|mobil-super-1000$|mobil-super-1000-x2$", u):
            skipped.append((u, "truck / series page")); continue
        si = next((k for k, l in enumerate(L) if l == "Specifications and Approvals"), None)
        ei = next((k for k, l in enumerate(L) if l.startswith("Properties and Specifications")), None)
        block = L[si + 1: ei] if si and ei else []
        block = [b for b in block if not b.startswith(("This product has", "This product is recommended", "This product meets"))]
        items = pairs(block)
        TOK = re.compile(r"API (?:SP|SN|SM|SL|SJ|SH|SG|SF|SQ|CK-4|CJ-4|CI-4|CH-4|CG-4|CF-4|CF-2|CF|CE|CD|GL-\d)(?: PLUS)?(?: RESOURCE CONSERVING)?(?: Engine Test Requirements?)?", re.I)
        api, rem = [], []
        for x in items:
            if x.upper().startswith("API"):
                api += TOK.findall(x)
                r_ = TOK.sub("", x).strip(" ;")
                if r_ and r_.upper() != "API": rem.append(r_)
        api = list(dict.fromkeys(a.strip() for a in api))
        items = [x for x in items if not x.upper().startswith("API")] + rem
        acea = [x for x in items if x.upper().startswith("ACEA")]
        ilsac = [x for x in items if x.upper().startswith("ILSAC")]
        oem = [x for x in items if x not in acea + ilsac]
        desc = next((x for x in L[2:10] if len(x) > 60 and not x.startswith(("Safety", "Product Data", "Select", "Viewing", "Documents"))), None)
        low = (kind + " " + name).lower()
        if "atf" in low or "automatic transmission" in low or "dexron" in low: ptype = "atf"
        elif "gear" in low or "mobilube" in low: ptype = "gear oil"
        else: ptype = "engine oil"
        otype = None
        if "full synthetic" in low: otype = "full synthetic"
        elif "synthetic technology" in low or "synthetic blend" in low: otype = "semi synthetic"
        elif "synthetic" in low and ptype == "engine oil": otype = "synthetic (as printed: " + kind + ")"
        elif ptype == "engine oil" and "mineral" in low: otype = "mineral"
        a = app.lower()
        fuel = ", ".join(w for w in ("petrol", "gasoline", "diesel", "cng", "natural gas") if w in a) or (("diesel" if "diesel" in low else None))
        vis = re.search(r"\b(\d{1,2}W-?\d{2})\b", name)
        v = vis.group(1) if vis else None
        if v and "W-" not in v: v = v.replace("W", "W-")
        if not v and ptype == "gear oil":
            g = re.search(r"\b(\d{2}W(?:-\d{2,3})?)\b", name)
            v = g.group(1) if g else None
        if (ptype == "engine oil" and not v) or name.lower().endswith("series"):
            skipped.append((u, "family/series page without a single grade")); continue
        slug = u.rsplit("/", 1)[1]
        cands = re.findall(r"/-/media/project/wep/mobil/mobil-in/callouts-and-crosslinks/[^\"' ]*?\.(?:jpg|png)", fetch(u))
        cands = [c for c in dict.fromkeys(cands) if "/amazon" not in c and "/flipkart" not in c]
        sq = [c for c in cands if "319x319" in c or "square" in c] or [c for c in cands if "1200x630" not in c]
        sq = [BASE + c for c in sq][:1]
        pack = None
        pm = re.search(r"-(\d{1,2})l(?:-|$)", " ".join(cands))
        if pm: pack = pm.group(1) + " L"
        fr = [x for x in oem if re.search(r"tata|maruti|hyundai|honda|passenger car", x, re.I)]
        out.append(rec("web-mobil-in-r3", u, "Mobil", ptype, name, fitment_raw=fr,
            specs={"viscosity": v, "api": "; ".join(api) or None, "acea": "; ".join(acea) or None, "ilsac": "; ".join(ilsac) or None,
                   "oil_type": otype, "product_class_as_printed": kind, "fuel": fuel or None, "oem_approvals": "; ".join(oem) or None,
                   "pack_size": pack, "application": app[:300] or None},
            images=sq, desc=desc, conf="medium",
            notes="Official Mobil India page; no pack-size list or part numbers printed" + ("; pack size only from image folder name" if pack else "") + "."))
    # X2 family page lists 15W-40 and 20W-50; 20W-50 has its own page above, 15W-40 only here
    u = BASE + "/en-in/our-products/oil-lubricants/mobil-super-1000-x2-15w-40"
    L = page_lines(fetch(u))
    if L and "15W-40" in L[0]:
        ai = next((k for k, l in enumerate(L) if l == "Applications"), None)
        si = next((k for k, l in enumerate(L) if l == "Specifications and Approvals"), None)
        ei = next((k for k, l in enumerate(L) if l.startswith("Properties and Specifications")), None)
        items = pairs([b for b in L[si + 1: ei] if not b.startswith("This product")]) if si and ei else []
        out.append(rec("web-mobil-in-r3", u, "Mobil", "engine oil", L[0].replace("™", ""),
            specs={"viscosity": "15W-40", "api": "; ".join(x for x in items if x.upper().startswith("API")) or None, "oem_approvals": "; ".join(x for x in items if not x.upper().startswith("API")) or None,
                   "product_class_as_printed": L[1]}, desc=L[2] if len(L[2]) > 40 else None, conf="medium",
            notes="Official Mobil India page; no pack sizes or part numbers printed."))
    write("r3-mobil", out)
    print("skipped", skipped)
if __name__ == "__main__": run()
