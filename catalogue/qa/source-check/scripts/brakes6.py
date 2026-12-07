import json,re,collections,sys
from common import *
rows=json.load(open('/tmp/qa/brakes_rows.json'))
byk=collections.defaultdict(list)
for r in rows: byk[nz(r['pn'])].append(r)
recs=[r for r in load_records() if r['_file']=='research/r5-bosch-brakes']
out=[];cnt=collections.Counter()
used=set()
def toks(s): return [nz(t) for t in re.split(r'[\s,/()]+',s) if nz(t)]
for r in recs:
    k=nz(r['part_number']); rs=byk.get(k)
    if not rs: out.append(('PN',r)); cnt['pn_not_in_tables']+=1; continue
    used.add(k)
    sp=r['specs']
    # short key: any row
    if sp.get('short_key') and not any(nz(sp['short_key'])==nz(x['sk']) for x in rs): out.append(('SK',r,[x['sk'] for x in rs])); cnt['sk']+=1
    if sp.get('description') and not any(nz(sp['description'])==nz(x['desc']) for x in rs): out.append(('DESC',r,[x['desc'] for x in rs])); cnt['desc']+=1
    pages={x['page'] for x in rs}
    if not set(r['_pages'])&pages: out.append(('PAGE',r,sorted(pages))); cnt['page']+=1
    src=' '.join(x['app']+' '+(x['section'] or '') for x in rs)
    srcn=nz(src)
    miss=[t for it in (r.get('fitment_raw') or []) for t in toks(it) if t not in srcn]
    app_only=' '.join(x['app'] for x in rs)
    # row application tokens missing from the record
    recn=nz(' '.join(r.get('fitment_raw') or [])+r['name_raw'])
    missrow=[t for x in rs for t in toks(x['app']) if t not in recn and t!='ALL']
    if miss: out.append(('FIT-REC-NOT-IN-SRC',r,miss,src[:150])); cnt['fit_rec_not_src']+=1
    elif missrow: out.append(('FIT-SRC-NOT-IN-REC',r,missrow,app_only[:150])); cnt['fit_src_not_rec']+=1
    else: cnt['ok']+=1
print(cnt)
rec_k={nz(r['part_number']) for r in recs}
nr=[x for x in rows if nz(x['pn']) not in rec_k]
print('rows no record:',len(nr),len({nz(x['pn']) for x in nr}))
for x in nr[:50]: print(' NOREC',x['page'],x['pn'],x['sk'],x['desc'],'|',x['app'])
for o in out[:60]:
    r=o[1]; print(o[0],r['_line'],r['part_number'],r['name_raw'][:60],'|',o[2:] )
json.dump([(o[0],o[1]['_line'],o[1]['part_number'],str(o[2:])[:400]) for o in out],open('/tmp/qa/brakes6.json','w'))
