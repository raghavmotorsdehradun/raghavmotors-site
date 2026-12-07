"""ZIP: compare car models parsed from the catalogue grid (prone to neighbouring-cell leaks) with the price list rows."""
import json, collections, sys
sys.path.insert(0, '.')
from unify.cars import Cars
cars = Cars()
recs = collections.defaultdict(dict)
for f in ['zip-catalogue-2026-03', 'zip-pricelist-2026-03', 'zip-cabin-2026-01']:
    for l in open(f'raw/{f}.jsonl'):
        d = json.loads(l); recs[d['part_number']][f] = d
def models(d):
    out = set()
    for t in d.get('fitment_raw') or []:
        got, _ = cars.resolve(t.replace('/', ' , '), fuzzy=True)
        out |= {(g.make, g.model) for g in got if g.model}
    return out
rows = []
for pn, s in sorted(recs.items()):
    if 'zip-pricelist-2026-03' not in s: continue
    pl = models(s['zip-pricelist-2026-03'])
    for f in ['zip-catalogue-2026-03', 'zip-cabin-2026-01']:
        if f in s:
            extra = models(s[f]) - pl
            if extra and pl:
                rows.append(dict(pn=pn, src=f, extra=sorted(map(list, extra)), grid=s[f]['fitment_raw'], pricelist=s['zip-pricelist-2026-03']['fitment_raw']))
json.dump(rows, open('qa/zip-crosscheck.json', 'w'), indent=1)
print(len(rows))
for r in rows: print(r['pn'], r['src'][:8], r['extra'], '| grid:', r['grid'], '| list:', r['pricelist'])
