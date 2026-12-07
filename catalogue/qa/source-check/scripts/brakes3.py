from wordrow import *
doc=fitz.open(ROOT+'inputs/shop/bosch_automotive_india_brakes_catalogue.pdf')
PNEND=r'\d{3}-[0-9A-Z]{3}\b|\b\d{3}\s*-?\s*(?:8F8|4AR|E7A)\b'
pagel={}
issues=[];cnt=collections.Counter()
for r in load_records():
    if r['_file']!='research/r5-bosch-brakes': continue
    pi=r['_page']-1
    L=pagel.setdefault(pi,page_lines(doc,pi))
    n=nz(r['part_number'])
    idx=[i for i,ws in enumerate(L) if n in nz(ltxt(ws))]
    if not idx:
        # search all pages
        found=None
        for p2 in range(len(doc)):
            L2=pagel.setdefault(p2,page_lines(doc,p2))
            for i,ws in enumerate(L2):
                if n in nz(ltxt(ws)): found=(p2,i);break
            if found:break
        if found: cnt['other_page']+=1; issues.append((r['_line'],r['part_number'],'page',r['_page'],found[0]+1)); L=pagel[found[0]]; idx=[found[1]]
        else: cnt['pn_missing']+=1; issues.append((r['_line'],r['part_number'],'PN-NOT-FOUND')); continue
    i=idx[0]
    rt=rowtext(L,i,PNEND); rn=nz(rt)
    miss=[]
    for it in (r.get('fitment_raw') or []):
        for tk in re.split(r'[\s,/()]+',it):
            if nz(tk) and nz(tk) not in rn: miss.append(tk)
    sk=r['specs'].get('short_key')
    if sk and nz(sk) not in rn: miss.append('SK:'+sk)
    desc=r['specs'].get('description')
    if desc:
        for tk in re.split(r'[\s,/()]+',desc):
            if nz(tk) and nz(tk) not in rn: miss.append('D:'+tk)
    if miss: cnt['miss']+=1; issues.append((r['_line'],r['part_number'],r['_page'],miss,rt[:140]))
    else: cnt['ok']+=1
print(cnt)
for x in issues[:int(sys.argv[1])]: print(x)
json.dump(issues,open('/tmp/qa/brakes_issues.json','w'))
