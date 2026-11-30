"""Motul India (motul.com/en-IN) car oils & fluids from product pages' __NEXT_DATA__ -> research/r3-motul.jsonl.
One record per variant (pack size + Motul SKU). Segments kept: Auto, Multi Segment, unclassified (filtered by name)."""
import re, sys, json
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
B = "https://www.motul.com"
KEEP_SEG = {"Auto", "Multi Segment", "", "Not Classif."}
SKIP_NAME = re.compile(r"TEKMA|BIOCLEAN|EZ LUBE|RAT REPELLENT|IRIX|UTTO|\bAPP\b|CNGPP|CNG PP|GREASE|CLEAN|SPRAY|CHAIN|\bSCOOTER|\b4T\b|\b2T\b|MOTO|ATV|KART|RACING", re.I)

def ptype_of(name, desc):
    n = (name + " " + desc).lower()
    if "brake fluid" in n or "dot 4" in n or "dot 3" in n or "dot 5" in n: return "brake fluid"
    if "coolant" in n or "auto cool" in n or "inugel" in n or "antifreeze" in n: return "coolant"
    if "cvtf" in n or "dctf" in n or "atf" in n or "multi atf" in n or "transmission fluid" in n: return "atf"
    if "cng" in n: return "engine oil"
    if "gear" in n: return "gear oil"
    if "lhm" in n: return "other fluid"
    return "engine oil"

def run():
    t = fetch(B + "/sitemaps/en-IN/sitemap.xml")
    ids = [u.rsplit("/", 1)[1] for u in re.findall(r"<loc>([^<]+)", t) if re.search(r"/products/\d+$", u)]
    out, skipped = [], []
    for i in ids:
        u = f"{B}/en-IN/products/{i}"
        h = fetch(u)
        m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', h, re.S)
        if not m: skipped.append((i, "no data")); continue
        pp = json.loads(m.group(1))["props"]["pageProps"]
        pd = pp.get("productData")
        if not pd: skipped.append((i, "no productData")); continue
        v = lambda k: (pd.get(k) or {}).get("value", "") if isinstance(pd.get(k), dict) else ""
        name = v("name").strip(); desc = re.sub(r"<[^>]+>", " ", v("description")); desc = re.sub(r"\s+", " ", desc).strip()
        segs = {x["segment"]["value"] for x in pd["variants"]}
        if not (segs & KEEP_SEG) or SKIP_NAME.search(name):
            skipped.append((i, f"{name} {sorted(segs)}")); continue
        if not re.search(r"\d{1,2}W-?\d{2}|CVTF|DCTF|COOL|DOT|LHM|GEAR|ATF|INUGEL|CNG", name.upper()):
            skipped.append((i, f"{name} (no car-oil marker)")); continue
        ptype = ptype_of(name, desc)
        low = (name + " " + desc).lower()
        vis = re.search(r"\b(\d{1,2}W-?\d{2})\b", name)
        vs = vis.group(1) if vis else None
        if vs and "W-" not in vs: vs = vs.replace("W", "W-")
        if ptype == "gear oil" and not vs:
            g = re.search(r"\b(\d{2}W-?\d{2,3})\b", name)
            vs = g.group(1) if g else None
        otype = None
        if re.search(r"fully synthetic|100% synthetic|full synthetic", low): otype = "full synthetic"
        elif re.search(r"semi[- ]synthetic|technosynth", low): otype = "semi synthetic"
        elif "mineral" in low: otype = "mineral"
        elif "synthetic" in low: otype = "synthetic (as printed)"
        fuel = ", ".join(w for w in ("petrol", "gasoline", "diesel", "cng") if re.search(r"\b" + w + r"\b", low)) or None
        api = ", ".join(dict.fromkeys(re.findall(r"API\s*[A-Z]{2}(?:[-‑]\d)?(?:/[A-Z]{2}(?:[-‑]\d)?)?", desc))) or None
        acea = ", ".join(dict.fromkeys(re.findall(r"ACEA\s*[A-Z]\d(?:/[A-Z]\d)?", desc))) or None
        imgs = []
        for g in (pp.get("gallery") or {}).values():
            imgs += [x["src"] for x in g if x.get("mediaType") == "image"]
        variants = pd["variants"] or [None]
        for var in variants:
            q = (var or {}).get("quantity", {}).get("value", "") if var else ""
            sku = (var or {}).get("sku", {}).get("value", "") if var else ""
            seg = (var or {}).get("segment", {}).get("value", "") if var else ""
            if var and seg not in KEEP_SEG: continue
            if var and not q: continue  # variant without a printed pack size (SKU only): cannot make a pack-size record
            pack = re.sub(r"^(\d+(?:\.\d+)?)\s*L$", r"\1 L", q) if q else None
            if q and q.upper().endswith("L") and re.match(r"^0\.\d+L$", q.upper()):
                pack = f"{int(round(float(q[:-1]) * 1000))} ml"
            vimgs = [x for x in imgs if sku and sku in x] or ([x for x in imgs if not sku] if not sku else []) or imgs[:1]
            specs = {"viscosity": vs, "api": api, "acea": acea, "oil_type": otype if ptype == "engine oil" else None, "fuel": fuel,
                     "oem_approvals": v("approvals") or None, "pack_size": pack, "emg_id": i,
                     "standard": (re.search(r"DOT\s?\d(?:\.\d)?", name.upper()).group(0) if ptype == "brake fluid" and re.search(r"DOT\s?\d", name.upper()) else None)}
            out.append(rec("web-motul-in-r3", u, "Motul", ptype, name,
                specs=specs, images=vimgs, desc=desc[:500] or None, pn=sku or None,
                conf="medium" if (vs or ptype != "engine oil") else "low",
                segment=("unknown" if "CNG" in name.upper() else "car"),
                notes="Motul India product page. part_number is Motul's printed SKU for this pack size. Page prints no API/ACEA/approval fields (empty) so only what the description text states is captured." + (" " + "segment " + seg if seg else "")))
    write("r3-motul", out)
    print("skipped", skipped)
if __name__ == "__main__": run()
