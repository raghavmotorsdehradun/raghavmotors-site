"""Amaron car battery finder (amaron.com /passenger-vehicles Drupal AJAX form) -> battery products + car fitment.
Prices in the result table are deliberately dropped. Resumable: results cached in cache/groupb/amaron_finder.json."""
import json, re, sys, time
sys.path.insert(0, __file__.rsplit("/", 1)[0])
import requests
from web_groupb_common import rec, write, CACHE, fetch

BASE = "https://www.amaron.com"
PAGE = BASE + "/passenger-vehicles"
U = PAGE + "?ajax_form=1&_wrapper_format=drupal_ajax"
CACHE_F = CACHE / "amaron_finder.json"
MAKES = sys.argv[1].split(",") if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else [
    "MARUTI SUZUKI", "HYUNDAI", "TATA", "MAHINDRA & MAHINDRA", "HONDA", "TOYOTA", "KIA", "RENAULT", "NISSAN",
    "FORD", "VOLKSWAGEN", "SKODA", "MG", "JEEP", "CHEVROLET", "FIAT"]
MAKE_LABEL = {"MARUTI SUZUKI": "Maruti Suzuki", "MAHINDRA & MAHINDRA": "Mahindra", "MG": "MG", "VOLKSWAGEN": "Volkswagen"}

s = requests.Session()
s.headers["User-Agent"] = "Mozilla/5.0 (compatible; catalogue-bot)"
s.verify = "/root/.ccr/ca-bundle.crt"
fb = None
cache = json.loads(CACHE_F.read_text()) if CACHE_F.exists() else {}

def init():
    global fb
    t = s.get(PAGE, timeout=40).text
    fb = re.search(r'data-drupal-selector="batteries-info"[^>]*>.*?name="form_build_id" value="([^"]*)"', t, flags=re.S).group(1)
    return t

def post(d):
    global fb
    time.sleep(3.0)
    d = dict(d, **{"select-vehicle": "5618", "form_build_id": fb, "form_id": "batteries_info"})
    for attempt in range(3):
        try:
            j = s.post(U, data=d, timeout=40).json()
            break
        except Exception:
            time.sleep(3); init()
            d["form_build_id"] = fb
    else:
        return []
    for c in j:
        if c.get("command") == "update_build_id":
            fb = c["new"]
    return j

def opts(j, sel):
    for c in j:
        if c.get("selector") == sel:
            return re.findall(r"<option value=['\"](\d+)['\"]>([^<]*)", c["data"])
    return []

def collect():
    t = init()
    makes = {re.sub("&amp;", "&", n): v for v, n in re.findall(r'<option value="(\d+)">([^<]+)</option>', re.search(r'<select[^>]*id="edit-vehicle-make".*?</select>', t, flags=re.S).group(0))}
    for mk in MAKES:
        mid = makes[mk]
        j = post({"vehicle-make": mid, "model": "", "fuel": "", "_triggering_element_name": "vehicle-make"})
        models = opts(j, "#edit-model")
        print(mk, len(models), "models", flush=True)
        for mo_id, mo in models:
            key0 = f"{mk}|{mo}"
            j = post({"vehicle-make": mid, "model": mo_id, "fuel": "", "_triggering_element_name": "model"})
            for fu_id, fu in opts(j, "#edit-fuel"):
                key = f"{key0}|{fu}"
                if key in cache:
                    continue
                jj = post({"vehicle-make": mid, "model": mo_id, "fuel": fu_id, "_triggering_element_name": "op",
                           "_triggering_element_value": "Find Now", "op": "Find Now"})
                html_ = next((c["data"] for c in jj if c.get("data") and "vehicles-batteries-wrap" in c["data"]), "")
                cache[key] = parse(html_)
            CACHE_F.write_text(json.dumps(cache))

def parse(h):
    if "proComparisionTable" not in h:
        return []
    rows = {}
    ths = re.findall(r'<th class="no-bdr pro-img">(.*?)</th>', h, flags=re.S)
    imgs = [re.search(r'src="([^"]+)"', x).group(1) if re.search(r'src="([^"]+)"', x) else None for x in ths]
    links = re.findall(r'href="(/product/[^"?]+)', h)
    for r in re.findall(r"<tr[^>]*>(.*?)</tr>", h, flags=re.S):
        cells = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", c)).strip() for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", r, flags=re.S)]
        if len(cells) > 1 and cells[0] in ("Brand", "Series", "Item Code", "Model", "Product Dimensions (LxBxH) (mm)", "Voltage (V)",
                                          "Ref. Amphere Hour (AH)", "Cold Cranking Ability (CCA)", "Total Warranty (Months)",
                                          "Free Warranty (Months)", "Pro-rata Warranty (Months)", "Terminal Layout", "Country of Origin"):
            rows[cells[0]] = cells[1:]
    out = []
    n = len(rows.get("Item Code", []))
    for i in range(n):
        g = lambda k: (rows.get(k, [None] * n)[i] if i < len(rows.get(k, [])) else None) or None
        out.append({"item_code": g("Item Code"), "series": g("Series"), "model": g("Model"), "dim": g("Product Dimensions (LxBxH) (mm)"),
                    "v": g("Voltage (V)"), "ah": g("Ref. Amphere Hour (AH)"), "cca": g("Cold Cranking Ability (CCA)"),
                    "war": g("Total Warranty (Months)"), "free": g("Free Warranty (Months)"), "pro": g("Pro-rata Warranty (Months)"),
                    "img": imgs[i] if i < len(imgs) else None, "link": links[i] if i < len(links) else None})
    return out

def build():
    prods = {}
    for key, items in cache.items():
        mk, mo, fu = key.split("|")
        for it in items:
            p = prods.setdefault(it["item_code"], {"it": it, "fit": []})
            p["fit"].append((mk, mo, fu))
    out = []
    for code, p in prods.items():
        it = p["it"]
        fit, raw = [], []
        for mk, mo, fu in sorted(set(p["fit"])):
            base = re.sub(r"\s*\(.*?\)", "", mo).strip()
            yf = re.search(r"From (\d{4})", mo); yt = re.search(r"Upto (\d{4})", mo)
            fit.append({"make": MAKE_LABEL.get(mk, mk.title()), "model": base, "year_from": int(yf.group(1)) if yf else None,
                        "year_to": int(yt.group(1)) if yt else None, "note": fu})
            raw.append(f"{mk.title()} {mo} ({fu})")
        img = it["img"].split("?")[0] if it["img"] and "default_small" not in it["img"] else None
        if it["link"]:
            ph = fetch(BASE + it["link"], host_delay=3.0)
            big = re.search(r'src="(https://amaron-prod-images[^"]*product_detail_img_450x350/s3/product-front-image/[^"?]+)', ph)
            if big and "default" not in big.group(1):
                img = big.group(1)
        out.append(rec("web-amaron-finder", PAGE + " (battery finder form)" + (" ; " + BASE + it["link"] if it["link"] else ""), "Amaron", "battery",
                       f"Amaron {it['series']} {it['model']}", part_number=it["item_code"],
                       specs={"series": it["series"], "model_code": it["model"], "capacity_ah": it["ah"], "cca": it["cca"], "voltage": it["v"],
                              "dimensions_lxbxh_mm": it["dim"], "warranty_months": it["war"], "free_warranty_months": it["free"],
                              "prorata_warranty_months": it["pro"]},
                       fitment=fit, fitment_raw=raw, image_urls=[img] if img else [], confidence="high",
                       notes="From Amaron battery finder (passenger vehicles). Fitment = every finder result listing this battery; prices dropped. Image: 450x350 product-detail front image from the product page (itok token removed, still serves); falls back to the 165x100 finder thumbnail."))
    write("amaron", out)

if __name__ == "__main__":
    if "--build" not in sys.argv:
        collect()
    build()
