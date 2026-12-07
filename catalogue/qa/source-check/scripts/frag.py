from common import *
import sys
PNPAT=r'[A-Z]{2}-?\d{4}[A-Z]{0,2}'
def frags(items):
    out=[]
    for it in items:
        it=re.sub(r'\([^)]*\)',lambda m:' '+m.group(0)[1:-1]+' /',it)
        for f in re.split(r'[/,;&]| AND | - ',it):
            f=f.strip()
            if len(nz(f))>=3: out.append(f)
    return out
def cell(lines,pn):
    n=nz(pn)
    for li,l in enumerate(lines):
        ms=list(re.finditer(PNPAT+r'(?:\s?[/-]\s?(?:[A-Z]{2}-?)?\d{0,4}[A-Z]{0,2})*',l))
        for k,m in enumerate(ms):
            if n in nz(m.group(0)):
                lo=(ms[k-1].end()+m.start())//2 if k>0 else 0
                hi=(m.end()+ms[k+1].start())//2 if k+1<len(ms) else 10**6
                pj=li-1
                while pj>=0 and not re.search(PNPAT,lines[pj]): pj-=1
                # include also the next line(s) after PN row when no prev PN row (names below)
                return '\n'.join(lines[j][lo:hi] for j in range(pj+1,li)), ' '.join(lines[j][lo:hi] for j in range(pj+1,li))
    return None,None
def run(files,N=80):
    cache={};out=[];cnt=collections.defaultdict(collections.Counter)
    for r in load_records():
        if r['_file'] not in files: continue
        pg=cache.setdefault(r['_pdf'],pages(r['_pdf']))
        if not pg or not r.get('part_number') or not r['_page']: continue
        page=pg[r['_page']-1]; lines=page.split('\n'); pgn=nz(page)
        c,cj=cell(lines,r['part_number'])
        k=r['_file']
        if c is None: cnt[k]['nocell']+=1; continue
        cn=nz(c)
        bad_page=[];bad_cell=[]
        for f in frags(r.get('fitment_raw') or []):
            nf=nz(f)
            if nf not in pgn:
                # try word-level
                if not all(nz(w) in pgn for w in f.split() if len(nz(w))>1): bad_page.append(f)
                else: bad_cell.append(f)
            elif nf not in cn: bad_cell.append(f)
        if bad_page: cnt[k]['HIGH']+=1; out.append((k,r['_line'],r['part_number'],'HIGH',bad_page))
        elif bad_cell and len(cn)>5: cnt[k]['med']+=1; out.append((k,r['_line'],r['part_number'],'med',bad_cell,cj.strip()[:90]))
        else: cnt[k]['ok']+=1
    for k,v in cnt.items(): print(k,dict(v))
    for o in out[:N]: print(o)
    return out
if __name__=='__main__': run(sys.argv[2:],int(sys.argv[1]))
