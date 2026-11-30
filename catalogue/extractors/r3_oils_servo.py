"""Servo (IndianOil) passenger-car lubricants from iocl.com product data sheets -> research/r3-servo.jsonl.
Covers Passenger Car Motor Oils, Hyundai Servo gear oil, Radiator Coolants and Brake Fluids sections (cars only)."""
import re, sys, io, urllib.parse
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
import pdfplumber
from bs4 import BeautifulSoup
BASE = "https://iocl.com"

def col_text(data):
    pdf = pdfplumber.open(io.BytesIO(data))
    L, R = [], []
    for p in pdf.pages:
        ws = p.extract_words(keep_blank_chars=False, use_text_flow=False)
        ap = [w for w in ws if w["text"] == "APPLICATION"]
        xr = (ap[0]["x0"] - 6) if ap else p.width / 2
        for w in ws:
            (L if w["x0"] < xr else R).append(w)
    def lines(ws):
        ws = sorted(ws, key=lambda w: (round(w["top"] / 3), w["x0"]))
        out, cur, last = [], [], None
        for w in ws:
            k = round(w["top"] / 3)
            if last is not None and k != last: out.append(" ".join(cur)); cur = []
            cur.append(w["text"]); last = k
        if cur: out.append(" ".join(cur))
        return out
    return lines(L), lines(R)

def section(lines, start, stops):
    out, on = [], False
    for l in lines:
        if not on:
            if l.strip().startswith(start): on = True; rest = l.strip()[len(start):].strip(" -:"); out += [rest] if rest else []
            continue
        if any(l.strip().startswith(s) for s in stops): break
        out.append(l)
    return " ".join(x.strip() for x in out).strip()

def listing():
    items = []
    for pg, sections in (("automotive-lubricating-oils", ("Passenger Car Motor Oils", "Gear Oils")), ("automotive-speciality-oils", ("Radiator Coolants", "Brake Fluids"))):
        s = BeautifulSoup(fetch(f"{BASE}/{pg}"), "lxml")
        for x in s(["script", "style"]): x.decompose()
        # anchors in document order with preceding section headings
        cur = None
        for el in s.find_all(["h1", "h2", "h3", "h4", "h5", "div", "span", "a", "p", "li"]):
            t = el.get_text(" ", strip=True) if el.name != "a" else ""
            if el.name != "a" and t in ("Passenger Car Motor Oils", "Gear Oils", "Radiator Coolants", "Brake Fluids", "Tractor Oils", "Diesel Engine Oils", "4 - Stroke Engine Oils", "2 - Stroke Engine Oils", "Genuine Oils For Eicher Motors", "Genuine Oils For Force Motors", "Genuine Oils For HMT Vehicles", "Ashok Leyland Endorsed Grades"):
                cur = t
            if el.name == "a" and el.get("href", "").lower().endswith(".pdf") and "/downloads/" in el["href"] and el.get_text(strip=True):
                items.append((cur, el.get_text(" ", strip=True), el["href"]))
    return items

def run():
    out = []
    seen = set()
    for sec, label, href in listing():
        if href in seen: continue
        seen.add(href)
        if sec == "Gear Oils" and not label.upper().startswith("HYUNDAI"): continue
        if sec not in ("Passenger Car Motor Oils", "Gear Oils", "Radiator Coolants", "Brake Fluids"): continue
        if "FORCE BRAKE" in label.upper(): continue  # Force Motors (commercial / LCV) genuine fluids
        url = urllib.parse.urljoin(BASE + "/", urllib.parse.quote(href, safe="/%()"))
        data = fetch(url, binary=True)
        try: Lc, Rc = col_text(data)
        except Exception as e:
            print("skip", url, e); continue
        desc = section(Lc, "DESCRIPTION", ("PERFORMANCE BENEFITS", "CHARACTERISTICS"))
        app = section(Rc, "APPLICATION", ("PERFORMANCE STANDARDS", "APPROVAL"))
        std = section(Rc, "PERFORMANCE STANDARDS", ("APPROVAL", "HEALTH"))
        appr = section(Rc, "APPROVAL", ("HEALTH", "OR:"))
        # approvals can also be printed in left col ("MANUFACTURERS APPROVAL")
        if not appr:
            appr = section(Lc, "MANUFACTURERS APPROVAL", ("HEALTH", "CHARACTERISTICS"))
        desc = re.sub(r"\s+", " ", desc)[:500] or None
        app = re.sub(r"\s+", " ", app)[:300] or None
        name_full = re.sub(r"\s+", " ", label).strip()
        ptype = {"Passenger Car Motor Oils": "engine oil", "Gear Oils": "gear oil", "Radiator Coolants": "coolant", "Brake Fluids": "brake fluid"}[sec]
        base_name = re.sub(r"\s*\d{1,2}W[- ]?\d{2}(?:[, /]+\d{1,2}W[- ]?\d{2})*\s*$", "", name_full).strip()
        base_name = re.sub(r"\s*\d{1,2}W[- ]?\d{2}(?:[, /]+\d{1,2}W[- ]?\d{2})*", "", base_name).strip()
        # label starts without "Servo" sometimes (listing splits SERVO / name)
        pretty = lambda n: ("Servo " + n.title()) if not n.upper().startswith(("SERVO", "HYUNDAI", "LANCER", "MARUTI")) else n.title()
        if re.match(r"(?i)^hyundai servo", name_full): pretty = lambda n: n.title()
        grades = re.findall(r"\b(\d{1,2})W[- ]?(\d{2})\b", name_full)
        grades = [f"{a}W-{b}" for a, b in grades]
        if not grades and ptype == "engine oil":
            flat = " ".join(Lc + Rc)
            grades = list(dict.fromkeys(f"{a}W-{b}" for a, b in re.findall(r"\b(\d{1,2})W[- ]?(\d{2})\b", flat)))
        flatall = re.sub(r"\s+", " ", " ".join(Lc + Rc))
        src_api = std if std else flatall
        api = list(dict.fromkeys(re.findall(r"API\s*[A-Z]{2}(?:\s*/\s*[A-Z]{1,2}-?\d?)?", src_api)))
        acea = list(dict.fromkeys(re.findall(r"ACEA\s*[A-Z]\d/[A-Z]\d(?:\s*[-–]\s*\d{4})?", src_api)))
        otype = None
        fl_ = flatall.lower()
        if ptype == "engine oil":
            if re.search(r"100% synthetic|fully synthetic|full synthetic", fl_): otype = "full synthetic"
            elif "semi-synthetic" in fl_ or "semi synthetic" in fl_: otype = "semi synthetic"
        fuel = None
        low = (app or "").lower() + " " + (desc or "").lower()
        fl = [w for w in ("petrol", "gasoline", "gasolene", "diesel") if w in low]
        fuel = ", ".join(dict.fromkeys("petrol" if w in ("gasoline", "gasolene") else w for w in fl)) or None
        fr = []
        txt_ap = re.sub(r"\s+", " ", (appr or "")).replace("\uf059", "").strip()
        txt_ap = txt_ap.replace("M/s.", "M/s").replace("i.e.", "i.e").replace("Ltd.", "Ltd")
        txt_ap = re.split(r"(?<=\.)\s|\s(?=\d{1,2}W-\d|Green\b|safety hazard)", txt_ap)[0][:200]
        if re.search(r"approved|genuine|Hyundai|Maruti|Lancer", txt_ap + " " + (app or ""), re.I):
            if txt_ap: fr.append(txt_ap[:200])
        if re.match(r"(?i)(hyundai|lancer|maruti)", name_full) and app: fr.append(app[:200])
        base = dict(source="web-servo-iocl-r3", ref=url, brand="Servo", ptype=ptype, desc=desc, conf="medium")
        specs_common = {"api": ", ".join(api) or None, "performance_standards_as_printed": (std or "")[:200] or None,
                        "fuel": fuel, "oem_approvals": txt_ap[:200] or None, "application": app,
                        "oil_type": otype, "acea": ", ".join(acea) or None}
        note = "From Indian Oil Servo product data sheet PDF (technical sheet: no pack sizes, part numbers or photos printed). Some PDS are dated (2007-2013)."
        if ptype == "engine oil" and grades:
            for g in grades:
                nm = f"{pretty(base_name)} {g}".replace("Servo Servo", "Servo")
                out.append(rec(base["source"], url + "#" + g, "Servo", ptype, nm, specs=dict(specs_common, viscosity=g), desc=desc, conf="medium", notes=note, fitment_raw=fr))
        else:
            nm = pretty(name_full if ptype != "engine oil" else base_name)
            sp = dict(specs_common)
            if grades: sp["viscosity"] = ", ".join(grades)
            m = re.search(r"DOT\s?\d(?:\s?PLUS|\+)?", name_full.upper())
            if m: sp["standard"] = m.group(0)
            out.append(rec(base["source"], url, "Servo", ptype, nm, specs=sp, desc=desc, conf="medium" if desc else "low", notes=note, fitment_raw=fr))
    write("r3-servo", out)
if __name__ == "__main__": run()
