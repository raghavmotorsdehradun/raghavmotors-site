from wordrow import *
doc=fitz.open(ROOT+'inputs/shop/bosch_automotive_india_brakes_catalogue.pdf')
PNEND=r'\d{3}-[0-9A-Z]{3}\b'
pagel={};issues=[];cnt=collections.Counter()
pagetxt={}
for r in load_records():
    if r['_file']!='research/r5-bosch-brakes': continue
    pi=r['_page']-1
    L=pagel.setdefault(pi,page_lines(doc,pi))
    for p2 in r['_pages']:
        pagel.setdefault(p2-1,page_lines(doc,p2-1)); pagetxt.setdefault(p2-1,nz(' '.join(ltxt(w) for w in pagel[p2-1])))
    unionpage=''.join(pagetxt[p2-1] for p2 in r['_pages'])
    n=nz(r['part_number'])
    idx=[i for i,ws in enumerate(L) if n in nz(ltxt(ws))]
    if not idx: cnt['pn_not_on_page']+=1; issues.append((r['_line'],r['part_number'],'PN-NOT-ON-PAGE')); continue
    # rowtext: the text of this row only (until next PN)
    i=idx[0]
    ws=L[i]
    txt=ltxt(ws)
    # cut at this PN's occurrence, remove the second PN if two on a line
    pns=list(re.finditer(r'(?:\b(?:F|0|1)\s\d{3}\s[A-Z0-9]{3}\s\d{3}-[0-9A-Z]{3}\b|\b(?:F|0)\s\d{3}\s\d{3}\s\d{3}-[0-9A-Z]{3}\b|\b0 \d{3} \d{3} \d{3}-\w{3})',txt))
    rt=txt
    if len(pns)>1:
        # choose segment starting at our PN
        for k,m in enumerate(pns):
            if n in nz(m.group(0)): rt=txt[m.start():(pns[k+1].start() if k+1<len(pns) else None)]
    j=i+1;extra=[]
    while j<len(L) and j<i+3 and not re.search(PNEND,ltxt(L[j])):
        extra.append(ltxt(L[j])); j+=1
    rt2=rt+' '+' '.join(extra)
    rn=nz(rt2)
    recfit=nz(' '.join(r.get('fitment_raw') or [])+r['name_raw'])
    # (a) record fitment tokens must be on page
    miss=[tk for it in (r.get('fitment_raw') or []) for tk in re.split(r'[\s,/()]+',it) if nz(tk) and nz(tk) not in unionpage]
    # (b) row tokens (words after description) missing from record
    rowtoks=[tk for tk in re.split(r'[\s,/()]+',re.sub(r'\d[\d,]*\.\d\d','',rt2)) if len(nz(tk))>=3 and not re.match(r'^[\d.]+$',tk)]
    pnparts=set(nz(x) for x in re.split(r'\s',r['part_number']))
    miss_b=[tk for tk in rowtoks if nz(tk) not in recfit and nz(tk) not in pnparts and nz(tk) not in nz(' '.join(str(v) for v in r['specs'].values()))]
    if miss: cnt['rec_not_on_page']+=1; issues.append((r['_line'],r['part_number'],r['_page'],'REC-NOT-ON-PAGE',miss))
    elif miss_b: cnt['row_not_in_rec']+=1; issues.append((r['_line'],r['part_number'],r['_page'],'ROW-NOT-IN-REC',miss_b[:8],rt2[:120]))
    else: cnt['ok']+=1
print(cnt)
for x in issues[:int(sys.argv[1])]: print(x)
json.dump(issues,open('/tmp/qa/brakes_issues.json','w'))
