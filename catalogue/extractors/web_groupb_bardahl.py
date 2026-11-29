"""Bardahl additives from bardahl.com (Bardahl Manufacturing, US official site; no India-specific site reachable).
Records are the global/US range: confirm which items the shop actually stocks and that the code matches the Indian pack."""
import re, sys, html
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from web_groupb_common import fetch, text_lines, rec, write

BASE = "https://bardahl.com"
CATS = ["engine-oil-products", "fuel-products", "diesel-products", "power-steering-products", "cooling-system-products", "transmission-products"]

def run():
    idx = fetch(BASE + "/consumer-products")
    links = []
    for c in CATS:
        links += sorted(set(re.findall(r'href="(/consumer-products/%s/[a-z0-9-]+)"' % c, idx)))
    # also links found on category pages
    for c in CATS:
        h = fetch(f"{BASE}/consumer-products/{c}")
        links += sorted(set(re.findall(r'href="(/consumer-products/%s/[a-z0-9-]+)"' % c, h)))
    out = []
    for path in dict.fromkeys(links):
        h = fetch(BASE + path)
        L = text_lines(h)
        code = next((l for l in L if re.fullmatch(r"#\w+", l)), None)
        if not code:
            continue
        k = L.index(code)
        name = L[k - 1]
        tag = L[k + 1] if k + 1 < len(L) else None
        img = re.search(r'"(/images/products/[^"]+\.(?:jpg|png))"', h)
        sub = path.split("/")[2].replace("-products", "").replace("-", " ")
        sub = {"engine oil": "engine oil additive", "fuel": "fuel additive", "diesel": "diesel additive", "transmission": "transmission treatment"}.get(sub, sub)
        out.append(rec("web-bardahl-com", BASE + path, "Bardahl", "additive / treatment", "Bardahl " + name, part_number=code.lstrip("#"),
                       specs={"category": sub, "pack_size": None},
                       image_urls=[BASE + img.group(1)] if img else [], description_raw=tag, confidence="medium",
                       notes="From bardahl.com (US site). Pack sizes are not shown as text on the page; verify against the shop's stock and Indian pack codes."))
    write("bardahl", out)

if __name__ == "__main__":
    run()
