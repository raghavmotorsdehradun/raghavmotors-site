"""Build catalogue/research/valeo.jsonl from the cached Valeo India flipbooks (run web_valeo_fetch.py, web_valeo_svg.py first).
Usage (from catalogue/extractors/): python3 web_valeo.py"""
import collections, json
import web_valeo_common as C
import web_valeo_brake as B
import web_valeo_hyd as H
import web_valeo_misc as M
def main():
    allrecs = []; counts = collections.OrderedDict()
    r, n = B.parse("brake2025", range(4, 15)); allrecs += r; counts["brake2025 (India brake pads 2025)"] = (len(r), n)
    r = M.eu_brake(); allrecs += r; counts["brake_eu2026 (European brake pads 2026)"] = (len(r), None)
    for k, lab in (("hyd2025", "hydraulics 2025"), ("hyd2026", "hydraulics 2026")):
        r = H.build(k); allrecs += r; counts[f"{k} ({lab})"] = (len(r), len(H.chart(k)))
    r, n, _ = M.wiper(); allrecs += r; counts["wiper_mc2025 (multi connection wipers 2025)"] = (len(r), n)
    r = M.horn(); allrecs += r; counts["horn_relay2026 + horn_trumpet2025 (horns, relay)"] = (len(r), None)
    r = M.lighting(); allrecs += r; counts["lighting_ttm2026 (VW/Skoda headlamps)"] = (len(r), None)
    for rec in allrecs:                       # strip private-use glyphs, collapse spaces
        for f in rec["fitment"]:
            for k, v in f.items():
                if isinstance(v, str): f[k] = " ".join(__import__("re").sub(r"[-]", "", v).split())
    C.write(allrecs, "w")
    for k, v in counts.items(): print(k, "records:", v[0], "source rows:", v[1])
    print("total", len(allrecs))
if __name__ == "__main__": main()
