"""OSRAM Automotive eCat (osram.com/ecat, official; global catalogue with an India locale for some families) -> research/osram.jsonl.
Each family page is server-rendered and holds a table of all variants (order number, ECE category, power, base, diameter, wattage).
We parse those tables only. (The site's product search runs on a client-side search service; we do not call it.)
No prices on the site. 1 req/s, cached in cache/groupa/osram/. Run: python3 -I extractors/web_groupa_osram.py"""
import json, re, time, hashlib, html, urllib.parse
from pathlib import Path
import requests
ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "cache/groupa/osram"; CACHE.mkdir(parents=True, exist_ok=True)
OUT = ROOT / "research/osram.jsonl"
UA = {"User-Agent": "Mozilla/5.0 (compatible; catalogue-bot)"}
B = "https://www.osram.com/ecat/"
FAM = [  # (family path, product_type)
 ("ORIGINAL%20LINE-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057023", "halogen bulb"),
 ("ULTRA%20LIFE-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_1056961", "halogen bulb"),
 ("NIGHT%20BREAKER%20SILVER-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_3043414", "halogen bulb"),
 ("NIGHT%20BREAKER%20LASER-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_3043435", "halogen bulb"),
 ("NIGHT%20BREAKER%20UNLIMITED-Halogen%20headlight%20lamps-Car%20lighting-Automotive/in/en/GPS01_1090035", "halogen bulb"),
 ("NIGHT%20BREAKER%20220-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_4099561", "halogen bulb"),
 ("COOL%20BLUE%20INTENSE-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_3570150", "halogen bulb"),
 ("COOL%20BLUE%20BOOST-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_2979994", "halogen bulb"),
 ("SUPER%20BRIGHT%20PREMIUM%20-%20SUPER%20BRIGHT-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_1090070", "halogen bulb"),
 ("LEDriving%20HL%20EASY-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_3836251", "LED bulb"),
 ("LEDriving%20HL%20BRIGHT-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_3871350", "LED bulb"),
 ("LEDriving%20HL%20INTENSE%20NXT-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_33096678", "LED bulb"),
 ("LEDriving%20XTR-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_4099970", "LED bulb"),
 ("ORIGINAL%20-%20FESTOON-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057062", "signal bulb"),
 ("ORIGINAL%20-%20PLASTIC%20MF%20BASE-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057059", "signal bulb"),
 ("ORIGINAL%20-%20PSX-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_3452406", "signal bulb"),
 ("ORIGINAL%20-%20S8%20WEDGE%20BASE-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_3452405", "signal bulb"),
 ("ORIGINAL%20MINIWATT-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057058", "signal bulb"),
 ("ULTRA%20LIFE-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057056", "signal bulb"),
 ("Lamps%20with%20glass%20wedge%20bases-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057061", "signal bulb"),
 ("Lamps%20with%20metal%20bases-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057060", "signal bulb"),
]
def get(u):
    f = CACHE / (hashlib.md5(u.encode()).hexdigest() + ".html")
    if f.exists(): return f.read_text()
    time.sleep(1.1)
    r = requests.get(u, headers=UA, timeout=40)
    if r.status_code != 200: return ""
    f.write_text(r.text); return r.text

def parse(h):
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
    t = re.sub(r"<[^>]+>", "|", t); t = html.unescape(t); t = re.sub(r"\s+", " ", t); t = re.sub(r"(\| ?)+", "|", t)
    m = re.search(r"Product\|((?:[A-Za-z /()\-]+ ?\|)+?)Data sheet\|(.*?)\|(?:[A-Z][A-Za-z0-9 \-]+)\|Find Online", t)
    if not m: return None, []
    cols = [c.strip() for c in m.group(1).split("|") if c.strip()]
    toks = [x.strip() for x in m.group(2).split("|") if x.strip()]
    n = len(cols) + 1
    rows = [toks[i:i + n] for i in range(0, len(toks) - n + 1, n)]
    return cols, rows

def main():
    recs = []
    for path, ptype in FAM:
        url = B + path + "/"
        h = get(url)
        cols, rows = parse(h)
        fam = urllib.parse.unquote(path.split("-")[0])
        if not cols:
            print("no table:", fam); continue
        for r in rows:
            pn, vals = r[0], dict(zip(cols, r[1:]))
            if not re.match(r"^[A-Z0-9][A-Z0-9+/]*$", pn): continue
            v = lambda k: next((x for kk, x in vals.items() if kk.lower().startswith(k)), None)
            volt = v("voltage") or ("24" if "24" in (v("nominal voltage") or "") else None)
            specs = {"family": fam, "ece_category": v("ece"), "power_input": v("power input"), "lamp_base": v("lamp base"),
                     "nominal_wattage": v("nominal wattage"), "diameter": v("diameter"), "voltage": v("nominal voltage") or v("voltage"), "all_columns": vals}
            recs.append({"source": "web-osram-ecat", "source_ref": url + "#" + pn, "source_type": "web", "brand": "Osram", "product_type": ptype,
                "name_raw": f"OSRAM {fam} {v('ece') or ''} {pn}".replace("  ", " ").strip(), "part_number": pn, "alt_part_numbers": [],
                "specs": {k: x for k, x in specs.items() if x}, "fitment": [], "fitment_raw": [], "fits_all_cars": False,
                "vehicle_segment": "car", "description_raw": None, "image_urls": [], "image_files": [], "confidence": "high",
                "notes": "From OSRAM eCat family table; EU eCat, check the India range before listing. Product photos live on the product (ZMP_) pages."})
    with open(OUT, "w") as f:
        for r in recs: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(recs), "->", OUT)
main()

# ---- round 2: families whose page lists product (ZMP) pages instead of a table; each product page's Technical Data is parsed
FP = "-{}-Car%20lighting-Automotive/com/en/GPS01_"
ZMP_FAMS = [  # (family path, ZMP pages to try when the family page itself is not served, product_type)
 ("LEDriving%20HL%20EASY-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_3836251", [], "LED bulb"),
 ("LEDriving%20HL%20BRIGHT-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_3871350", [], "LED bulb"),
 ("LEDriving%20HL%20INTENSE%20NXT-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_33096678", [], "LED bulb"),
 ("LEDriving%20XTR-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_4099970", [], "LED bulb"),
 ("LEDriving%20HL%20EASY%20XEN-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_33096206", [], "LED bulb"),
 ("LEDriving%20HL%20EASY%20FREE-LED%20high%20and%20low%20beam%20lamps-Car%20lighting-Automotive/com/en/GPS01_43641395", [], "LED bulb"),
 ("NIGHT%20BREAKER%20LASER-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_3043435",
  ["NIGHT%20BREAKER%20LASER-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_3043435/ZMP_4057695/",
   "NIGHT%20BREAKER%20LASER-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_3043435/ZMP_4057697/"], "halogen bulb"),
 ("SUPER%20BRIGHT%20PREMIUM%20-%20SUPER%20BRIGHT-Halogen%20headlight%20lamps-Car%20lighting-Automotive/com/en/GPS01_1090070", [], "halogen bulb"),
 ("ORIGINAL%20-%20FESTOON-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057062", [], "signal bulb"),
 ("ORIGINAL%20MINIWATT-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057058", [], "signal bulb"),
 ("Lamps%20with%20glass%20wedge%20bases-Signal%20lamps-Car%20lighting-Automotive/com/en/GPS01_1057061", [], "signal bulb"),
]
KEYS = ["Global order reference", "Power input", "Nominal voltage", "Nominal wattage", "Color temperature", "Nominal luminous flux", "Lamp base", "ECE category",
        "Lifespan B3", "Technology", "Diameter", "Length", "Application (Category and Product specific)"]
def ztext(h):
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
    t = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "|", t)))
    return re.sub(r"(\| ?)+", "|", t)
def zparse(h):
    t = ztext(h); i = t.find("Technical Data")
    if i < 0: return None
    seg = t[i:i + 3000].split("|")
    kv = {k: seg[seg.index(k) + 1].strip() for k in KEYS if k in seg}
    m = re.search(r"Back to family ([^|]+)\|", t)
    tm = re.search(r"<title>([^<]*)</title>", h)
    return kv, (m.group(1) if m else None), (html.unescape(tm.group(1)).split("|")[0].strip() if tm else None)
more = []
for path, known, ptype in ZMP_FAMS:
    urls = []
    h = get(B + path + "/")
    if h:
        urls = ["https://www.osram.com" + u for u in dict.fromkeys(re.findall(r'href="(/ecat/[^"]*GPS01_[0-9]+/ZMP_\d+/)"', h))][:40]
    urls += [B + k for k in known]
    fam = urllib.parse.unquote(path.split("-")[0])
    if not urls: print("round2: family page not served / no products:", fam)
    for u in dict.fromkeys(urls):
        z = zparse(get(u))
        if not z or not z[0].get("Global order reference"): continue
        kv, famname, title = z
        more.append({"source": "web-osram-ecat", "source_ref": u, "source_type": "web", "brand": "Osram",
            "product_type": "LED bulb" if "LED" in (kv.get("Technology") or "") + (title or "") + fam else ptype,
            "name_raw": f"OSRAM {title or famname or fam}".strip(), "part_number": kv["Global order reference"], "alt_part_numbers": [],
            "specs": {**{k.lower().replace(" ", "_"): v for k, v in kv.items() if k != "Global order reference"}, "family": fam},
            "fitment": [], "fitment_raw": [], "fits_all_cars": False, "vehicle_segment": "car", "description_raw": None, "image_urls": [], "image_files": [],
            "confidence": "high", "notes": "OSRAM eCat product page (EU catalogue). India availability UNCONFIRMED: check with the shop. Many LEDriving retrofit lamps are not ECE-approved for road use (per Osram's own page text)."})
existing = {json.loads(l)["part_number"] for l in open(OUT)}
n = 0
with open(OUT, "a") as f:
    for r in more:
        if r["part_number"] in existing: continue
        existing.add(r["part_number"]); f.write(json.dumps(r, ensure_ascii=False) + "\n"); n += 1
print("round2 added", n)
