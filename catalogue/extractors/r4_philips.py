"""r4: wider CTN probe (DiamondVision DV*, LUM-prefixed, more suffixes); only records NOT already in research/philips.jsonl are written.
Philips automotive lighting India (philips.co.in) via Philips' public PRX product API -> research/r4-philips.jsonl.
API: https://www.philips.co.in/prx/product/B2C/en_IN/CONSUMER/products/<CTN>.{summary,specification,assets}
CTNs are NOT listed in any sitemap, so we probe candidate CTNs (family code x pack suffix, plus codes seen on listing pages);
a candidate is kept only if the API answers success with a product title. Nothing is invented: unanswered codes are dropped.
No prices exist in this API; the EAN/ordering code are kept as alt numbers. 1 req/s, cached under cache/groupa/philips/.
Run: python3 -I extractors/web_groupa_philips.py"""
import json, time, hashlib, itertools
from pathlib import Path
import requests
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "inputs/r4/philips/prx"; CACHE.mkdir(parents=True, exist_ok=True)
OUT = ROOT / "research/r4-philips.jsonl"
UA = {"User-Agent": "Mozilla/5.0 (compatible; catalogue-bot)"}
API = "https://www.philips.co.in/prx/product/B2C/en_IN/CONSUMER/products/{}.{}"
BASES = {"12258": "H1", "12336": "H3", "12342": "H4", "12972": "H7", "12360": "H8", "12362": "H11", "12361": "H9", "9005": "HB3", "9006": "HB4",
         "12580": "H15", "12366": "H16", "9012": "HIR2", "12593": "H4/ECE 24V?", "13972": "H7 24V", "13342": "H4 24V"}
SUF = ["PRB1", "PRC1", "PRC2", "B1", "C1", "S2", "XVB1", "XVS2", "XVPS2", "XVPB1", "XVPC1", "CVB1", "CVSM", "CVPS2", "CVPB1", "WHVB1", "WHVS2", "RVS2", "RVB1",
       "RGTB1", "LLECOS2", "LLECOB1", "LLECOC1", "VPB1", "VPS2", "BVB1", "BVS2", "WVUB1", "WVUSM", "XVGB1", "XVGS2", "MDC1", "LLB1", "LLS2"]
LED = [c + s for c in ("11342", "11972", "11005", "11362", "11366", "11336", "12953", "12985") for s in ("ULX2", "UEX2", "XUX2", "BWX2", "UE2X2", "UL2X2", "ULB1")]
OTHER = ["12834UNIX2", "12825WLEDX1", "12498B2", "12499B2", "12961B2", "12821B2", "12496NAB2", "12499CP", "12066CP", "12821CP", "12256B2", "12929B2",
         "12036B2", "12335B2", "12961CP", "12498CP", "12040CP", "12594B2", "11499B2", "12346B2", "13821B2", "12341B2", "13258B2", "13972MDC1",
         "12874B2", "12256CP", "12256B1", "12961C1", "12498B1", "12499B1", "12821B1", "12496B2", "12827B2", "13496B2", "12850B2"]
SEEN = ["11336UE2X2", "129446000KX1", "12972RVS2", "12972XVGB1", "9005XVS2", "9006XVS2", "12342RGTB1", "12258XVPS2", "12972XVPS2", "12972XVS2", "12342XVPS2", "12342CVSM"]

def call(ctn, kind):
    f = CACHE / f"{ctn}.{kind}.json"
    if f.exists():
        t = f.read_text()
    else:
        time.sleep(1.0)
        try:
            t = requests.get(API.format(ctn, kind), headers=UA, timeout=30).text
        except Exception:
            return None
        f.write_text(t)
    try:
        j = json.loads(t)
    except Exception:
        return None
    return j.get("data") if j.get("success") else None

BASES2 = ["12258", "12336", "12342", "12972", "12360", "12362", "12361", "9005", "9006", "12580", "12366", "9012", "12636", "12569"]
SUF2 = "DVB1 DVS2 DVSM DVPB1 DVC1 XVPB1 XVPS2 XVPC1 XVS2 XVB1 PRB1 PRC1 PRS2 PRC2 PRSM CVB1 CVSM CVS2 CVPS2 WHVB1 WHVS2 WHVSM RVS2 RVB1 RGTB1 XVGB1 XVGS2 BVB1 BVS2 BVSM LLECOB1 LLECOS2 LLECOC1 VPB1 VPS2 VPC1 BWB1 C1 B1 S2 B2".split()
def main():
    known = {json.loads(l)["part_number"] for l in open(ROOT / "research/philips.jsonl")}
    cands = [b + x for b in BASES2 for x in SUF2] + ["LUM" + b + x for b in BASES2[:8] for x in "XVPB1 RGTB1 DVB1 CVB1 PRB1".split()]
    cands = [c for c in dict.fromkeys(cands) if c not in known]
    recs = []
    for ctn in cands:
        s = call(ctn, "summary")
        if not s or not s.get("productTitle"):
            continue
        if s.get("grpCode") != "AUTOMOTIVE_GR":
            continue
        spec = call(ctn, "specification") or {"csChapter": []}
        kv = {}
        for c in spec["csChapter"]:
            for i in c["csItem"]:
                kv.setdefault(i["csItemName"], [v["csValueName"] for v in i["csValue"]])
        g = lambda k: (kv.get(k) or [None])[0]
        assets = call(ctn, "assets") or {"assets": {"asset": []}}
        imgs = [a["asset"] for a in assets["assets"]["asset"] if a.get("extension") == "jpg" and a.get("type") in ("IMS", "A1P", "PID", "MI1", "A2P")]
        main_img = s.get("imageURL")
        imgs = list(dict.fromkeys(([main_img] if main_img else []) + imgs))[:4]
        pdfs = [a["asset"] for a in assets["assets"]["asset"] if a.get("extension") == "pdf"][:2]
        alt = [x for x in [g("Ordering code"), g("EAN1")] if x]
        tech = g("Technology")
        ptype = "LED bulb" if tech and "LED" in tech else ("halogen bulb" if tech and "alogen" in tech else (s.get("descriptor") or "bulb").lower())
        seg = "car" if (g("Voltage") or "12") == "12" else "cv"
        specs = {"bulb_type": g("Type"), "designation": g("Designation"), "range": g("Range") or s.get("familyName"), "technology": tech,
                 "base": g("Base"), "voltage": (g("Voltage") + " V") if g("Voltage") else None, "wattage": g("Wattage"), "lumens": g("Lumens"),
                 "colour_temperature_k": g("Color temperature"), "life_hours": g("Life time"), "ece_approved": g("Homologation ECE"),
                 "application": ", ".join(kv.get("Application", [])) or None, "pack": ", ".join(s.get("versions") or []) or None,
                 "highlight": g("Product highlight"), "philips_status": s.get("productStatus")}
        if s.get("productStatus") == "DELETED":
            continue  # discontinued by Philips: excluded per lead
        recs.append({"source": "web-philips-india-prx", "source_ref": "https://www.philips.co.in" + s["productURL"], "source_type": "web", "brand": "Philips",
            "product_type": ptype, "name_raw": f'{s["productTitle"].strip()} {ctn}', "part_number": ctn, "alt_part_numbers": alt,
            "specs": {k: v for k, v in specs.items() if v}, "fitment": [], "fitment_raw": [], "fits_all_cars": False, "vehicle_segment": seg,
            "description_raw": None, "image_urls": imgs, "image_files": [], "confidence": "high",
            "notes": "Official Philips India PRX API. Fitment not in API (use Philips car-finder). Leaflet: " + (pdfs[0] if pdfs else "n/a")})
    recs = [r for r in recs if not r["part_number"].startswith("12636") and r["part_number"] != "12342DVB1"]  # 12636 = moto (2W); 12342DVB1: API type contradicts family code (H7 vs H4)
    with open(OUT, "w") as f:
        for r in recs: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(recs), "records ->", OUT)
if __name__ == "__main__":
    main()
