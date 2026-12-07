#!/usr/bin/env python3
"""r7: enrich brake / suspension / clutch products that show no specs, from the MAKERS' own printed text.

Run from catalogue/:  python3 extractors/r7_brakes_suspension.py [--fetch]
Reads out/products.jsonl + out/catalogue.json (current build) to find the products, so it is idempotent.
Writes research/r7-brakes-suspension.jsonl (RawRecord, one per enriched product, same brand + part number
as the existing record so the harness merge ENRICHES it).

Sources (all makers): Auto Koi catalogue 2025 printed names; Gabriel GIL catalogue Jun 2025 printed lines;
TVS Girling parts catalogue (partscatalogue.brakesindia.com HotspotView pages: serviceable-parts list);
Bosch India brakes catalogue (printed descriptions); Uno Minda product pages (unomindakart.com).
Prices (MRP) are never read into a record. --fetch downloads missing TVS / Uno pages into cache/r7/
(generic client, 1 request/second per host).
"""
import json, re, sys, time, subprocess, os, html
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
CACHE = ROOT / "cache" / "r7"
OUT = ROOT / "research" / "r7-brakes-suspension.jsonl"
UA = "Mozilla/5.0 (compatible; catalogue-research)"
CATS = ("Brakes", "Suspension & Steering", "Clutch")

# --------------------------------------------------------------------------- helpers

def load():
    cat = {p["id"]: p for p in json.load(open(ROOT / "out/catalogue.json"))["products"]}
    stage = {}
    for l in open(ROOT / "out/products.jsonl"):
        d = json.loads(l)
        stage[d["key"]] = d
    return cat, stage


def fetch(url, dest, cookie=None):
    if dest.exists() and dest.stat().st_size > 500:
        return dest.read_text(errors="ignore")
    dest.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["curl", "-sL", "-A", UA, "--max-time", "40", url]
    if cookie:
        cmd[1:1] = ["-b", cookie]
    r = subprocess.run(cmd, capture_output=True)
    dest.write_bytes(r.stdout)
    time.sleep(1)
    return r.stdout.decode(errors="ignore")


def text_of(h):
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
    t = re.sub(r"<[^>]+>", "|", t)
    t = html.unescape(t)
    t = re.sub(r"(\|\s*)+", "|", t)
    return re.sub(r"[ \t\r\n]+", " ", t)


def side_of(s):
    L = bool(re.search(r"\b(LH|L/H|LEFT)\b", s, re.I)); R = bool(re.search(r"\b(RH|R/H|RIGHT)\b", s, re.I))
    if L and not R and not re.search(r"LH\s*[+/&]|[+/&]\s*LH", s, re.I):
        return "left"
    if R and not L and not re.search(r"RH\s*[+/&]|[+/&]\s*RH", s, re.I):
        return "right"
    return None


def pos_of(s):
    F = bool(re.search(r"\b(FR|FRT|FRONT)\b\.?", s, re.I)); R = bool(re.search(r"\b(RR|REAR)\b\.?", s, re.I))
    if F and not R:
        return "front"
    if R and not F:
        return "rear"
    return None


def clean(d):
    return {k: v for k, v in d.items() if v}

# --------------------------------------------------------------------------- Auto Koi

AK_MAT = (("PU", re.compile(r"\bPU\b|\bPoly\s*urethane\b", re.I), "Polyurethane (PU)"),
          ("Rubber", re.compile(r"\bRubber\b", re.I), "Rubber"))


def autokoi_specs(name):
    s = {}
    s["position"] = pos_of(name)
    _side = side_of(name)
    m = re.search(r"\bSet\s+of\s+0?(\d{1,2})\b|\bSet\s+0?(\d{1,2})\s*pcs?\b|\(\s*0?(\d{1,2})\s*pcs?\s*\)", name, re.I)
    if m:
        n = next(g for g in m.groups() if g)
        s["pieces"] = "Single" if n == "1" else f"Set of {n}"
    elif re.search(r"\bPair\b", name, re.I):
        s["pieces"] = "Set of 2"            # the catalogue prints "Pair"
    elif re.search(r"\bSet\b", name, re.I):
        s["pack"] = "Set"                   # "Set" without a count: not shown on the site (count not printed)
    for _, rx, lab in AK_MAT:
        if rx.search(name):
            s["material"] = lab
    m = re.search(r"\(\s*(\d{1,3}(?:\.\d+)?)\s*mm\s*\)", name, re.I)
    if m:
        s["diameter"] = f"{m.group(1)} mm"
    if re.search(r"\b(with|w)\s*brg\b|\bwith bearing\b", name, re.I):
        s["bearing"] = "With bearing"
    elif re.search(r"\b(wo|w/o|without)\s*brg\b|\bwithout bearing\b", name, re.I):
        s["bearing"] = "Without bearing"
    for k in ("Rane Type", "O.E. Type", "Bend Type"):
        if k.lower() in name.lower():
            s["type_note"] = k
    return clean(s)

# --------------------------------------------------------------------------- Gabriel

def gabriel_specs(raw, pn, sub):
    t = raw.replace("Gabriel", "", 1).replace(pn or "~", "", 1).strip()
    s = {}
    gas = sub == "Gas Springs"
    if gas:
        if re.search(r"BONNET|FRONT HOOD|\bHOOD\b", t):
            s["fitted_to"] = "Bonnet"
        elif re.search(r"TAIL\s?GATE", t):
            s["fitted_to"] = "Tailgate"
        if re.search(r"\bDYNAMIC\b", t):
            s["gas_spring_type"] = "Dynamic"
    else:
        s["position"] = pos_of(t)
    _side = side_of(t)
    # "SET OF n" wins; otherwise a bracketed 1-2 digit count, never a year
    # "(2019)" or a model code "(203)"
    m = re.search(r"SET OF (\d{1,2})\b", t) or re.search(r"\(\s*(\d{1,2})\s*\)", t)
    if m:
        n = m.group(1)
        s["pieces"] = "Single" if n == "1" else f"Set of {n}"
    elif re.search(r"\bPAIR\b", t):
        s["pieces"] = "Set of 2"
    elif re.search(r"\bSET\b", t):
        s["pack"] = "Set"
    if re.search(r"\bPET/CNG\b", t):
        s["fuel"] = "Petrol / CNG"
    elif re.search(r"\bPET\b", t):
        s["fuel"] = "Petrol"
    elif re.search(r"\bDSL\b|\bCRDI?\b|\bCRDE\b", t):
        s["fuel"] = "Diesel"
    if re.search(r"\bAT\b", t) and sub in ("Struts", "Drive Shafts"):
        s["transmission"] = "Automatic"
    elif re.search(r"\bMT\b", t) and sub in ("Struts", "Drive Shafts"):
        s["transmission"] = "Manual"
    if re.search(r"W/\s?ABS|WITH ABS", t):
        s["abs"] = "With ABS"
    if sub == "Struts":
        if re.search(r"STRUT DAMP", t):
            s["strut_type"] = "Strut damper (cartridge)"
        elif re.search(r"STRUT ASSY", t):
            s["strut_type"] = "Complete strut assembly"
    if re.search(r"\bOLD\b", t):
        s["model_version"] = "Old model"
    elif re.search(r"\bNEW\b", t):
        s["model_version"] = "New model"
    return clean(s)

# --------------------------------------------------------------------------- TVS Girling

def tvs_page(pn, do_fetch):
    f = CACHE / f"hs_{pn}.html"
    if f.exists():
        return text_of(f.read_text(errors="ignore"))
    if not do_fetch:
        return None
    h = fetch(f"https://partscatalogue.brakesindia.com/HotspotView?Product=0&Partnumber={pn}", f, cookie=str(CACHE / "cj"))
    return text_of(h)


def tvs_specs(pn, desc, sub, do_fetch):
    s = {}
    d = desc.upper()
    m = re.search(r"-\s*([FR]?)(LH|RH)\s*$", d)
    if m:
        _side = "left" if m.group(2) == "LH" else "right"
        if m.group(1):
            s["position"] = "front" if m.group(1) == "F" else "rear"
    if re.search(r"-\s*FRONT\s*$|\bFRONT\b", d):
        s["position"] = s.get("position") or "front"
    elif re.search(r"-\s*REAR\s*$|\bREAR\b", d):
        s["position"] = s.get("position") or "rear"
    t = tvs_page(pn, do_fetch)
    src = f"https://partscatalogue.brakesindia.com/HotspotView?Product=0&Partnumber={pn}"
    if t:
        i = t.find("Serviceable Parts|Part No.|Part Description|Qty|Serviceability|")
        if i >= 0:
            seg = t[i + len("Serviceable Parts|Part No.|Part Description|Qty|Serviceability|"):]
            seg = seg.split("|Alternate Part Number")[0]
            if "NOT APPLICABLE" not in seg and sub in ("Brake Pads", "Brake Shoes"):
                parts = re.findall(r"([A-Z][A-Z0-9 ,&\-\.\(\)/]+?)\|(\d+)\|(?:Yes|No)", seg)
                items = [f"{n.strip()} x{q}" for n, q in parts if not re.fullmatch(r"\d+", n.strip())]
                if items:
                    s["kit_contents"] = "; ".join(items)
                    if any("INDICATOR" in n for n, _ in parts):
                        s["wear_indicator"] = "Yes"
        # part specification column (printed between description and MRP); empty on every page seen
        m = re.search(r"Serviceability \|" + re.escape(pn) + r"\|[^|]*\|([^|]*)\|[\d.]+\|", t)
        if m and m.group(1).strip() and m.group(1).strip() != "-":
            s["specification"] = m.group(1).strip()
    return clean(s), src

# --------------------------------------------------------------------------- Bosch

def bosch_pdf_rows():
    p = Path("/tmp/qa/txt/bosch_automotive_india_brakes_catalogue.txt")
    if not p.exists():
        subprocess.run(["pdftotext", "-layout", str(ROOT / "inputs/shop/bosch_automotive_india_brakes_catalogue.pdf"), str(p)])
    rows = {}
    for pg, page in enumerate(p.read_text().split("\f"), 1):
        for line in page.split("\n"):
            parts = re.split(r"\s{3,}", line.strip())
            for i, x in enumerate(parts):
                x2 = x.lstrip("*").replace(" ", "")
                if re.fullmatch(r"(0\d{9}|0986AB\d{3}|F002H\d{5}|0204[0-9E]\d{5})-?[0-9A-Z]{3}", x2) and i + 2 < len(parts):
                    rows.setdefault(x2, (pg, parts[i + 2] if re.fullmatch(r"[A-Z]{1,3}\d{2,5}", parts[i + 1]) else parts[i + 1]))
    return rows


def bosch_specs(pn, name_raw, rows):
    key = pn.replace(" ", "")
    pg, desc = rows.get(key, (None, None))
    txt = f"{desc or ''} {name_raw}"
    s = {}
    m = re.search(r"\((\d{1,2}\.\d{2})\s*mm\)|\bDia\.? (\d{1,2}\.\d{2}) mm", txt)
    if m:
        s["bore_diameter_mm"] = m.group(1) or m.group(2)
        if not re.search(r"Kit", txt):
            s["diameter"] = f"{s['bore_diameter_mm']} mm"
    m = re.search(r"(?<![\d.])(\d{1,2})\s*[”\"]\s*\+\s*(\d{1,2})\s*[”\"]|(?<![\d.])(\d{1,2})\s*[”\"]", txt)
    if m and re.search(r"[Bb]ooster|\bBB|TMC|Booster", txt):
        s["booster_size"] = (f"{m.group(1)}+{m.group(2)} inch (tandem)" if m.group(1) else f"{m.group(3)} inch")
    if re.search(r"Wheel Cyl|W/C", txt):
        pos = re.search(r"\b(Fr|Rr)\.", txt)
        if pos:
            s["position"] = "front" if pos.group(1) == "Fr" else "rear"
    m = re.search(r"(1st|2nd) oversize \((\d\.\d) mm\)", txt)
    if m:
        s["oversize"] = f"{m.group(1)} oversize ({m.group(2)} mm)"
    if re.search(r"Brake Disc Frt", txt):
        s["position"] = "front"
        mm = re.search(r"\b(Lh|Rh)\.?", txt)
        if mm:
            _side = "left" if mm.group(1) == "Lh" else "right"
    if re.search(r"\bRhd\b", txt, re.I):
        s["steering"] = "Right-hand drive"
    kind = None
    for rx, lab in ((r"Minor (Rep\.? )?Kit|Minor Repair Kit|Repair Kit", "Repair kit"), (r"Major (Rep\.? )?Kit|Major Repair Kit", "Repair kit (major)")):
        pass
    if re.search(r"Minor", txt) and re.search(r"Kit", txt):
        s["kit_type"] = "Minor repair kit"
    elif re.search(r"Major", txt) and re.search(r"Kit", txt):
        s["kit_type"] = "Major repair kit"
    return clean(s), pg

# --------------------------------------------------------------------------- Uno Minda

def uno_specs(raw, ref, do_fetch):
    s = {}
    if re.search(r"\bFront\b", raw, re.I):
        s["position"] = "front"
    elif re.search(r"\bRear\b", raw, re.I):
        s["position"] = "rear"
    m = re.search(r"\(Set Of (\d+)\)", raw, re.I)
    if m:
        s["pieces"] = f"Set of {m.group(1)}"
    slug = re.sub(r"\W+", "_", ref.rstrip("/").split("/")[-1])[:80]
    f = CACHE / "uno" / f"{slug}.html"
    qa = ROOT / "cache/qa/uno" / ("uno_minda_" + slug.replace("uno_minda_", "") + ".html")
    h = None
    if f.exists():
        h = f.read_text(errors="ignore")
    elif qa.exists():
        h = qa.read_text(errors="ignore")
    elif do_fetch and ref.startswith("https://unomindakart.com/"):
        h = fetch(ref, f)
    if h:
        t = text_of(h)
        m = re.search(r"(\d+) Months? Warranty", t)
        if m:
            pass  # warranty only on some pages; it would wrongly tell look-alikes apart
        i = t.find("Features |")
        feat = t[i:i + 300] if i >= 0 else ""
        if re.search(r"100% Non Asbestos", feat, re.I):
            s["friction_material"] = "Non-asbestos"
        m = re.search(r"\|(LOW STEEL|SEMI[- ]METALLIC|CERAMIC|ORGANIC)[^|]*\|", feat, re.I)
        if m:
            s["pad_type"] = m.group(1).title()
    return clean(s)

# --------------------------------------------------------------------------- fitment

def model_fitment(name, cars):
    from harness import fitment
    items, _, amb, _ = fitment.parse_fitment_text(name, cars)
    out = []
    for it in items:
        if it.get("model") and not amb:
            out.append({"make": it["make"], "model": it["model"]})
    return out


def main():
    do_fetch = "--fetch" in sys.argv
    from harness import dicts
    cars = dicts.Cars(ROOT / "harness/dict")
    cat, stage = load()
    rows = bosch_pdf_rows()
    recs, skipped_nopn = [], []
    for pid, p in cat.items():
        if p["category"] not in CATS or p["brand"] not in ("Auto Koi", "Gabriel", "TVS Girling", "Bosch", "Uno Minda"):
            continue
        d = stage.get(pid)
        if not d:
            continue
        pn = p["part_number"]
        if not pn:
            skipped_nopn.append((p["brand"], p["subcategory"], d["name_raw"][0] if d["name_raw"] else p["name"]))
            continue
        raw = d["name_raw"][0] if d["name_raw"] else p["name"]
        sub = p["subcategory"]
        src0 = d["sources"][0]
        ref = src0["source_ref"]; stype = src0["source_type"]
        fit = []
        srcid = "r7-brakesusp-" + p["brand"].lower().replace(" ", "")
        if p["brand"] == "Auto Koi":
            specs = autokoi_specs(raw)
            ref = next((s["source_ref"] for s in d["sources"] if "#p" in s["source_ref"]), ref)
            if not any(f[1] for f in p["fits"]) and not p["any_car"]:
                fit = model_fitment(raw, cars)
            stype = "pdf"
        elif p["brand"] == "Gabriel":
            specs = gabriel_specs(raw, pn, sub)
            ref = next((s["source_ref"] for s in d["sources"] if "#p" in s["source_ref"]), ref)
            if not any(f[1] for f in p["fits"]) and not p["any_car"]:
                fit = []  # Gabriel makes/models are abbreviations: left to the harness' manual links, reported
            stype = "pdf"
        elif p["brand"] == "TVS Girling":
            specs, ref = tvs_specs(pn, d["name_raw"][0].replace("TVS Girling", "").replace(pn, "").strip() or "", sub, do_fetch)
            stype = "web"
        elif p["brand"] == "Bosch":
            specs, pg = bosch_specs(pn, raw, rows)
            ref = f"bosch_automotive_india_brakes_catalogue.pdf#p{pg}" if pg else ref
            stype = "pdf"
        else:
            specs = uno_specs(raw, ref, do_fetch)
        specs = {k: v for k, v in specs.items() if k not in (d.get("specs") or {})}
        if not specs and not fit:
            continue
        rec = {"source": srcid, "source_ref": ref, "source_type": stype, "brand": d["brand"], "product_type": (d.get("product_type_raw") or [p["subcategory"].lower()])[0],
               "name_raw": raw, "part_number": pn, "specs": specs, "vehicle_segment": "car", "confidence": "medium",
               "notes": "r7: specs read from the maker's own printed name/description/parts list; no prices read."}
        if fit:
            rec["fitment"] = fit
            rec["fitment_raw"] = [raw]
        recs.append(rec)
    with open(OUT, "w") as f:
        for r in recs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(recs), "records;", len(skipped_nopn), "products without part number skipped")
    json.dump(skipped_nopn, open("/tmp/r7/nopn.json", "w"), indent=0)


if __name__ == "__main__":
    main()
