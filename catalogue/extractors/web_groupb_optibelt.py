"""Optibelt passenger-car belts from the official shop catalogue (web.optibelt.com): RBK ribbed belts (PK etc.) and ZRK timing belts.
Lists belt designations only: the site publishes no Indian vehicle fitment (use the Optibelt India automotive catalogue 2026 the shop holds)."""
import re, sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from web_groupb_common import fetch, text_lines, rec, write

RBK = "https://web.optibelt.com/en/ribbed-belts-rubber/optibelt-rbk-5664280619891"
ZRK = "https://web.optibelt.com/en/timing-belts-rubber/optibelt-zrk-419257935486"

def og(h):
    m = re.search(r'<meta property="og:image" content="([^"]+)"', h)
    return [m.group(1)] if m else []

def run():
    out = []
    for prof in ["PK", "DPK", "EPK", "PJ"]:
        u = f"{RBK}?attribute[profile]={prof}"
        h = fetch(u)
        L = text_lines(h)
        sizes = [l for l in L if re.fullmatch(r"\d+ ?[DE]?P[KJ] \d+", l)]
        for sz in dict.fromkeys(sizes):
            m = re.match(r"(\d+) ?([A-Z]+) (\d+)", sz)
            ribs, profile, length = m.groups()
            out.append(rec("web-optibelt-catalogue", u, "Optibelt", "ribbed belt (poly-V)", f"Optibelt RBK {sz}", part_number=sz,
                           specs={"profile": profile, "ribs": ribs, "effective_length_mm": length, "series": "RBK (ribbed belts for passenger cars)"},
                           image_urls=og(h), confidence="medium",
                           notes="Designation from the Optibelt web shop RBK size list (ribs + profile + length in mm). No vehicle fitment published on the page; image is generic."))
    h = fetch(ZRK)
    L = text_lines(h)
    for sz in dict.fromkeys(l for l in L if re.fullmatch(r"ZRK \d+", l)):
        out.append(rec("web-optibelt-catalogue", ZRK, "Optibelt", "timing belt", f"Optibelt {sz}", part_number=sz,
                       specs={"series": "ZRK (timing belts for passenger cars)"}, image_urls=og(h), confidence="medium",
                       notes="Article designation from the Optibelt web shop ZRK list; teeth/width and fitment are not on the list page (needs the vehicle-assignment catalogue / product finder tools.optibelt.com)."))
    write("optibelt", out)

if __name__ == "__main__":
    run()
