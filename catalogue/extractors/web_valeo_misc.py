"""Valeo India: European brake pad cards (2026), multi-connection wiper blades (2025), horns/relay (2026, 2025),
TTM (VW/Skoda) headlamps leaflet (2026). All values are read from the flipbook SVG text layers."""
import re, collections
from web_valeo_common import *

# ---------------- European brake pads 2026: card layout ----------------
def eu_brake():
    key = "brake_eu2026"; cards = []; cur = None; field = None
    for pg in range(3, 8):
        for y, row in make_rows(key, pg):
            if y < 50: continue
            lab = [t for x, _, t, _ in row if x < 140]; val = [t for x, _, t, _ in row if x >= 140]
            if lab and lab[0] == 'Part': cur = dict(pg=pg, pn=' '.join(val), make='', suit='', wva='', pos=''); cards.append(cur); field = 'pn'; continue
            if lab:
                field = {'Make': 'make', 'Suitable': 'suit', 'WVA': 'wva', 'Fitment': 'pos'}.get(lab[0], field)
            if cur and field and val: cur[field] = (cur[field] + ' ' + ' '.join(val)).strip()
    out = []
    for c in cards:
        if not re.match(r'^\d{6}$', c['pn']): continue
        c['make'] = re.sub(r'[\ue000-\uf8ff]', '', c['make']).strip(); c['suit'] = re.sub(r'[\ue000-\uf8ff]', '', c['suit']).strip()
        mm = re.match(r'(Mercedes Benz|Land Rover|Alfa Romeo|Audi / Porsche|\S+)', c['make']); extra = c['make'][mm.end():].strip(); c['make'] = mm.group(1)
        c['suit'] = (extra + ' ' + c['suit']).strip() if extra and not c['suit'].startswith(extra) else c['suit']
        suit = c['suit'][len(c['make']):].strip() if c['suit'].startswith(c['make']) else c['suit']
        models = [m.strip() for m in suit.split(' / ') if m.strip()]
        models = [m.rstrip('/ ').strip() for m in models]
        wva = [w.strip() for w in re.split(r'\s*/\s*', c['wva']) if w.strip()]
        pos = c['pos'].strip().lower()
        out.append(rec(source="valeo-india-brake_eu2026", source_ref=f"{src(key, c['pg'])}", part_number=c['pn'],
            product_type=f"brake pads ({pos})" if pos in ('front', 'rear') else "brake pads", name_raw=f"Valeo brake pad set {pos} {c['pn']}".replace('  ', ' '),
            specs={"axle": pos, "wva_numbers": ', '.join(wva)}, fitment=[dict(make=c['make'], model=m, year_from=None, year_to=None, note=None) for m in models],
            fitment_raw=[f"{c['make']} {c['suit']}"], notes="European brake pad catalogue 2026; years not printed; WVA = industry brake pad type number", confidence="high"))
    return out

# ---------------- Wipers: multi connection ----------------
def yy(s):
    v = int(s); return 1900 + v if v >= 60 else 2000 + v
def wiper():
    key = "wiper_mc2025"; prods = {}
    for y, row in make_rows(key, 2):
        a = [(x, t) for x, _, t, _ in row]
        pn = [t for x, t in a if 285 <= x < 300 and re.match(r'^589\d{3}$', t)]
        if pn:
            series = ' '.join(t for x, t in a if 335 <= x < 460)
            size = [t for x, t in a if 460 <= x < 500 and t.endswith('"')]
            prods[pn[0]] = dict(series=series, size=size[0] if size else None)
    fit = collections.defaultdict(list); make = None; nrows = 0; skipped = []
    for pg in range(4, 16):
        for y, row in make_rows(key, pg):
            if y > 740 or y < 45: continue
            a = [(x, t) for x, _, t, _ in row]
            size = [t for x, t in a if 305 <= x < 322 and re.match(r'^\d\d(/\d\d)?$', t)]
            size = [t if '/' in t else t + '/' + t for t in size]
            if not size:
                if len(a) <= 3 and all(x < 60 for x, t in a[:1]) and ' '.join(t for x, t in a).isupper() and a[0][0] < 50 and 'SOP' not in ' '.join(t for x, t in a): make = ' '.join(t for x, t in a)
                elif a and any(re.match(r'^589\d{3}$', t) for x, t in a): skipped.append((pg, y, a))
                continue
            nrows += 1
            model = ' '.join(t for x, t in a if x < 230)
            sop = [t for x, t in a if 230 <= x < 246 and re.match(r'^\d\d$', t)]
            eop = [t for x, t in a if 246 <= x < 300 and re.match(r'^\d\d$', t)]
            adapter = ' '.join(t for x, t in a if 360 <= x < 415)
            drv = [t for x, t in a if 415 <= x < 480 and re.match(r'^589\d{3}$', t)]
            pas = [t for x, t in a if x >= 480 and re.match(r'^589\d{3}$', t)]
            f = dict(make=(make if make in ('BMW','MG','DS') else make.title()) if make else None, model=model, year_from=yy(sop[0]) if sop else None, year_to=yy(eop[0]) if eop else None)
            sz = size[0].split('/')
            raw = f"{make} {model} {' '.join(sop)}-{' '.join(eop)} {size[0]} {adapter}"
            for side, ps, inch in (("driver side", drv, sz[0]), ("passenger side", pas, sz[1])):
                for p in ps:
                    fit[p].append((dict(f, note=f"{side} {inch} in, adapter {adapter}"), raw, pg))
    out = []
    for pn in sorted(fit):
        pr = prods.get(pn, {}); pages = sorted({p for *_, p in fit[pn]})
        out.append(rec(source="valeo-india-wiper_mc2025", source_ref=f"{src(key, pages[0])}#pages={','.join(map(str, pages))}", part_number=pn,
            product_type="wiper blade", name_raw=f"Valeo {pr.get('series') or 'Multi Connection'} wiper blade {pr.get('size') or ''}".strip(),
            specs={k: v for k, v in dict(length=pr.get('size'), series=pr.get('series') or None).items() if v},
            fitment=[x[0] for x in fit[pn]], fitment_raw=[x[1] for x in fit[pn]],
            notes="Multi Connection wiper catalogue 2025; fitment lists include many European models; fit note gives driver/passenger side length and adapter type",
            confidence="high" if pr else "medium"))
    return out, nrows, skipped

# ---------------- Horns ----------------
def horn():
    out = []; rows_ = make_rows("horn_relay2026", 2)
    pnrows = []
    for y, row in rows_:
        for x, _, t, _ in row:
            if re.match(r'^4180\d\d$', t): pnrows.append((y, t))
    names = collections.defaultdict(list); dims = collections.defaultdict(list)
    for y, row in rows_:
        if not pnrows or y > 360 or y < 60: continue
        near = min(pnrows, key=lambda p: abs(p[0] - y))[1]
        for x, _, t, _ in row:
            if re.match(r'^4180\d\d$', t) or t in ('\u066e', '-') and x > 430: continue
            if re.match(r'^\d+$', t) and x > 430 and x < 480 or t == 'x' or (re.match(r'^\d+$', t) and x > 100000 or (re.match(r'^\d+$', t) and 430 <= x < 480)): dims[near].append((x, t))
            elif x < 430 and x >= 285 or x > 100000 and not re.match(r'^\d+$', t): names[near].append((-y, x if x < 1000 else 400, t))
    spec = {}
    for y, row in make_rows("horn_trumpet2025", 2):
        a = [t for x, _, t, _ in row]
        spec[y] = a
    tech = {}
    for y, a in spec.items():
        j = ' '.join(a)
        if j.startswith('dBA'): tech['sound_level_dba'] = ' '.join(a[1:]).replace(' ~ ', '-')
        if j.startswith('Hz'): tech['frequency_hz'] = ' '.join(a[1:]).replace(' ~ ', '-')
        if j.startswith('Volt'): tech['voltage_current'] = ' '.join(a[3:]) if a[:3] == ['Volt', '/', 'Amp'] else ' '.join(a[1:])
    for y, pn in sorted(pnrows, reverse=True):
        nm = ' '.join(t for _, _, t in sorted(names[pn])).replace('( ', '(')
        ds = [t for x, t in sorted(dims[pn], key=lambda i: (i[1] == 'x', 0))]
        nums = [t for x, t in sorted(dims[pn]) if re.match(r'^\d+$', t)]
        dim = ' x '.join(nums) if len(nums) == 2 else None
        is_relay = nm.startswith('Relay')
        specs = {}
        if dim: specs['dimensions_mm'] = dim
        if pn == '418005': specs.update({k: v for k, v in tech.items() if v})
        out.append(rec(source="valeo-india-horn_relay2026", source_ref=f"{src('horn_relay2026', 2)}", part_number=pn,
            product_type="horn relay" if is_relay else "horn", name_raw=f"Valeo {nm}" + ("" if (is_relay or "Horn" in nm) else " horn"), specs=specs, fits_all_cars=True,
            fitment=[], fitment_raw=[], vehicle_segment="car",
            notes="Universal-fit horn (catalogue lists no vehicle applications)" + ("; technical data for 418005 from the Electronic Trumpet Horn leaflet 2025 p2" if pn == '418005' else ''),
            confidence="high"))
    return out

# ---------------- Lighting TTM (VW / Skoda headlamps) ----------------
def lighting():
    key = "lighting_ttm2026"; out = []
    for pg in (2, 3):
        make = None; rows_ = make_rows(key, pg); blocks = []
        for y, row in rows_:
            a = [(x, t) for x, _, t, _ in row]; toks = [t for x, t in a]
            if len(toks) == 1 and toks[0].isalpha() and toks[0].lower() in ('volkswagen', 'skoda'): make = toks[0].title(); continue
            if toks and toks[0] == 'Part': blocks.append(dict(make=make, pns=[t for t in toks if re.match(r'^\d{6}$', t)], app=[], pos=[], typ=[], pg=pg)); continue
            if not blocks: continue
            if toks[0] == 'Application': blocks[-1]['app'] = [t for t in toks[1:] if t != 'Application']
            elif toks[0] == 'Fitment': blocks[-1]['pos'] = [t for t in toks[1:] if t in ('RH', 'LH')]
            elif toks[0] == 'Type': blocks[-1]['typ'] = [t for t in toks[1:] if t in ('Base', 'High')]
        for b in blocks:
            for i, pn in enumerate(b['pns']):
                app = b['app'][i] if i < len(b['app']) else None; pos = b['pos'][i] if i < len(b['pos']) else None; typ = b['typ'][i] if i < len(b['typ']) else None
                out.append(rec(source="valeo-india-lighting_ttm2026", source_ref=src(key, b['pg']), part_number=pn, product_type="headlamp",
                    name_raw=f"Valeo headlamp {b['make']} {app} {pos} {typ}".strip(), specs={k: v for k, v in dict(fitment_position={'RH': 'right', 'LH': 'left'}.get(pos), version=typ).items() if v},
                    fitment=[dict(make=b['make'], model=app, year_from=None, year_to=None, note=f"{pos} headlamp, {typ} version" if pos and typ else None)], fitment_raw=[f"{b['make']} {app} {pos} {typ}"],
                    notes="Valeo TTM lighting leaflet 2026", confidence="high" if app and pos and typ else "medium"))
    return out
if __name__ == '__main__':
    e = eu_brake(); print('eu brake', len(e), e[0]['part_number'], e[0]['fitment'][:2])
    w, n, sk = wiper(); print('wiper', len(w), 'rows', n, 'skipped', len(sk), sk[:3])
    h = horn(); print('horn', [(r['part_number'], r['name_raw'], r['specs']) for r in h])
    l = lighting(); print('light', [(r['part_number'], r['name_raw']) for r in l])
