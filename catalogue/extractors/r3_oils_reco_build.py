"""Build research/r3-oil-recommendations.jsonl from cached official selector data:
 - Shell LubeMatch India (OATS feed shell-lmc-in), equipment detail files cached in cache/r3-oils/
 - Motul Oil Advisor cache (cache/r3-oils/motul-advisor.jsonl; UK-locale recommendations, see notes)
 - Mobil India 'Recommended for your vehicle' make-level pages
Also appends Shell products seen in LubeMatch but not on the Helix web page to research/r3-shell.jsonl (name + official text only)."""
import sys, re, json, glob, collections
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
import r3_oils_mobil_oem
from r3_oils_shell_lubematch import F, H
FUEL = {"Petrol": "petrol", "Diesel": "diesel", "CNG": "CNG", "Electric": "electric"}

def shell_rows():
    raw, prods = [], {}
    for f in glob.glob(str(CACHE / "*.txt")):
        t = open(f, errors="replace").read()
        if not t.startswith('{"@created') or '"equipment": {' not in t[:400] and '"equipment":{' not in t[:400]: continue
        try: e = json.loads(t).get("equipment")
        except Exception: continue
        if not isinstance(e, dict) or "application" not in e or e.get("manufacturer") is None: continue
        cap_unit = e.get("capacity_unit", "")
        ser = e.get("series"); ser = ser[0]["#text"] if isinstance(ser, list) and ser else (ser.get("#text") if isinstance(ser, dict) else ser)
        disp = e.get("displacement"); disp = disp[0] if isinstance(disp, list) and disp else disp
        ci = {x.get("@application_id"): x for x in e.get("change_intervals", [])}
        for a in e["application"]:
            if a.get("name") in ("Grease points",): continue
            for p in a.get("product", []):
                pn = p["name"]
                desc = next((r["#text"] for r in p.get("resource", []) if r.get("@type") == "product_description"), None)
                prods.setdefault(pn, (desc, p.get("@tier_name")))
                interval = None
                c = ci.get(a.get("@id"))
                if c: interval = "; ".join(f"{i.get('@display_name')}: {i.get('#text')} {i.get('@display_unit')}" for i in c.get("interval", []))
                raw.append({"make": e["manufacturer"].title() if e["manufacturer"] != "MG" else "MG", "model": ser or e.get("model"), "variant": e.get("display_name_long") or e.get("model"),
                            "fuel": FUEL.get(e.get("alt_fueltype"), e.get("alt_fueltype")), "year": int(e.get("yearfrom") or 0), "year_to": int(e.get("yearto") or 0),
                            "component": a.get("name"), "capacity": (a.get("display_capacity") and f"{a['display_capacity']} {cap_unit}".strip()),
                            "tier": p.get("@tier_name"), "product": pn, "interval": interval, "href": e["@href"]})
    # merge contiguous years for identical keys (variant name carries year; use model+displacement key)
    groups = collections.defaultdict(list)
    for r in raw:
        key = (r["make"], r["model"], re.sub(r"\s*\(\d{4}\)\s*$", "", r["variant"] or ""), r["fuel"], r["component"], r["capacity"], r["tier"], r["product"], r["interval"])
        groups[key].append(r)
    rows = []
    for key, rs in groups.items():
        ys = sorted({r["year"] for r in rs})
        runs, start = [], ys[0]
        for a, b in zip(ys, ys[1:] + [None]):
            if b is None or b != a + 1:
                runs.append((start, a)); start = b
        for (a, b) in runs:
            comp = key[4]
            vis = re.search(r"\b(\d{1,2}W[- ]?\d{2,3})\b", key[7])
            rows.append({"brand": "Shell", "make": key[0], "model": key[1], "variant": key[2], "fuel": key[3], "year_from": a, "year_to": b,
                         "component": comp, "fill_capacity": key[5], "tier": key[6], "recommended_product": "Shell " + key[7],
                         "viscosity": vis.group(1).replace(" ", "-") if vis else None, "change_interval": key[8],
                         "source_ref": f"https://www.shell.in/fuels-oils-and-coolants/lubematch.html (OATS feed shell-lmc-in {rs[0]['href']})"})
    return rows, prods

def motul_rows():
    """Compact: Normal usage, under 150 000 km only; one row per vehicle variant + viscosity (first-listed Motul product for it)."""
    p = CACHE / "motul-advisor.jsonl"
    if not p.exists(): return []
    out, seen = [], set()
    for l in open(p):
        r = json.loads(l)
        if r["usage"] != "Normal" or r["mileage"] != "-150 000km": continue
        vis = re.search(r"\b(\d{1,2}W[- ]?\d{2})\b", r["recommended_product"] or "")
        v = vis.group(1).replace(" ", "-") if vis else None
        key = (r["make"], r["model"], r["variant"], r["engine_code"], v)
        if key in seen: continue
        seen.add(key)
        out.append({"brand": "Motul", "make": r["make"], "model": r["model"], "variant": r["variant"], "fuel": None, "year_from": r["year_from"], "year_to": r["year_to"],
                    "component": "Engine", "engine_code": r["engine_code"], "fill_capacity": r["capacity"],
                    "recommended_product": r["recommended_product"], "viscosity": v, "temperature_range": r["temperature"],
                    "source_ref": r["source_ref"],
                    "note": "Motul selector returns no recommendations under the India locale; row read with UK locale parameters (UK product range; vehicle spec may differ from Indian market). First-listed Motul product per viscosity shown; other Motul products are listed for the same viscosity. Normal usage, under 150 000 km."})
    return out

def run():
    s_rows, prods = shell_rows()
    m_rows = motul_rows()
    o_rows = r3_oils_mobil_oem.rows()
    for r in o_rows: r["viscosity"] = r.get("viscosity")
    allr = s_rows + m_rows + o_rows
    with open(RESEARCH / "r3-oil-recommendations.jsonl", "w") as f:
        for r in allr: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print("shell", len(s_rows), "motul", len(m_rows), "mobil", len(o_rows))
    # extra Shell product records from LubeMatch
    base = [json.loads(l) for l in open(RESEARCH / "r3-shell.jsonl") if json.loads(l)["source_ref"].startswith("https://www.shell.in/fuels-oils-and-coolants/helix-for-cars")]
    have = {re.sub(r"[^a-z0-9]", "", b["name_raw"].lower().replace("synthetic", "")) for b in base}
    used = collections.Counter(r["recommended_product"][6:] for r in s_rows if r["component"] in ("Engine", "Transmission (Manual)", "Transmission (Automatic)"))
    extra = []
    for pn, n in used.items():
        if re.match(r"(Rimula|Gadus|Tellus|Omala|Corena)", pn): continue
        key = re.sub(r"[^a-z0-9]", "", ("shell " + pn).lower())
        if any(key in h or h in key for h in have): continue
        desc, tier = prods[pn]
        low = pn.lower()
        if low.startswith("helix"): pt = "engine oil"
        elif "atf" in low or "mtf" in low and False: pt = "atf"
        elif low.startswith("spirax"): pt = "atf" if "atf" in low else "gear oil"
        else: continue
        vis = re.search(r"\b(\d{1,2}W[- ]?\d{2,3})\b", pn)
        extra.append(rec("web-shell-lubematch-in-r3", "https://www.shell.in/fuels-oils-and-coolants/lubematch.html#" + re.sub(r"[^a-z0-9]+", "-", low), "Shell", pt, "Shell " + pn,
            specs={"viscosity": vis.group(1).replace(" ", "-") if vis else None, "range_tier_in_lubematch": tier},
            desc=re.sub(r"\s+", " ", desc) if desc else None, conf="low",
            notes=f"Product name and official text from Shell LubeMatch India recommendations (recommended for {n} vehicle/year entries read so far); not listed on the Helix web page; no spec, pack or image data."))
    with open(RESEARCH / "r3-shell.jsonl", "a") as f:
        for r in extra: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print("extra shell products", len(extra))
if __name__ == "__main__": run()
