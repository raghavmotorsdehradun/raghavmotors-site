"""TVS Girling / Brakes India parts catalogue (partscatalogue.brakesindia.com, ASP.NET WebForms) -> brake parts per car model.
Chain of postbacks Make -> Segment -> Model -> Model Year/Type -> Search; result lists 'Scope of Supply' (part no - description, photo catalog/<pn>.jpg).
Post to /Default (not /Default.aspx: that 301-redirects and drops the body). >=2 s between requests. Resumable: cache/groupb/brakesindia.json."""
import html, json, re, sys, time
sys.path.insert(0, __file__.rsplit("/", 1)[0])
import requests
from web_groupb_common import rec, write, CACHE

BASE = "https://partscatalogue.brakesindia.com"
URL = BASE + "/Default"
CF = CACHE / "brakesindia.json"
DELAY = 2.0
DEADLINE = time.time() + float(sys.argv[1]) * 60 if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else None
PRIORITY = ["MARUTI SUZUKI", "HYUNDAI", "TATA", "MAHINDRA", "HONDA", "TOYOTA", "KIA", "RENAULT", "NISSAN", "FORD", "CHEVROLET", "VOLKSWAGEN", "SKODA", "DATSUN", "MG", "FIAT", "JEEP"]
SEGS = {"39": "CAR", "44": "MUV / SUV"}
s = requests.Session()
s.headers["User-Agent"] = "Mozilla/5.0 (compatible; catalogue-bot)"
s.verify = "/root/.ccr/ca-bundle.crt"
cache = json.loads(CF.read_text()) if CF.exists() else {}
P = "ctl00$MainContent$"

def form(t):
    f = {}
    for m in re.finditer(r"<input[^>]*>", t):
        n = re.search(r'name="([^"]+)"', m.group(0)); ty = re.search(r'type="([^"]+)"', m.group(0)); v = re.search(r'value="([^"]*)"', m.group(0))
        if n and (not ty or ty.group(1) in ("hidden", "text")):
            f[n.group(1)] = html.unescape(v.group(1)) if v else ""
    for m in re.finditer(r'<select[^>]*name="([^"]+)".*?</select>', t, flags=re.S):
        sel = re.search(r'<option selected="selected" value="([^"]*)"', m.group(0))
        f[m.group(1)] = sel.group(1) if sel else "0"
    return f

def opts(t, id_):
    m = re.search(r'<select[^>]*id="%s".*?</select>' % id_, t, flags=re.S)
    return [(v, html.unescape(x).strip()) for v, x in re.findall(r'<option[^>]*value="([^"]*)"[^>]*>([^<]*)', m.group(0))] if m else []

def post(t, extra, target=None):
    f = form(t); f.update(extra)
    if target:
        f["__EVENTTARGET"] = target
    time.sleep(DELAY)
    for a in range(3):
        try:
            return s.post(URL, data=f, timeout=60).text
        except Exception:
            time.sleep(5)
    return ""

def parse(t):
    parts = []
    for pn, desc in re.findall(r'<strong style="font-size:14px;">(\d+)(?:&nbsp;|\s)*-(?:&nbsp;|\s)*([^<]+)</strong>', t):
        parts.append([pn, html.unescape(desc).replace("\xa0", " ").strip()])
    return parts

def collect():
    time.sleep(1)
    t0 = s.get(URL, timeout=60).text
    makes = {n: v for v, n in opts(t0, "MainContent_ddMake")}
    todo = []
    for key in PRIORITY:
        for n, v in makes.items():
            if n.upper().startswith(key) and "(" in n or n.upper() == key:
                if n.upper().startswith(key):
                    todo.append((n, v))
    for mk, mv in dict.fromkeys(todo):
        for sv, sn in SEGS.items():
            tm = post(t0, {P + "ddMake": mv}, P + "ddMake")
            ts = post(tm, {P + "ddMake": mv, P + "ddSegment": sv}, P + "ddSegment")
            models = [(v, n) for v, n in opts(ts, "MainContent_ddModel") if v != "0"]
            print(mk, sn, len(models), "models", flush=True)
            for mov, mon in models:
                if DEADLINE and time.time() > DEADLINE:
                    print("deadline"); return
                keym = f"{mk}|{sn}|{mon}"
                if keym in cache:
                    continue
                keep = {P + "ddMake": mv, P + "ddSegment": sv, P + "ddModel": mov}
                ty = post(ts, keep, P + "ddModel")
                years = [(v, n) for v, n in opts(ty, "MainContent_ddModelYear") if v != "-1"]
                entry = {}
                for yv, yn in years:
                    k2 = dict(keep, **{P + "ddModelYear": yv, P + "btnMMSearch": "Search"})
                    tr = post(ty, k2)
                    entry[yn] = parse(tr)
                cache[keym] = entry
                CF.write_text(json.dumps(cache))

def build():
    prods = {}
    for key, ent in cache.items():
        mk, sn, mon = key.split("|")
        for yr, parts in ent.items():
            for pn, desc in parts:
                p = prods.setdefault(pn, {"desc": desc, "fit": []})
                p["fit"].append((mk, mon, yr, sn))
    out = []
    for pn, p in prods.items():
        d = p["desc"]; dl = d.lower()
        pt = ("brake pads" if "pad" in dl and "kit" in dl else "brake shoes" if "shoe" in dl else "brake caliper" if "caliper" in dl else
              "master cylinder / booster" if "tmc" in dl or "booster" in dl else "brake hose" if "hose" in dl else "brake part")
        fit, raw = [], []
        for mk, mon, yr, sn in sorted(set(p["fit"])):
            yf = re.match(r"[A-Za-z]{3}/(\d{4})", yr); yt = re.search(r"->\s*[A-Za-z]{3}/(\d{4})", yr)
            make = re.sub(r"\s*\(.*?\)", "", mk).title()
            fit.append({"make": make, "model": mon, "year_from": int(yf.group(1)) if yf else None, "year_to": int(yt.group(1)) if yt else None, "note": sn})
            raw.append(f"{mk} {mon} {sn} {yr}")
        out.append(rec("web-brakesindia-catalogue", BASE + "/Default (Make>Segment>Model>Year search)", "TVS Girling", pt, f"TVS Girling {pn} {d}",
                       part_number=pn, specs={"description": d}, fitment=fit, fitment_raw=raw[:30],
                       image_urls=[f"{BASE}/catalog/{pn}.jpg"], confidence="high",
                       notes="Brakes India parts catalogue 'Scope of Supply' for the car model/year; includes OEM-style assemblies as well as pad/shoe kits. Image URL follows the page pattern catalog/<pn>.jpg (not individually HEAD-checked)."))
    write("tvs-girling", out)

if __name__ == "__main__":
    if "--build" not in sys.argv:
        collect()
    build()
