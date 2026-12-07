from common import *
import sys
def split_cols(page):
    lines=page.split('\n')
    L=[l for l in lines if l.strip()]
    best=None
    for c in range(30,75):
        # count lines having chars both sides and a blank at c-3..c+1
        bad=sum(1 for l in L if len(l)>c+1 and l[c-3:c+1].strip())
        both=sum(1 for l in L if len(l)>c+5)
        if best is None or bad<best[0]: best=(bad,c)
    c=best[1]
    return lines,c
def colblocks(page):
    lines,c=split_cols(page)
    return ['\n'.join(l[:c] for l in lines),'\n'.join(l[c:] for l in lines)]
if __name__=='__main__':
    f=sys.argv[1]
    cache={};cnt=collections.Counter()
    for r in load_records():
        if r['_file']!=f: continue
        pg=cache.setdefault(r['_pdf'],pages(r['_pdf']))
        page=pg[r['_page']-1]
        blocks=colblocks(page)
        n=nz(r['part_number']); blk=None
        for b in blocks:
            if n in nz(b): blk=b
        if blk is None: cnt['pn_not_in_col']+=1; print('NOCOL',r['_line'],r['part_number'],r['name_raw']); continue
        bn=nz(blk)
        # name tokens
        nm=re.sub(r'\s+[\d.]+\s*(L|ml|kg|g)$','',r['name_raw'])
        ok=True
        for w in nm.split():
            if nz(w) and nz(w) not in bn: print('NAMETOK',r['_line'],r['part_number'],r['name_raw'],'missing',w); ok=False; break
        for k,v in r['specs'].items():
            if k in('pack_size',): 
                pv=v.replace(' ','').lower().replace('l','l')
                # find pack line with pn
                m=re.search(r'(\d+(?:[.,]\d+)?)\s*(l|ml|kg|g)\s+.*?'+re.escape(r['part_number']),blk,flags=re.I) or re.search(r'(\d+(?:[.,]\d+)?)\s*(l|ml|kg|g)\s*\n?.*'+re.escape(r['part_number']),blk,flags=re.I)
                continue
            for part in re.split(r'[;,]\s*',str(v)):
                if nz(part) and nz(part) not in bn: print('SPEC',r['_line'],r['part_number'],k,part); cnt['spec:'+k]+=1
        cnt['n']+=1
    print(cnt)
