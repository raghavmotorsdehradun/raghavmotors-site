"""Auto Koi (Autokoi Pvt Ltd) catalogue 2025 PDF (autokoi.com/download) -> steering/suspension/brake products.
Card layout: name above photo, code (K???#####) bottom-left. MRP printed on cards is dropped."""
import re, sys, pymupdf
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from web_groupb_common import rec, write, ROOT, fetch

PDF = ROOT / "inputs/web/groupb/autokoi_catalogue_2025.pdf"
URL = "https://www.autokoi.com/wp-content/uploads/2021/12/autokoi-catalouge-with-mrp-2025.pdf"
PFX = {"KMSF": "Maruti Suzuki", "KMMF": "Mahindra", "KTAF": "Tata", "KHMF": "Hyundai", "KHSF": "Honda", "KTMF": "Toyota", "KFOF": "Ford",
       "KGMF": "General Motors (Chevrolet)", "KREF": "Renault", "KFTF": "Fiat", "KVWF": "Volkswagen", "KNMF": "Nissan", "KSKF": "Skoda",
       "KKIF": "Kia", "KMGF": "MG", "KALF": "Ashok Leyland", "KTRF": "Bajaj (tractor)", "KFMF": "Force Motors"}
CODE = re.compile(r"^K[A-Z]{3}\d{4,5}(?:-\d+)?[A-Z]?$")

def site_images():
    """code -> image URL from the autokoi.com product pages (images are named by code)."""
    idx = fetch("https://www.autokoi.com/products/")
    pages = sorted(set(re.findall(r'href="(https://www.autokoi.com/product/[^"]+)"', idx)))
    m = {}
    for u in pages:
        h = fetch(u)
        for img in re.findall(r'src="(https://www.autokoi.com/wp-content/uploads/[^"]+\.(?:jpg|png))"', h):
            base = img.rsplit("/", 1)[1]
            c = re.match(r"(K[A-Z]{3}\d{4,5})", base)
            if c:
                m.setdefault(c.group(1), img)
    return m

def run():
    imgmap = site_images()
    doc = pymupdf.open(str(PDF))
    out, seen = [], set()
    for pno in range(len(doc)):
        page = doc[pno]
        d = page.get_text("dict")
        lines = []
        for b in d["blocks"]:
            for l in b.get("lines", []):
                t = " ".join(s["text"] for s in l["spans"]).strip()
                if t:
                    lines.append((t, l["bbox"]))
        codes = [(t, bb) for t, bb in lines if CODE.match(t)]
        if not codes:
            continue
        sf = next((t for t, bb in lines if t.startswith("Suitable For")), "")
        makes = [m.strip() for m in sf.replace("Suitable For", "").split("|") if m.strip()]
        page_code_ys = sorted({round(bb[1]) for _, bb in codes})
        for code, bb in codes:
            if code in seen:
                continue
            cx, cy = bb[0], bb[1]
            prev = max([y for y in page_code_ys if y < cy - 20] or [60])
            cand = [(t, b2) for t, b2 in lines if abs(b2[0] - cx) < 75 and b2[0] > cx - 8 and b2[1] > 88 and prev + 8 < b2[1] < cy - 8
                    and not CODE.match(t) and not t.startswith(("MRP", "`", "Suitable", "ORIGINAL", "i", "Steering & Suspension", "|")) and "MRP" not in t and not re.fullmatch(r"[\d`.,₹ ]+", t)]
            if not cand:
                continue
            top = min(b2[1] for _, b2 in cand)
            name = " ".join(t for t, b2 in sorted(cand, key=lambda x: (x[1][1], x[1][0])) if b2[1] < top + 26).strip()
            if len(name) < 4:
                continue
            seen.add(code)
            out.append(rec("web-autokoi-catalogue-2025", f"{URL}#p{pno + 1}", "Auto Koi", "steering/suspension part", name, part_number=code,
                           specs={"catalogue_page_label": None},
                           fitment=[{"make": m, "model": None, "year_from": None, "year_to": None, "note": None} for m in ([PFX[code[:4]]] if code[:4] in PFX else makes)],
                           fitment_raw=[sf] if sf else [], image_urls=([imgmap[code.split("-")[0]]] if code.split("-")[0] in imgmap else []), confidence="medium",
                           notes="Autokoi catalogue 2025 card (name above photo, code bottom-left); make from the code prefix (K+make letters) where known, otherwise (rubber parts KRPF) from the page header 'Suitable For' which may not cover every card on the page. Model only in the product name. Prices dropped. Name assembled from text positions: spot-check."))
    write("auto-koi", out)

if __name__ == "__main__":
    run()
