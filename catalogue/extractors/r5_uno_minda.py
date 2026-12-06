"""r5 gap-fill: more Uno Minda e-catalogue categories (DRL, fog, indicators, horns, bulbs, mirrors, lenses)
-> research/r5-uno-minda.jsonl. Reuses the card parser of r4_uno_minda (official unomindakart.com listing pages,
1 req/s, cached; prices and stock badges never read). Run from catalogue/: python3 -I extractors/r5_uno_minda.py"""
import json, sys, re, collections
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import r4_uno_minda as m

ROOT = m.ROOT
m.OUT = ROOT / "research/r5-uno-minda.jsonl"
m.SLUGS = {
    "drl": ("DRL lamp", 6), "fender-light": ("lamp", 3), "fog-light": ("fog lamp", 12), "front-fog-lamp": ("fog lamp", 4),
    "led-fog-light": ("fog lamp", 4), "front-and-side-indicator": ("indicator lamp", 6), "indicator": ("indicator lamp", 10),
    "disc-horn": ("horn", 12), "trumpet-horn": ("horn", 6), "air-horn-pipe-horn": ("horn", 4), "reverse-horn": ("horn", 2),
    "rear-view-mirror-assembly": ("side mirror", 10), "led-bulbs": ("LED bulb", 10), "wedge-bulb": ("bulb", 6),
    "incandescent-bulb": ("bulb", 6), "sealed-beam": ("sealed beam lamp", 3), "spot-light": ("spot lamp", 4),
    "cabin-light": ("cabin light", 4), "tail-light-lens": ("tail lamp lens", 10), "head-light-lens": ("headlamp lens", 10),
    "indicator-lens": ("indicator lens", 6), "led-blinker": ("indicator lamp", 4), "halogen-bulb": ("halogen bulb", 12),
    "head-light": ("headlamp", 40), "tail-light": ("tail lamp", 40),
}
# the r4 extractor wrote its own known set from uno-minda.jsonl; add r4 output so only new products are kept
def main():
    m.main.__globals__["OUT"] = m.OUT
    m.main()
    known = set()
    for f in ("research/uno-minda.jsonl", "research/r4-uno-minda.jsonl"):
        known |= {json.loads(l)["source_ref"] for l in open(ROOT / f)}
    rs = [json.loads(l) for l in open(m.OUT)]
    rs = [r for r in rs if r["source_ref"] not in known]
    m.OUT.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rs))
    bad = re.compile(m.BAD.pattern + r"|tractor|tiller|kamco|vst|preet|tafe|escorts|swaraj|deere|hyva|marcopolo|\b(407|609|709|909|1109|1312)\b|eicher|canter|ape\b|piaggio|commercial|jcb|leyland|dost|honda (dio|dream)|dio\b|access|rickshaw|rickshwaw|okinawa|\b2 ?wheelers?\b|mini boss|hindustan|sarpanch|work lamp|new holland|sonalika|international|ace\b|super carry|spot|sealed beam 7 inch led-24v", re.I)
    ok = re.compile(r"for cars|4 ?w(heeler)?\b|maruti|suzuki (swift|dzire|eeco|alto)|hyundai|honda (amaze|city|brio|jazz)|toyota|mahindra (bolero|scorpio|xylo|tuv|thar|xuv)|tata (indigo|indica|nano|sumo|safari|zest)|chevrolet|renault|datsun|volkswagen|2 pipe horn - 12v|auxiliary light for cars", re.I)
    keep = []
    for r in rs:
        t = r["name_raw"]
        if bad.search(t) or not ok.search(t):
            continue
        r["vehicle_segment"] = "car"
        if re.search(r"for cars universal|4 ?w(heeler)?s? universal|universal 4|for cars\b", t, re.I) and r["product_type"] in ("halogen bulb", "sealed beam lamp", "LED bulb", "fog lamp", "horn"):
            r["fits_all_cars"] = True
        if re.search(r"\b(RH|right)\b", t, re.I) and not re.search(r"\b(LH|left)\b", t, re.I): r["specs"]["position"] = "right"
        elif re.search(r"\b(LH|left)\b", t, re.I) and not re.search(r"\b(RH|right)\b", t, re.I): r["specs"]["position"] = "left"
        keep.append(r)
    m.OUT.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in keep))
    print(len(keep), collections.Counter(r["product_type"] for r in keep))

if __name__ == "__main__":
    main()
