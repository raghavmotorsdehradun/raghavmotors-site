"""Exide car battery finder (exidecare.com ASP.NET form + getProductData endpoint) -> batteries + car fitment.
MRP on result pages is deliberately NOT captured. Resumable: cache/groupb/exide_finder.json."""
import json, re, sys, time, html
sys.path.insert(0, __file__.rsplit("/", 1)[0])
import requests
from web_groupb_common import rec, write, CACHE

BASE = "https://www.exidecare.com"
FORM = BASE + "/find-exide/batteries-for-car-suv-muv"
EP = BASE + "/find-exide/getProductData.aspx"
CACHE_F = CACHE / "exide_finder.json"
MAKES = ["MARUTI SUZUKI INDIA LTD.", "HYUNDAI MOTOR INDIA LIMITED", "TATA MOTORS LIMITED", "M&M LTD", "HONDA CARS INDIA LIMITED",
         "TOYOTA", "KIA MOTORS", "RENAULT INDIA PVT LTD.", "NISSAN", "FORD INDIA LTD", "VOLKSWAGEN", "SKODA", "MG MOTORS", "JEEP", "General Motors India Pvt Ltd"]
LABEL = {"MARUTI SUZUKI INDIA LTD.": "Maruti Suzuki", "HYUNDAI MOTOR INDIA LIMITED": "Hyundai", "TATA MOTORS LIMITED": "Tata", "M&M LTD": "Mahindra",
         "HONDA CARS INDIA LIMITED": "Honda", "TOYOTA": "Toyota", "KIA MOTORS": "Kia", "RENAULT INDIA PVT LTD.": "Renault", "NISSAN": "Nissan",
         "FORD INDIA LTD": "Ford", "VOLKSWAGEN": "Volkswagen", "SKODA": "Skoda", "MG MOTORS": "MG", "JEEP": "Jeep", "General Motors India Pvt Ltd": "Chevrolet (GM India)"}
FUEL = {"01": "Petrol", "1": "Petrol", "02": "Diesel", "2": "Diesel", "03": "LPG", "3": "LPG", "04": "Electric", "4": "Electric", "05": "CNG", "5": "CNG"}
s = requests.Session()
s.headers["User-Agent"] = "Mozilla/5.0 (compatible; catalogue-bot)"
s.verify = "/root/.ccr/ca-bundle.crt"
cache = json.loads(CACHE_F.read_text()) if CACHE_F.exists() else {}

def get(url, **kw):
    time.sleep(3.0)
    for a in range(3):
        try:
            return s.get(url, timeout=40, **kw)
        except Exception:
            time.sleep(3)
    raise RuntimeError(url)

_H = None
def hidden():
    global _H
    if _H:
        return dict(_H)
    t = get(FORM).text
    _H = {k: html.unescape(v) for k, v in re.findall(r'<input type="hidden" name="([^"]+)" id="[^"]*" value="([^"]*)"', t)}
    return dict(_H)

def parse(h):
    items = []
    for li in re.findall(r"<li>\s*<article>(.*?)</article>\s*</li>", h, flags=re.S):
        m = re.search(r"<h3>(.*?)<samp>\((.*?)\)</samp>", li, flags=re.S)
        if not m:
            continue
        w = re.search(r"(\d+)\s*MONTH", li)
        img = re.search(r'<img src="([^"]+)"', li)
        tag = re.search(r"<p>(.*?)</p>", li, flags=re.S)
        det = re.search(r"href='(/find-exide/products/[^']+)'", li)
        items.append({"series": re.sub(r"<[^>]+>", "", m.group(1)).strip(), "code": m.group(2).strip(), "warranty": w.group(1) if w else None,
                      "img": img.group(1) if img else None, "tag": tag.group(1).strip() if tag else None, "detail": det.group(1) if det else None})
    return items

def collect():
    for mk in MAKES:
        r = get(EP, params={"sid": "3", "segment": "CAR/SUV/MUV", "ManufactureName": mk, "fnName": "populateModel"})
        parts = r.text.split("~~~")
        models = [html.unescape(x) for x in re.findall(r"<option value='([^']*)'", parts[0])]
        fmap = {}
        for e in (parts[1].split("^") if len(parts) > 1 else []):
            if "***" in e:
                mo, f = e.split("***")
                fmap.setdefault(mo, set()).add(FUEL.get(f.strip(), f.strip()))
        print(mk, len(models), "models", flush=True)
        for mo in models:
            for fu in sorted(fmap.get(mo, [])):
                key = f"{mk}|{mo}|{fu}"
                if key in cache:
                    continue
                d = hidden()
                d.update(__EVENTTARGET="btnGetIt", DDLManufacture=mk, DDLModel=mo, DDLStartType=fu, HiddenFieldModel=mo, HiddenFieldStartType=fu)
                time.sleep(3.0)
                try:
                    r = s.post(FORM, data=d, allow_redirects=False, timeout=40)
                    loc = r.headers.get("location")
                    if not loc or "battery-for" not in loc:
                        cache[key] = None
                        continue
                    cache[key] = parse(get(BASE + loc).text)
                except Exception as e:
                    print("err", key, e)
            CACHE_F.write_text(json.dumps(cache))

def details(prods):
    out = {}
    for code, p in prods.items():
        if not p["detail"]:
            continue
        t = get(BASE + p["detail"]).text
        dim = re.search(r"<strong>([\d.]+\(L\)x[^<]+)</strong>", t)
        wt = re.search(r"Weight :</span>\s*<strong>([^<]+)</strong>", t)
        ah = re.search(r"CAPACITY[^<]*(?:<sub>\d+</sub>)?\s*:</span>\s*<strong>([^<]+)</strong>", t)
        lay = re.search(r"LAYOUT :</span>\s*<strong>([^<]+)</strong>", t)
        out[code] = {"dim": dim.group(1) if dim else None, "wt": wt.group(1).strip() if wt else None,
                     "ah": re.sub(r"\D", "", ah.group(1)) if ah else None, "layout": lay.group(1).strip() if lay else None}
    return out

def norm_model(m):
    m = re.sub(r"\((?:non|NON)[^)]*(?:lpg|LPG)[^)]*\)", " ", m)   # "(Non-LPG/CNG)" suffix variants
    return re.sub(r"[^a-z0-9]+", " ", m.lower()).strip()

def pretty_model(variants):
    v = min(variants, key=lambda x: (len(x), x))
    v = re.sub(r"\s*\((?:non|NON)[^)]*(?:lpg|LPG)[^)]*\)", "", v).strip()
    v = v.replace("_", " ")
    return v.title() if v.isupper() else v

def build():
    prods = {}
    for key, items in cache.items():
        if not items:
            continue
        mk, mo, fu = key.split("|")
        for it in items:
            p = prods.setdefault(it["code"], dict(it, fit=[]))
            p["fit"].append((mk, mo, fu))
    det_f = CACHE / "exide_details.json"
    det = json.loads(det_f.read_text()) if det_f.exists() else details(prods)
    det_f.write_text(json.dumps(det))
    allv = {}
    for key in cache:
        mk_, mo_, fu_ = key.split("|")
        allv.setdefault((mk_, norm_model(mo_)), []).append(mo_)
    out = []
    for code, p in prods.items():
        fit, raw = [], []
        groups = {}
        for mk, mo, fu in sorted(set(p["fit"])):
            raw.append(f"{LABEL.get(mk, mk)} {mo} ({fu})")
            groups.setdefault((mk, norm_model(mo), fu), []).append(mo)
        for (mk, nm, fu), variants in sorted(groups.items()):
            fit.append({"make": LABEL.get(mk, mk.title()), "model": pretty_model(allv.get((mk, nm), variants)), "year_from": None, "year_to": None, "note": fu})
        d = det.get(code, {})
        out.append(rec("web-exide-finder", FORM + " (battery finder form)" + (" ; " + BASE + p["detail"] if p["detail"] else ""), "Exide", "battery",
                       f"{p['series']} {code}", part_number=code,
                       specs={"series": p["series"], "capacity_ah": d.get("ah"), "warranty_months": p["warranty"], "dimensions_lxwxh_mm": d.get("dim"),
                              "weight": d.get("wt"), "terminal_layout": d.get("layout"), "tagline": p["tag"]},
                       fitment=fit, fitment_raw=raw, image_urls=[p["img"]] if p["img"] else [], confidence="high",
                       notes="From Exide Care battery finder (car/SUV/MUV). Fitment lists every finder result for this code. MRP on site not captured. Model names are as printed (some duplicates differing only by case/punctuation)."))
    write("exide", out)

if __name__ == "__main__":
    if "--build" not in sys.argv:
        collect()
    build()
