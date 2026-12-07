from common import *
recs=load_records()
cache={}
stats=collections.defaultdict(collections.Counter)
for r in recs:
    pg=cache.setdefault(r['_pdf'],pages(r['_pdf']))
    k=r['_file']
    if pg is None: stats[k]['noText']+=1; continue
    pn=r.get('part_number')
    if not pn: stats[k]['noPN']+=1; continue
    n=nz(pn)
    if r['_page'] and r['_page']<=len(pg):
        if n in nz(pg[r['_page']-1]): stats[k]['ok']+=1; continue
    if n in nz(''.join(pg)): stats[k]['otherpage']+=1; continue
    stats[k]['MISSING']+=1
for k,v in stats.items(): print(k,dict(v))
