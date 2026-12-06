"""R5: Bosch 'Passenger Car Spark Plug Application Chart' (shop folder PDF, 2 pages) ->
research/r5-bosch-plugs.jsonl (Bosch plugs with car fitment), r5-ngk.jsonl and r5-champion.jsonl (NGK / Champion plug codes the chart
lists as equivalents for the same car rows). MRP/price is not present in this chart. Run from catalogue/: python3 -I extractors/r5_bosch_plugs.py"""
import re, sys, warnings
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
warnings.filterwarnings("ignore")
import pdfplumber
from r5_common import ROOT, base, write

PDF = ROOT / "inputs/r5/Updated_PC Spark Plug Application Chart.pdf"
SRC = "r5-bosch-plug-chart"
REF = "Updated_PC Spark Plug Application Chart.pdf"
MAKE = {"Maruti Suzuki India Limited": "Maruti Suzuki", "Hyundai": "Hyundai", "Tata Motors": "Tata", "Honda Motors": "Honda", "Renault": "Renault",
        "Ford": "Ford", "Volkswagen": "Volkswagen", "Skoda": "Skoda", "Toyota": "Toyota"}
OEPFX = {"Maruti Suzuki": "MARUTI", "Hyundai": "HYUNDAI", "Tata": "TATA", "Honda": "HONDA", "Renault": "RENAULT", "Ford": "FORD",
         "Volkswagen": "VW", "Skoda": "SKODA", "Toyota": "TOYOTA"}

def cl(s): return re.sub(r"\(cid:\d+\)", "", s or "").strip()
def lines(s): return [x.strip() for x in cl(s).replace("\r", "").split("\n") if x.strip()]

def split_models(text):
    """Newlines in the chart cells separate model entries (unless a line continues an open bracket or starts with '[');
    ';' and ',' separate entries outside brackets."""
    raw = cl(text).replace("{", "[").replace("}", "]").replace("--", " ")
    joined = []
    for ln in [x.strip() for x in raw.split("\n") if x.strip()]:
        if joined and (ln.startswith("[") or joined[-1].count("[") > joined[-1].count("]")):
            joined[-1] += " " + ln
        else:
            joined.append(ln)
    out = []
    for ln in joined:
        cur, d = "", 0
        for ch in ln:
            if ch in "[(": d += 1
            elif ch in "])": d = max(0, d - 1)
            if ch in ";," and d == 0:
                out.append(cur); cur = ""
            else: cur += ch
        out.append(cur)
    return [re.sub(r"\s+", " ", x).strip(" ;,.") for x in out if x.strip(" ;,.")]

YR = re.compile(r"[\[{]\s*(?:(?P<a>\d{4})\s*-\s*(?P<b>\d{4})|From\s*(?P<f>\d{4})|Till\s*(?P<t>\d{4}))\s*[\]}]", re.I)
def fit_item(make, it):
    yf = yt = None
    m = YR.search(it)
    if m:
        yf = int(m.group("a") or m.group("f") or 0) or None
        yt = int(m.group("b") or m.group("t") or 0) or None
        it2 = (it[:m.start()] + it[m.end():]).strip()
    else:
        it2 = it
    it2 = re.sub(r"\[[^\]]*\]", "", it2)  # [Petrol/CNG], [All Models]
    it2 = re.sub(r"\s+", " ", it2).strip(" -;,")
    return {"make": make, "model": it2 or None, "year_from": yf, "year_to": yt, "note": None}

def bosch_pn(s):
    d = re.sub(r"[^A-Z0-9]", "", s.upper())
    m = re.match(r"^(0\d{9})(?:EHG|000|B66)$", d)
    if m:
        x = m.group(1); return f"{x[0]} {x[1:4]} {x[4:7]} {x[7:]}"
    m = re.match(r"^(F002G\d{5})EHG$", d)
    if m:
        x = m.group(1); return f"F 002 {x[4:7]} {x[7:]}"
    return None

def split_codes(s):
    out = []
    for ln in lines(s):
        for c in re.split(r"\s*/\s*", ln):
            c = re.sub(r"\(.*?\)", "", c).strip()
            if c: out.append(c)
    return out

bosch, ngk, champ = {}, {}, {}
def add(store, brand, ptype, pn, make, items, raw, extra_specs, alt=None, conf="high", note=None, pretty=None):
    r = store.get(pn)
    if r is None:
        r = base(SRC, REF, "pdf", brand, ptype, pretty or f"{brand} spark plug {pn}", pn, vehicle_segment="car", confidence=conf, notes=note)
        store[pn] = r
    r["specs"].update({k: v for k, v in extra_specs.items() if v})
    for a in alt or []:
        if a not in r["alt_part_numbers"] and len(r["alt_part_numbers"]) < 10: r["alt_part_numbers"].append(a)
    for it in items:
        if it not in r["fitment"]: r["fitment"].append(it)
    for t in raw:
        if t not in r["fitment_raw"]: r["fitment_raw"].append(t)

with pdfplumber.open(PDF) as pdf:
    for pi, page in enumerate(pdf.pages):
        for t in page.extract_tables():
            make = None
            for row in t[2:]:
                row = [c or "" for c in row]
                if row[0].strip(): make = MAKE.get(re.sub(r"\s+", " ", row[0]).strip(), re.sub(r"\s+", " ", row[0]).strip())
                models, oe, bpn, form, ngkc, champc = row[1:7]
                items = [fit_item(make, x) for x in split_models(models)]
                raw = [f"{make}: " + re.sub(r"\s+", " ", cl(models).replace("\n", " ")).strip()]
                oes = [f"{OEPFX.get(make, make.upper())} {o}" for o in lines(oe)]
                plines = lines(bpn)
                pns = []
                for ln in plines:
                    pk = bosch_pn(ln.split()[0]) if ln.split() else None
                    if pk:
                        pack = re.search(r"Pack of (\d+)", ln, re.I)
                        pns.append((pk, pack.group(1) if pack else None, ln))
                forms = [re.sub(r"\s+", " ", re.sub(r"\(.*?\)", "", f)).strip() for f in lines(form)]
                gaps = {re.sub(r"\s+", " ", re.sub(r"\(.*?\)", "", f)).strip(): (re.search(r"Gap\s*([\d.]+\s*mm)", f, re.I) or [None, None])[1] for f in lines(form)}
                cng_note = "For 1.5x life with CNG" if "1.5x" in cl(bpn) else None
                ngks = split_codes(ngkc); champs = split_codes(champc)
                # NGK code with a printed gap (e.g. KR6A-10 (Gap 0.9mm))
                ngk_gap = re.search(r"Gap\s*([\d.]+\s*mm)", cl(ngkc), re.I)
                note_row = (f"Row of the Bosch application chart lists {len(pns)} Bosch plug(s) for these models; where several are listed they are alternatives "
                            f"(for example petrol vs CNG or pack size), so check the exact engine. ")
                for k, (pk, pack, ln) in enumerate(pns):
                    formula = forms[k] if len(forms) == len(pns) else None
                    sp = {"series": "Bosch spark plug (application chart)", "type_code": formula, "pack": f"pack of {pack}" if pack else None,
                          "gap": gaps.get(formula) if formula else None}
                    n = note_row + ("Type formulas printed for this row: " + ", ".join(forms) + ". " if forms and not formula else "")
                    if cng_note and "1.5x" in ln.lower() or (cng_note and k == len(pns) - 1 and len(pns) > 1):
                        n += "Chart remark on the second plug: For 1.5x life with CNG. "
                    n += "NGK equivalents: " + ", ".join(ngks) + ". Champion equivalents: " + (", ".join(champs) or "none printed") + "."
                    add(bosch, "Bosch", "spark plug", pk, make, items, raw, sp, alt=oes, conf="high", note=n,
                        pretty=f"Bosch spark plug {pk}" + (f" ({formula})" if formula else ""))
                for c in ngks:
                    add(ngk, "NGK", "spark plug", c, make, items, raw, {"plug_code": c, "gap": ngk_gap.group(1) if ngk_gap and len(ngks) == 1 else None},
                        conf="medium", note="Equivalent plug printed in the Bosch spark plug application chart (NGK column) for these models; cross-check against NGK's own chart.")
                for c in champs:
                    add(champ, "Champion", "spark plug", c, make, items, raw, {"plug_code": c},
                        conf="medium", note="Equivalent plug printed in the Bosch spark plug application chart (Champion column) for these models; cross-check against Champion's own catalogue.")

out = ROOT / "research"
write(out / "r5-bosch-plugs.jsonl", bosch.values())
write(out / "r5-ngk.jsonl", ngk.values())
write(out / "r5-champion.jsonl", champ.values())
