import fitz,re,json,collections
from common import *
doc=fitz.open(ROOT+'inputs/shop/Catrol List Price Page_20075594_CO1.pdf')
rows={}
for pi,p in enumerate(doc):
    words=p.get_text('words')
    if p.rotation in (90,270):
        words=[(-w[3],w[0],-w[1],w[2],w[4]) for w in words]
    lines=collections.defaultdict(list)
    for w in words: lines[round((w[1]+w[3])/2/3)].append(w)
    ks=sorted(lines)
    hdr=None
    for k in ks:
        ws=sorted(lines[k],key=lambda w:w[0])
        txt=' '.join(w[4] for w in ws)
        if txt.startswith('BRAND NAME'):
            hdr=[( (w[0]+w[2])/2, w[4]) for w in ws if w[4]!='BRAND' and w[4]!='NAME']
            # merge '1 Pack'
            continue
        if hdr is None: continue
        # data row
        nums=[w for w in ws if re.fullmatch(r'\d{2,6}',w[4]) and w[0]>hdr[0][0]-60]
        # product name = words before first price number whose x >= first hdr x - 30
        first=hdr[0][0]-35
        name=' '.join(w[4] for w in ws if w[2]<first+0 or not re.fullmatch(r'\d[\d,]*',w[4]))
        name=' '.join(w[4] for w in ws if w[0]<first)
        cols=[]
        for w in ws:
            if w[0]>=first and re.fullmatch(r'\d[\d,]*',w[4]):
                c=(w[0]+w[2])/2
                best=min(hdr,key=lambda h:abs(h[0]-c)); cols.append(best[1])
        if name and cols: rows.setdefault((pi+1,nz(name)),[]).append((name,cols))
json.dump({f'{k[0]}|{k[1]}':v for k,v in rows.items()},open('/tmp/qa/castrol_rows.json','w'))
def normpack(s):
    s=s.strip().lower().replace(' ','')
    m=re.match(r'([\d.]+)(l|ml|gm|kg)',s)
    if not m: return s
    v=float(m.group(1)); u=m.group(2)
    if u=='ml': return ('L',v/1000)
    if u=='l': return ('L',v)
    if u=='gm': return ('kg',v/1000)
    return ('kg',v)
recs=[r for r in load_records() if r['_file']=='research/r5-castrol' and 'Catrol' in r['_pdf']]
print(len(recs),len(rows))
for r in recs:
    nm=nz(re.sub(r'^Castrol\s+','',r['name_raw']))
    pg=r['_page']
    cand=[(k,v) for k,v in rows.items() if k[0]==pg and (k[1]==nm or nm in k[1] or k[1] in nm)]
    ps=r['specs'].get('pack_sizes') or r['specs'].get('pack_size')
    if not cand: print('NOROW',pg,r['name_raw']); continue
    k,v=cand[0]; src=[c for c in v[0][1]]
    srcp=[normpack(c) for c in src if re.match(r'[\d.]+\s*(l|ml|gm|kg)$',c)]
    srcp_small=sorted(set(x for x in srcp if not(isinstance(x,tuple) and ((x[0]=='L' and x[1]>=20) or (x[0]=='kg' and x[1]>=20)))))
    if ps:
        recp=sorted(set(normpack(x) for x in re.split(r'[;]',ps) if x.strip()))
        if '1 Pack' in src: continue
        if recp!=srcp_small: print('PACK',pg,r['name_raw'],'REC',ps,'SRC',src)
