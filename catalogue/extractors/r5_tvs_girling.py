"""R5: TVS Girling (Brakes India) parts catalogue, gap fill for the VAN and PICKUP segments that round 2 skipped (it crawled CAR and MUV/SUV only).
partscatalogue.brakesindia.com is an ASP.NET WebForms app: post to /Default (not /Default.aspx) with all form fields, chain Make -> Segment -> Model -> Model Year,
then btnMMSearch; the result grid is 'Scope of Supply' (part number - description). >=1.5 s between requests, generic client name, no robots.txt on the host (404).
Resumable cache: cache/r5/tvs_vp.json. Usage: python3 -I extractors/r5_tvs_girling.py [minutes]  (crawl then build) | --build | --list
Output: research/r5-tvs-girling.jsonl (only part numbers NOT already in research/tvs-girling.jsonl / r4-tvs-girling.jsonl, plus
additional-fitment records for existing part numbers found on these segments)."""
import html, json, re, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import requests
from r5_common import ROOT, base, write

BASE = "https://partscatalogue.brakesindia.com"
URL = BASE + "/Default"
CF = ROOT / "cache/r5/tvs_vp.json"
DELAY = 1.5
DEADLINE = time.time() + float(sys.argv[1]) * 60 if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else None
WANT = ["MARUTI SUZUKI", "TATA", "MAHINDRA (M&", "TOYOTA", "FORCE", "CHEVROLET", "HINDUSTAN", "NISSAN", "FORD", "HYUNDAI", "HONDA", "RENAULT", "VOLKS", "MITSUBISHI", "KIA", "DATSUN", "SKODA", "FIAT", "JEEP", "M.G"]
SEGS = {"43": "VAN", "45": "PICKUP"}
s = requests.Session()
s.headers["User-Agent"] = "Mozilla/5.0 (compatible; catalogue-bot)"
ca = Path.home() / ".ccr/ca-bundle.crt"
if ca.exists(): s.verify = str(ca)
CACHE = CF.parent; CACHE.mkdir(parents=True, exist_ok=True)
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
    if target: f["__EVENTTARGET"] = target
    time.sleep(DELAY)
    for a in range(3):
        try: return s.post(URL, data=f, timeout=60).text
        except Exception: time.sleep(5)
    return ""

def parse(t):
    return [[pn, html.unescape(d).replace("\xa0", " ").strip()] for pn, d in
            re.findall(r'<strong style="font-size:14px;">(\d+)(?:&nbsp;|\s)*-(?:&nbsp;|\s)*([^<]+)</strong>', t)]

def collect(list_only=False):
    t0 = s.get(URL, timeout=60).text
    makes = {n: v for v, n in opts(t0, "MainContent_ddMake")}
    todo = [(n, v) for n, v in makes.items() if v != "0" and any(n.upper().startswith(w) for w in WANT)]
    for mk, mv in todo:
        tm = post(t0, {P + "ddMake": mv}, P + "ddMake")
        for sv, sn in SEGS.items():
            ts = post(tm, {P + "ddMake": mv, P + "ddSegment": sv}, P + "ddSegment")
            models = [(v, n) for v, n in opts(ts, "MainContent_ddModel") if v != "0"]
            print(mk, sn, len(models), "models", flush=True)
            if list_only: continue
            for mov, mon in models:
                if DEADLINE and time.time() > DEADLINE: print("deadline"); return
                key = f"{mk}|{sn}|{mon}"
                if key in cache: continue
                keep = {P + "ddMake": mv, P + "ddSegment": sv, P + "ddModel": mov}
                ty = post(ts, keep, P + "ddModel")
                years = [(v, n) for v, n in opts(ty, "MainContent_ddModelYear") if v != "-1"]
                entry = {}
                for yv, yn in years:
                    entry[yn] = parse(post(ty, dict(keep, **{P + "ddModelYear": yv, P + "btnMMSearch": "Search"})))
                cache[key] = entry
                CF.write_text(json.dumps(cache))

def known():
    k = {}
    for f in ["tvs-girling.jsonl", "r4-tvs-girling.jsonl"]:
        p = ROOT / "research" / f
        if p.exists():
            for l in open(p):
                r = json.loads(l); k[r["part_number"]] = r
    return k

def ptype(d):
    dl = d.lower()
    return ("brake pads" if "pad" in dl and "kit" in dl else "brake shoes" if "shoe" in dl else "brake caliper" if "caliper" in dl else
            "master cylinder / booster" if "tmc" in dl or "booster" in dl else "brake hose" if "hose" in dl else "brake part")

def build():
    prods = {}
    for key, ent in cache.items():
        mk, sn, mon = key.split("|")
        for yr, parts in ent.items():
            for pn, desc in parts:
                prods.setdefault(pn, {"desc": desc, "fit": set()})["fit"].add((mk, mon, yr, sn))
    kn = known(); out = []; new = enrich = 0
    for pn, p in prods.items():
        d = p["desc"]; fit, raw = [], []
        for mk, mon, yr, sn in sorted(p["fit"]):
            yf = re.match(r"[A-Za-z]{3}/(\d{4})", yr); yt = re.search(r"->\s*[A-Za-z]{3}/(\d{4})", yr)
            make = re.sub(r"\s*\(.*?\)", "", mk).title()
            fit.append({"make": make, "model": mon, "year_from": int(yf.group(1)) if yf else None, "year_to": int(yt.group(1)) if yt else None, "note": sn})
            raw.append(f"{mk} {mon} {sn} {yr}")
        is_new = pn not in kn
        new += is_new; enrich += (not is_new)
        out.append(base("r5-brakesindia-van-pickup", BASE + "/Default (Make>Segment VAN/PICKUP>Model>Year search)", "web", "TVS Girling", ptype(d) if is_new else kn[pn]["product_type"],
                        f"TVS Girling {pn} {d}", pn, specs={"description": d}, fitment=fit, fitment_raw=raw[:40], image_urls=[f"{BASE}/catalog/{pn}.jpg"],
                        vehicle_segment="lcv", confidence="high",
                        notes="Brakes India parts catalogue 'Scope of Supply', VAN / PICKUP segment (round 2 crawled CAR and MUV/SUV only). "
                              + ("New part number." if is_new else "Part number already known; this adds van/pickup fitment.")))
    write(ROOT / "research/r5-tvs-girling.jsonl", out)
    print("new", new, "enrich", enrich)

if __name__ == "__main__":
    if "--build" in sys.argv: build()
    elif "--list" in sys.argv: collect(True)
    else:
        collect(); build()
