from common import *
import json
t=open('/tmp/qa/txt/FC-RTP & MRP-AI-22.10.2026.txt').read().split('\f')
rows={}
for pi,p in enumerate(t):
    for l in p.split('\n'):
        m=re.search(r'([A-Z]{2,4}-[A-Z0-9-]+)\s+(.*?)\s+([\d.]+)\s+[\d,]+\s+(?:[\w,]+\s*)?$',l)
        if m: rows.setdefault(m.group(1),[]).append((pi+1,m.group(2),m.group(3),l))
F=[];cnt=collections.Counter()
for r in load_records():
    if r['_file']!='raw/amaron_lubes': continue
    pn=r['part_number']; sp=r['specs']
    if pn not in rows: print('NOROW',pn,r['name_raw']); continue
    pg,grade,pack,l=rows[pn][0]
    # pack
    ps=sp.get('pack_size','')
    pv=re.sub(r'[^\d.]','',ps)
    if ps and pv!=pack and float(pv or 0)!=float(pack):
        print('PACK',pn,ps,pack)
    v=sp.get('viscosity')
    if v and nz(v) not in nz(grade): print('VISC',pn,v,grade)
    for k in ('api','jaso'):
        if sp.get(k) and nz(sp[k]) not in nz(grade): print(k.upper(),pn,sp[k],'|',grade)
    if r['_page']!=pg: print('PAGE',pn,r['_page'],pg)
    cnt['n']+=1
print(cnt, len(rows))
extra=set(rows)-{r['part_number'] for r in load_records() if r['_file']=='raw/amaron_lubes'}
print('src rows not in records:',extra)
