"""Valeo India passenger-car hydraulics catalogues (2025, 2026) -> RawRecords.
Application chart: columns CMC / CRC / CSC found by x position (they differ between the two books).
Product-card pages ("Part Number / OE Reference / Make / Suitable For") add OE reference numbers."""
import re, collections
from web_valeo_common import *
CFG = {
 "hyd2025": dict(chart=range(4, 9), cards=range(9, 21), make_in_row=True, model=(130, 255), cap=(255, 300), fuel=(300, 335), eng=None,
                 yrs=(335, 400), pnx=395, cols=[(0, 430, "CMC"), (430, 490, "CRC"), (490, 999, "CSC")]),
 "hyd2026": dict(chart=range(4, 14), cards=range(14, 32), make_in_row=False, model=(0, 170), cap=(170, 210), fuel=(210, 250), eng=(250, 335),
                 yrs=(335, 400), pnx=395, cols=[(0, 440, "CSC"), (440, 490, "CMC"), (490, 999, "CRC")]),
}
PT = {"CMC": "clutch master cylinder", "CRC": "clutch release cylinder", "CSC": "clutch concentric slave cylinder (CSC)"}
PN = re.compile(r'^\d{6,7}$')
def clean(s): return re.sub(r'\s*\u066e\s*', '-', s).strip()
def col_of(cfg, x):
    for lo, hi, n in cfg["cols"]:
        if lo <= x < hi: return n
def chart(key):
    cfg = CFG[key]; out = []; make = None; pend_model = None; prev = None
    for pg in cfg["chart"]:
        for y, row in make_rows(key, pg):
            if y > 700 or y < 45: continue
            a = [(x, t) for x, _, t, _ in row]
            if any(t in ('Capacity', 'Suitable', 'APPLICATION', 'CHART') for x, t in a): continue
            cap = [t for x, t in a if cfg["cap"][0] <= x < cfg["cap"][1] and re.match(r'^\d\.\d$', t)]
            yrs = [t for x, t in a if cfg["yrs"][0] <= x < cfg["yrs"][1]]
            pns = [(x, t) for x, t in a if x >= cfg["pnx"] and (PN.match(t) or t in ('(WB)', '(WOB)'))]
            fuel = ' '.join(t for x, t in a if cfg["fuel"][0] <= x < cfg["fuel"][1])
            eng = ' '.join(t for x, t in a if cfg["eng"] and cfg["eng"][0] <= x < cfg["eng"][1])
            mk = ' '.join(t for x, t in a if x < 130) if cfg["make_in_row"] else ''
            model = ' '.join(t for x, t in a if cfg["model"][0] <= x < cfg["model"][1] and (cfg["make_in_row"] or x < 170))
            if not cfg["make_in_row"]:
                if not cap and not yrs and not pns and model and model.replace(' ', '').isupper() and len(a) <= 3 and not any(c.isdigit() for c in model):
                    make = model if model in ('MG', 'BMW') else model.title(); pend_model = None; prev = None; continue
                mk = make or ''
            if cap or (yrs and model):
                if prev is not None and False: pass
                d = dict(make=mk, model=(pend_model + ' ' + model).strip() if (pend_model and not mk) or (pend_model and not cfg["make_in_row"] and False) else model,
                         cap=cap[0] if cap else None, fuel=fuel, eng=eng, years=yrs, pns=list(pns), pg=pg)
                if pend_model and cfg["make_in_row"] and not mk: d["make"] = out[-1]["make"] if out else ''
                pend_model = None; out.append(d); prev = d
            elif prev is not None and not model and (not mk or not cfg["make_in_row"]):       # continuation line of the previous row
                prev["pns"] += pns
                if fuel: prev["fuel"] = (prev["fuel"] + ' ' + fuel).strip()
                if eng: prev["eng"] = (prev["eng"] + ' ' + eng).strip()
                if yrs and not prev["years"]: prev["years"] = yrs
            elif model and not cap and not yrs and not pns:         # model name wrapped, data on next line
                pend_model = (pend_model + ' ' + model) if pend_model else model
                if cfg["make_in_row"] and mk: out.append(dict(make=mk, model=model, cap=None, fuel='', eng='', years=[], pns=[], pg=pg, wrap=True)); prev = None; pend_model = None
            elif model and prev is not None and not cap:
                pass
    # merge wrapped model rows (2025: 'Volkswagen Beetle (..) RSI' then '4MOTION ...')
    res = []; i = 0
    while i < len(out):
        d = out[i]
        if d.get("wrap") and i + 1 < len(out):
            n = out[i + 1]; n["make"] = n["make"] or d["make"]; n["model"] = (d["model"] + ' ' + n["model"]).strip(); i += 1; continue
        if d.get("wrap"): i += 1; continue
        res.append(d); i += 1
    return res
def yr(years):
    ys = [t for t in years]
    f = to_year(ys[0]) if ys else None
    t = to_year(ys[1]) if len(ys) > 1 else None
    return f, t, (len(ys) > 1 and not t)
def cards_oe(key):
    """PN -> list of OE reference numbers from the product-card pages"""
    cfg = CFG[key]; oe = collections.defaultdict(list); cur = None; mode = None
    for pg in cfg["cards"]:
        for y, row in make_rows(key, pg):
            if y < 45: continue
            a = [(x, t) for x, _, t, _ in row if x >= 360 and x < 700]
            lab = [t for x, _, t, _ in row if 245 <= x < 300]
            toks = [t for x, t in a]
            if 'Part' in lab and toks and PN.match(toks[0]): cur = toks[0]; mode = 'oe'; continue
            if toks and PN.match(toks[0]) and len(toks) == 1 and not lab and mode is None: cur = toks[0]; mode = 'oe'; continue
            if 'Part' in lab: continue
            if 'OE' in lab: mode = 'oe'
            if 'Make' in lab or 'Suitable' in lab: mode = None
            if len(toks) == 1 and PN.match(toks[0]) and not lab and mode in (None, 'oe') and cur is not None and False: pass
            if mode == 'oe' and cur:
                for t in toks:
                    if t != '/' and any(c.isdigit() for c in t) and re.match(r'^[A-Z0-9][A-Za-z0-9\-]{4,}$', t): oe[cur].append(t)
    return oe
def build(key):
    cfg = CFG[key]; rows_ = chart(key); oe = cards_oe(key); recs = collections.OrderedDict()
    for d in rows_:
        f, t, open_ = yr(d["years"])
        note = ' '.join(x for x in [(d["cap"] + 'L') if d["cap"] else '', d["fuel"], d["eng"]] if x) or None
        fit = dict(make=d["make"], model=clean(d["model"]), year_from=f, year_to=t, note=note + (' (to present)' if open_ else '') if note else ('to present' if open_ else None))
        raw = ' '.join(x for x in [d["make"], clean(d["model"]), d["cap"] or '', d["fuel"], d["eng"], ' '.join(d["years"])] if x)
        last = None
        for x, tok in d["pns"]:
            if tok.startswith('('):
                if last: recs[last]["variant"] = {"(WB)": "with bearing", "(WOB)": "without bearing"}[tok]
                continue
            c = col_of(cfg, x); k = (tok, c); last = k
            r = recs.setdefault(k, dict(pages=set(), fit=[], raw=[]))
            r["pages"].add(d["pg"]); r["fit"].append(fit); r["raw"].append(raw)
    out = []
    for (pn, c), r in recs.items():
        pages = sorted(r["pages"]); specs = {"type_code": c}
        if r.get("variant"): specs["variant"] = r["variant"]
        o = sorted(set(oe.get(pn, [])))
        out.append(rec(source=f"valeo-india-{key}", source_ref=f"{src(key, pages[0])}#pages={','.join(map(str, pages))}", part_number=pn,
                       product_type=PT[c], name_raw=f"Valeo {PT[c]} {pn}", alt_part_numbers=o, specs=specs, fitment=r["fit"], fitment_raw=r["raw"],
                       notes="alt_part_numbers are OE reference numbers from the product-card pages" if o else None,
                       confidence="high" if all(f["make"] and f["model"] for f in r["fit"]) else "medium"))
    return out
if __name__ == '__main__':
    import sys
    for k in sys.argv[1:] or CFG:
        o = build(k); print(k, len(o), collections.Counter(r["product_type"] for r in o), "with OE:", sum(1 for r in o if r["alt_part_numbers"]))
