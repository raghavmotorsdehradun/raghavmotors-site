#!/usr/bin/env python3 -I
"""r4 Bardahl India (ELVI Bardahl India Pvt Ltd official site) -> research/r4-bardahl.jsonl
Reads cached HTML pages in inputs/r4/bardahl/ (saved from elvibardahl.com listing pages)."""
import json, re, sys, html
from pathlib import Path
from urllib.parse import quote
ROOT = Path(__file__).resolve().parent.parent
IN = ROOT / "inputs/r4/bardahl"
PAGES = {  # file -> (url, product_type, section)
 "motor-oils.html": ("https://www.elvibardahl.com/subcategory/after-market-retail/motor-oils", None, "retail"),
 "additives.html": ("https://www.elvibardahl.com/subcategory/after-market-retail/additives", "additive", "retail"),
 "radiator-coolants.html": ("https://www.elvibardahl.com/subcategory/after-market-retail/radiator-coolants", "coolant", "retail"),
 "oem-additives.html": ("https://www.elvibardahl.com/subcategory/after-market-oem-dealerships/additives", "additive", "oem"),
}
# car-oil cards to keep (others are bike/tractor/diesel-heavy duty)
CAR_OILS = {"Polar N (SAE 10W-40)","Syn-Polar N (SAE 5W-30)","MVPN (SAE 5W-30)","UltraSyn-Polar N (SAE 5W-40)","MVPN (SAE 5W-40)","Power DI (SAE 15W 40)","Power DF+ (SAE 20W 40)"}
def clean(t): return re.sub(r"\s+"," ",html.unescape(t)).strip()
def cards(h):
    h = re.sub(r"<script.*?</script>|<style.*?</style>","",h,flags=re.S)
    out=[]
    for m in re.finditer(r'<img src="([^"]*?/images/product/[^"]+)" alt="([^"]*)"[^>]*>(.*?)(?=<img src="[^"]*?/images/product/|Latest news|$)',h,flags=re.S):
        img,alt,body=m.groups()
        txt=re.sub(r"<[^>]+>","\n",body); lines=[clean(x) for x in txt.split("\n")]; lines=[x for x in lines if x and x not in("View Details","X","Read More","Close","Features","FEATURES")]
        out.append((img,clean(alt),lines))
    seen=set(); res=[]
    for c in cards_dedupe(out): res.append(c)
    return res
def cards_dedupe(out):
    merged={}
    for img,alt,lines in out:
        if alt in merged: merged[alt][1].extend(lines)
        else: merged[alt]=[img,list(lines)]
    for alt,(img,lines) in merged.items(): yield img,alt,lines
def norm_pack(x):
    m=re.match(r"([\d.]+)\s*(.*)",x.strip()); n,u=m.groups(); u=u.lower()
    u={"ltr":"L","l":"L","gms":"g","g":"g","ml":"ml"}[u]
    if u=="ml" and float(n)>=1000: return f"{float(n)/1000:g} L"
    return f"{n} {u}"
def main():
    recs=[]
    for fn,(url,ptype,section) in PAGES.items():
        p=IN/fn
        if not p.exists(): continue
        for img,alt,lines in cards(p.read_text(errors="ignore")):
            if fn=="motor-oils.html" and alt not in CAR_OILS: continue
            name=alt.strip()
            # lines[0] is name repeat, lines[1] tagline
            body=[l for l in lines if l!=name and l!=name.strip()]
            tagline=body[0] if body else None
            packs=[]
            if "Product Number / Pack Size" in body:
                i=body.index("Product Number / Pack Size")
                for l in body[i+1:]:
                    m=re.match(r"^([A-Z]*\d+[A-Z]?)\s*/\s*([\d.]+\s*(?:ML|ml|L|Ltr|g|gms|Gms|GMS))$",l)
                    if m: packs.append((m.group(1),norm_pack(m.group(2))))
            pt=ptype or ("engine oil")
            specs={}
            vm=re.search(r"(\d{1,2}W[- ]?\d{2})",name)
            if vm: specs["viscosity"]=vm.group(1).replace(" ","-") if "-" not in vm.group(1) else vm.group(1)
            if pt=="engine oil":
                low=(tagline or "").lower()
                if "fully synthetic" in low: specs["oil_type"]="Fully Synthetic"
                elif "premium synthetic" in low: specs["oil_type"]="Premium Synthetic"
                if "diesel" in low: specs["fuel"]="diesel"
            seg="car" if pt!="engine oil" or name.startswith(("Polar","Syn-","MVPN","UltraSyn")) else "unknown"
            imgurl=quote(img,safe=":/")
            base=dict(source="r4-bardahl-elvi-india",source_ref=url+("#"+quote(name)),source_type="web",brand="Bardahl",
                product_type=pt,alt_part_numbers=[],fitment=[],fitment_raw=[],fits_all_cars=False,vehicle_segment=seg,
                description_raw=(tagline[:300] if tagline else None),
                image_urls=[imgurl],image_files=[],confidence="high" if packs else "medium",
                notes="ELVI Bardahl India listing" + (" (OEM/dealer range)" if section=="oem" else "")+"; India product number as printed on the listing")
            if packs:
                for pn,ps in packs:
                    s=dict(specs); s["pack_size"]=ps
                    recs.append(dict(base,name_raw=f"Bardahl {name}, {ps}",part_number=pn,specs=s))
            else:
                recs.append(dict(base,name_raw=f"Bardahl {name}",part_number=None,specs=dict(specs),
                    notes=base["notes"]+"; no product number or pack size printed on the listing"))
    out=ROOT/"research/r4-bardahl.jsonl"
    out.write_text("".join(json.dumps(r,ensure_ascii=False)+"\n" for r in recs))
    print(len(recs),"records")
main()
