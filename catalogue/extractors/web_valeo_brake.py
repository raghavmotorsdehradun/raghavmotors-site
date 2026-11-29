"""Valeo India brake pad catalogues (2025 India + European 2026) -> research/valeo.jsonl records."""
import re, sys, collections
from web_valeo_common import *
SKIP = {'FRONT', 'REAR', 'PART', 'NUMBER', 'SUITABLE', 'FOR', 'FUEL', 'CAPACITY', 'FROM', 'TO'}
PN = re.compile(r'^\d{6}\*?$')
def cards(key, pages):
    """product-card pages: PN -> position and pad dimensions (width / height / thickness, mm)"""
    out = {}; cur = None
    for pg in pages:
        for y, row in make_rows(key, pg):
            lab = [t for x, _, t, _ in row if x < 200]; val = [t for x, _, t, _ in row if x >= 200]
            if lab[:1] == ['Part'] and val and re.match(r'^\d{6}$', val[0]): cur = out.setdefault(val[0], dict(pg=pg)); continue
            if cur is None: continue
            if lab[:1] == ['Fitment'] and val: cur['pos'] = val[0].lower()
            if lab[:1] == ['Width']:
                m = re.findall(r'[\d.]+', ' '.join(val))
                if len(m) == 3: cur['w'], cur['h'], cur['t'] = m
    return out
def parse(key, pages, seg_default="car"):
    make = None; recs = collections.OrderedDict(); nrows = 0
    for pg in pages:
        for y, row in make_rows(key, pg):
            toks = [t for _, _, t, _ in row]
            if y > 745 or y < 50 or not toks: continue
            cap = ' '.join(words(row, 245, 278))
            hasyrs = re.match(r'^(19|20)\d\d$', ' '.join(words(row, 322, 365)) or 'x') and any(re.match(r'^\d{6}', t) for t in words(row, 395, 700))
            if not re.match(r'^\d\.\d$', cap) and not hasyrs:
                ws = [x for x, *_ in row]
                txt = ' '.join(toks)
                if max(ws) < 100 and txt.isupper() and not any(c.isdigit() for c in txt) and txt not in ('PART', 'NUMBER') and 'PART' not in toks: make = txt
                elif any(re.match(r'^\d{6}', t) for t in toks) and 'Part' not in toks: print('UNPARSED', key, pg, y, toks)
                continue
            if not make: continue
            model = ' '.join(words(row, 0, 245)); cap = cap if re.match(r'^\d\.\d$', cap) else ''; fuel = ' '.join(words(row, 278, 322))
            yf = ' '.join(words(row, 322, 365)); yt = ' '.join(words(row, 365, 395))
            front = words(row, 395, 488); rear = words(row, 488, 700)
            nrows += 1
            mk = make if make in ('MG', 'BMW') or not make.isupper() else make.title()
            fit = dict(make=mk, model=model, year_from=to_year(yf), year_to=to_year(yt), note=' '.join(x for x in [(cap + 'L') if cap else '', fuel] if x) or None)
            raw = f"{make} {model} {cap} {fuel} {yf} {yt}".strip()
            for axle, ps in (('front', front), ('rear', rear)):
                ps = [p for p in ps if p != '/']
                if not ps: continue
                main = ps[0].rstrip('*'); alts = [p.rstrip('*') for p in ps[1:]]
                k = (main, axle)
                r = recs.setdefault(k, dict(pages=set(), fit=[], raw=[], alts=set(), shim=set()))
                r['pages'].add(pg); r['fit'].append(fit); r['raw'].append(raw); r['alts'].update(alts)
                r['shim'].update(p.rstrip('*') for p in ps if p.endswith('*'))
    cd = cards(key, range(15, 37)); out = []
    for (pn, axle), r in recs.items():
        pages = sorted(r['pages']); c = cd.get(pn, {})
        if c.get('pos') and c['pos'] != axle: print('POSITION MISMATCH', pn, axle, c)
        out.append(rec(source_ref=f"{src(key, pages[0])}#pages={','.join(map(str, pages + ([c['pg']] if c else [])))}", part_number=pn,
            product_type=f"brake pads ({axle})", name_raw=f"Valeo brake pad set {axle} {pn}",
            alt_part_numbers=sorted(r['alts']), specs=dict(axle=axle, **({'width_mm': c['w'], 'height_mm': c['h'], 'thickness_mm': c['t']} if 'w' in c else {}), **({'with_shim': ', '.join(sorted(r['shim'])), 'note': 'numbers marked * in the catalogue are with shim'} if r['shim'] else {})),
            fitment=r['fit'], fitment_raw=r['raw'], notes=None if key == 'brake2025' else "European brake pad catalogue 2026"))
    mains = {r['part_number'] for r in out}
    for r in list(out):
        for a in r['alt_part_numbers']:
            if a in mains or a not in cd: continue
            c = cd[a]; mains.add(a)
            out.append(rec(source_ref=f"{src(key, c['pg'])}#pages={c['pg']}", part_number=a, product_type=r['product_type'], name_raw=f"Valeo brake pad set {r['specs']['axle']} {a}",
                alt_part_numbers=[r['part_number']], specs=dict(r['specs'], **({'width_mm': c['w'], 'height_mm': c['h'], 'thickness_mm': c['t']} if 'w' in c else {})),
                fitment=r['fitment'], fitment_raw=r['raw'] if 'raw' in r else r['fitment_raw'],
                notes=f"Printed as an alternative number next to {r['part_number']} in the application chart (fitment copied from that row)", confidence="medium"))
    return out, nrows
if __name__ == '__main__':
    o, n = parse('brake2025', range(4, 40)); print(len(o), n)
    for r in o[:5]: print(r['part_number'], r['product_type'], len(r['fitment']), r['source_ref'])
