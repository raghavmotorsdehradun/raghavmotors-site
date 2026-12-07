from common import *
t=open("/tmp/qa/txt/Price List- July'26.txt").read().split('\f')
src=collections.defaultdict(list)
srcall=set()
for pi,p in enumerate(t):
    for l in p.split('\n'):
        m=re.match(r'\s*(.+?)\s{2,}([\d.]+)\*?\s+(\d[\d,]*)(?:\s+(\d[\d,]*))?\s*$',l)
        if m:
            prod,pack=m.group(1),m.group(2)
            src[(pi+1,nz(prod),pack)].append(l)
            srcall.add((nz(prod),pack))
def packval(ps):
    m=re.match(r'([\d.]+)\s*(\w+)',ps)
    v=float(m.group(1)); u=m.group(2).lower(); return v/1000 if u in('ml','gm','g') else v
recs=[r for r in load_records() if r['_file']=='raw/motul']
matched=set();bad=0
for r in recs:
    ps=r['specs'].get('pack_size'); 
    name=r['name_raw']; prod=re.sub(r'\s+[\d.]+\s*(L|ml)$','',name)
    pv=packval(ps)
    cands=[k for k in src if k[0]==r['_page'] and k[2] and abs(float(k[2])-pv)<1e-6 and (k[1]==nz(prod))]
    if not cands:
        # fuzzy: same page same pack and product text partially
        c2=[k for k in src if k[0]==r['_page'] and abs(float(k[2])-pv)<1e-6 and (nz(prod)[:12] in k[1] or k[1][:12] in nz(prod))]
        print('NOMATCH',r['_line'],name,'|',r['source_ref'],'|',[ (k[1],k[2]) for k in c2][:3]); bad+=1
    else: matched.add(cands[0])
    v=r['specs'].get('viscosity')
    if v and nz(v).replace('W','W') not in nz(prod) and nz(v) not in nz(prod): print('VISC?',name,v)
print(len(recs),bad)
allk=set(src)
print('source rows without record:',len(allk-matched))
for k in sorted(allk-matched): print(k, src[k][0].strip()[:90])
