from boschbrakes import *
PNRE=re.compile(r'^(?:F|0)$')
def parse():
    ar=extract_rows('bosch_automotive_india_brakes_catalogue.pdf')
    rows=[]
    for pg,lines in ar.items():
        cur=None
        for ws in lines:
            txt=[w[4] for w in ws]
            # PN detection: first word at x 630-640 and is F or 0 followed by 3-digit group
            main=[w for w in ws if w[0]>=620]
            if len(main)>=4 and re.match(r'^(F|0|1|2)$',main[0][4]) and re.match(r'^\d{3}$|^[A-Z]\d{2}$|^\d\d\d$',main[1][4]) :
                # assemble pn: words until short key (x ~729)
                pnw=[w[4] for w in main if w[0]<720]
                sk=[w[4] for w in main if 720<=w[0]<775]
                desc=[w[4] for w in main if 775<=w[0]<862]
                app=[w[4] for w in main if 862<=w[0]<1105]
                cur={'page':pg,'pn':' '.join(pnw),'sk':' '.join(sk),'desc':' '.join(desc),'app':' '.join(app)}
                rows.append(cur)
            elif cur and main and cur['page']==pg:
                # continuation
                desc=[w[4] for w in main if 775<=w[0]<862]; app=[w[4] for w in main if 862<=w[0]<1105]
                sk=[w[4] for w in main if 720<=w[0]<775]
                if desc or app or sk:
                    cur['desc']+=' '+' '.join(desc); cur['app']+=' '+' '.join(app); cur['sk']+=' '+' '.join(sk)
    return rows
if __name__=='__main__':
    rows=parse()
    print(len(rows))
    byk=collections.defaultdict(list)
    for r in rows: byk[nz(r['pn'])].append(r)
    recs=[r for r in load_records() if r['_file']=='research/r5-bosch-brakes']
    print(len(recs))
    issues=collections.Counter()
    for r in recs:
        k=nz(r['part_number'])
        c=byk.get(k)
        if not c: print('NO-ROW',r['part_number'],r['name_raw'],r['source_ref']); issues['norow']+=1; continue
        row=[x for x in c if r['_page']==x['page']] or c
        row=row[0]
        if row['page']!=r['_page']: print('PAGE',r['part_number'],r['_page'],row['page'])
        sp=r['specs']
        if sp.get('short_key') and nz(sp['short_key'])!=nz(row['sk']): print('SK',r['part_number'],sp['short_key'],'|',row['sk']); issues['sk']+=1
        if sp.get('description') and nz(sp['description'])!=nz(row['desc']): print('DESC',r['part_number'],sp['description'],'|',row['desc']); issues['desc']+=1
        ra=nz(' '.join(r.get('fitment_raw') or []))
        sa=nz(row['app'])
        if ra and ra!=sa:
            # tolerate heading prefixes: check record tokens contained in app
            toks=[nz(t) for t in re.split(r'[\s,/()]+',' '.join(r.get('fitment_raw') or [])) if nz(t)]
            miss=[t for t in toks if t not in sa]
            if miss: print('FIT',r['part_number'],r['_page'],'REC:',r.get('fitment_raw'),'| SRC:',row['app'],'miss',miss); issues['fit']+=1
    print(issues)
    rec_k={nz(r['part_number']) for r in recs}
    notin=[r for r in rows if nz(r['pn']) not in rec_k]
    print('rows with no record:',len(notin))
    for r in notin[:60]: print(r['page'],r['pn'],r['sk'],r['desc'],'|',r['app'])
