"""Mobil India 'Recommended for your car' OEM pages -> make-level recommendation rows (appended by r3_oils_reco_build.py)."""
import re, sys, json
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
from bs4 import BeautifulSoup
MAKES = ["audi", "bmw", "chevrolet", "ford", "honda", "kia-motors", "lexus", "maruti-suzuki", "mercedes-benz", "nissan", "porsche", "renault", "tata", "toyota", "volkswagen"]
def rows():
    out = []
    for m in MAKES:
        u = f"https://www.mobil.co.in/en-in/motorist/car/recommended-for-your-car/product-oem-{m}"
        h = fetch(u)
        s = BeautifulSoup(h, "lxml")
        for x in s(["script", "style"]): x.decompose()
        L = [l.strip() for l in s.get_text("\n", strip=True).split("\n") if l.strip()]
        i = next((k for k, l in enumerate(L) if l == "Recommended for your vehicle"), None)
        if i is None: continue
        j = next((k for k in range(i + 1, len(L)) if L[k] == "Warranty"), len(L))
        blk = L[i + 1:j]
        # make heading = first line after the list of makes
        intro = next((k for k, l in enumerate(blk) if l.startswith("There is a range") or l.startswith("Mobil") and "range" in l), None)
        make = {"kia-motors": "Kia", "bmw": "BMW"}.get(m, m.replace("-", " ").title())
        names = []
        for k, l in enumerate(blk):
            if re.match(r"^Mobil[^.]{0,60}\d{1,2}W-?\d{2}", l) and len(l) < 70 and (not names or names[-1] != l):
                names.append(l.replace("™", ""))
        for n in dict.fromkeys(names):
            v = re.search(r"\b(\d{1,2}W-?\d{2})\b", n)
            out.append({"brand": "Mobil", "make": make, "model": None, "variant": None, "fuel": None, "year_from": None, "year_to": None,
                        "recommended_product": n, "viscosity": v.group(1) if v else None, "source_ref": u,
                        "note": "make-level list on Mobil India 'Recommended for your vehicle' page (not model specific)"})
    return out
if __name__ == "__main__":
    r = rows(); print(len(r))
    from collections import Counter; print(Counter(x["make"] for x in r))
    for x in r[:6]: print(x)
