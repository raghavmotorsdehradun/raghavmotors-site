"""Castrol India car engine oils from castrol.com/en_in (MAGNATEC, EDGE, GTX). Needs consent cookie r_ind=true."""
import re, sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from web_groupb_common import fetch, text_lines, rec, write

BASE = "https://www.castrol.com"
PAGES = {"MAGNATEC": "magnatec", "EDGE": "edge", "GTX": "gtx"}
GRADE = re.compile(r"\b(\d{1,2}W-\d{2})\b")

def run():
    out = []
    for fam, slug in PAGES.items():
        url = f"{BASE}/en_in/india/home/products/our-brands/automotive/{slug}.html"
        htm = fetch(url, cookie="r_ind=true")
        imgs = re.findall(r'(?:src|data-src)="(/content/dam/[^"]*/products/2026/[^"]+?\.png)\.img[^"]*"', htm)
        imgs += re.findall(r'(?:src|data-src)="(/content/dam/[^"]*highlander-packshots/pco/[^"]+?\.jpg)\.img[^"]*"', htm)
        L = text_lines(htm)
        i = next((k for k, l in enumerate(L) if l == "Main Content"), 0)
        L = L[i:]
        seen = set()
        for k, l in enumerate(L):
            m = re.fullmatch(r"Castrol (?:(?:MAGNATEC|EDGE|GTX)[A-Za-z ]*?)\s?(\d{1,2}W-\d{2})(?: T)?", l)
            if not m or l in seen or "Ultraclean" in l and False:
                continue
            seen.add(l)
            # spec lines until "Product Data" / "Where to buy" / "Type"
            specs_l = []
            for x in L[k + 1:k + 25]:
                if x.startswith(("Product Data", "Material Safety", "Where to buy", "Type", "Buy Online")):
                    break
                if x.startswith(("Meets", "Dropdown", "Links", "Useful", "Castrol GTX is", "The modern")) or len(x) > 90:
                    continue
                specs_l.append(x.lstrip("·").strip())
            typ = None
            for x in L[k + 1:k + 30]:
                if x in ("Full Synthetic, Premium Oil", "Advanced Full Synthetic"):
                    typ = x; break
            grade = m.group(1)
            key = grade.lower().replace("w-", "w-")
            fam_tokens = re.sub(r"[^a-z0-9]+", "-", l.lower())
            imgl = [BASE + p for p in imgs if "-t.jpg" not in p and grade.lower() in p.lower() and
                    (("suv" in p.lower()) == ("suv" in l.lower())) and (("hybrid" in p.lower()) == ("hybrid" in l.lower()))
                    and (("diesel" in p.lower()) == ("diesel" in l.lower()))]
            if l.endswith(" T"):
                imgl = [BASE + p for p in imgs if "5w-30-t.jpg" in p]
            if "Essential" in l:
                imgl = []
            pack = None
            if imgl:
                pm = re.search(r"[-_](\d(?:_\d)?)l[-_.]", imgl[0].lower())
                pack = pm.group(1).replace("_", ".") + " L" if pm else None
            api = [s for s in specs_l if s.startswith("API")]
            acea = [s for s in specs_l if s.startswith("ACEA")]
            out.append(rec("web-castrol-in", f"{url}#{fam_tokens}", "Castrol", "engine oil", l,
                           part_number=None,
                           specs={"viscosity": grade, "api": ", ".join(api) or None, "acea": ", ".join(acea) or None,
                                  "other_specs": "; ".join(s for s in specs_l if s not in api + acea) or None,
                                  "oil_type": typ, "pack_size_shown_in_image_name": pack, "range": fam},
                           image_urls=imgl, confidence="medium",
                           notes="Product line page; Castrol India page lists grade/spec but no pack-size SKUs or part numbers. Pack size only from image file name (one size)."))
    write("castrol", out)

if __name__ == "__main__":
    run()
