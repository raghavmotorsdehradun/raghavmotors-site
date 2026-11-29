"""Valeo India brake pad catalogues (2025 India + European 2026) -> research/valeo.jsonl records."""
import re, sys, collections
from web_valeo_common import *
SKIP = {'FRONT', 'REAR', 'PART', 'NUMBER', 'SUITABLE', 'FOR', 'FUEL', 'CAPACITY', 'FROM', 'TO'}
PN = re.compile(r'^\d{6}\*?$')
def parse(key, pages, seg_default="car"):
    make = None; recs = collections.OrderedDict(); nrows = 0
    for pg in pages:
        for y, row in make_rows(key, pg):
            toks = [t for _, _, t, _ in row]
            if not toks or any(t in SKIP for t in toks) and not words(row, 245, 420): continue
            if len(words(row, 245, 420)) == 0 and all(x < 240 for x, *_ in row) and ''.join(toks).replace('&', '').replace('/', '').isupper() and len(' '.join(toks)) > 2:
                make = ' '.join(toks); continue
            if y < 60 or not make: continue
            model = ' '.join(words(row, 0, 245)); cap = ' '.join(words(row, 245, 278)); fuel = ' '.join(words(row, 278, 322))
            yf = ' '.join(words(row, 322, 365)); yt = ' '.join(words(row, 365, 425))
            front = words(row, 425, 488); rear = words(row, 488, 700)
            if not (model and front or rear) or not re.match(r'^[\d.]+$', cap or 'x') and cap: 
                continue
            nrows += 1
            fit = dict(make=make.title() if make.isupper() else make, model=model, year_from=to_year(yf), year_to=to_year(yt),
                       note=' '.join(x for x in [(cap + 'L') if cap else '', fuel] if x) or None)
            raw = f"{make} {model} {cap} {fuel} {yf} {yt}".strip()
            for axle, ps in (('front', front), ('rear', rear)):
                ps = [p for p in ps if p != '/']
                if not ps: continue
                main = ps[0].rstrip('*'); alts = [p.rstrip('*') for p in ps[1:]]
                k = (main, axle)
                r = recs.setdefault(k, dict(pages=set(), fit=[], raw=[], alts=set(), shim=any(p.endswith('*') for p in ps)))
                r['pages'].add(pg); r['fit'].append(fit); r['raw'].append(raw); r['alts'].update(alts)
                r['shim'] = r['shim'] or any(p.endswith('*') for p in ps)
    out = []
    for (pn, axle), r in recs.items():
        pages = sorted(r['pages'])
        out.append(rec(source_ref=f"{src(key, pages[0])}#pages={','.join(map(str, pages))}", part_number=pn,
            product_type=f"brake pads ({axle})", name_raw=f"Valeo brake pad set {axle} {pn}",
            alt_part_numbers=sorted(r['alts']), specs=dict(axle=axle, **({'note': 'alternative number marked * is with shim'} if r['shim'] else {})),
            fitment=r['fit'], fitment_raw=r['raw'], notes=None if key == 'brake2025' else "European brake pad catalogue 2026"))
    return out, nrows
if __name__ == '__main__':
    o, n = parse('brake2025', range(4, 40)); print(len(o), n)
    for r in o[:5]: print(r['part_number'], r['product_type'], len(r['fitment']), r['source_ref'])
