"""Grid-cell check for ZIP catalogue / cabin catalogue (text PDFs laid out as 4-col grids).
For each record: find PN token on its page, build cell text (lines between previous PN row and this PN row,
restricted to the column span) and compare tokens of fitment_raw/name against cell tokens."""
from common import *
import sys
PNRE=re.compile(r'\b[A-Z][A-Z0-9]-?\s?\d{3,4}[A-Z]{0,2}\b')
def toks(s): return [t for t in re.findall(r'[A-Z0-9]+',s.upper()) if len(t)>1 or t.isdigit()]
STOP={'AIR','FILTER','OIL','CABIN','FUEL','TYPE','THE','AND','NM','OM','PETROL','DIESEL','CNG','MODEL','MODELS','PU','WITH','ON','TO'}
def cell_for(lines,pn):
    n=nz(pn)
    for li,l in enumerate(lines):
        for m in re.finditer(r'[A-Z]{2}-?\d{4}[A-Z]?(?:[-/]\s?(?:[A-Z]{2}-?)?\d{3,4}[A-Z]?)*',l):
            if n in nz(m.group(0)) or nz(m.group(0)) in n and len(nz(m.group(0)))>=6:
                # column span
                ms=[x for x in re.finditer(r'[A-Z]{2}-?\d{4}[A-Z]?(?:[-/]\s?(?:[A-Z]{2}-?)?\d{3,4}[A-Z]?)*',l)]
                idx=[x.start() for x in ms]; k=idx.index(m.start())
                lo=0 if k==0 else (idx[k-1]+ (ms[k-1].end()-ms[k-1].start()) + m.start())//2-2
                lo=max(0,(ms[k-1].end()+m.start())//2) if k>0 else 0
                hi=(m.end()+ms[k+1].start())//2 if k+1<len(ms) else 10**6
                # previous PN row
                pj=li-1
                while pj>=0 and not re.search(r'[A-Z]{2}-?\d{4}',lines[pj]): pj-=1
                txt=[]
                for j in range(pj+1,li): txt.append(lines[j][lo:hi])
                return ' '.join(txt)
    return None
if __name__=='__main__':
    which=sys.argv[1:]
    recs=[r for r in load_records() if r['_file'] in which]
    cache={}
    cnt=collections.Counter();out=[]
    for r in recs:
        pg=cache.setdefault(r['_pdf'],pages(r['_pdf']))
        if not r['_page'] or not r.get('part_number'): continue
        lines=pg[r['_page']-1].split('\n')
        c=cell_for(lines,r['part_number'])
        if c is None: cnt['nocell']+=1; continue
        ct=set(toks(c)); 
        rt=set(toks(' '.join(r.get('fitment_raw') or [])))-STOP
        miss=rt-ct
        extra=(ct-STOP)-set(toks(' '.join(r.get('fitment_raw') or [])+' '+r['name_raw']))-STOP
        if miss: cnt['rec_not_in_cell']+=1; out.append((r['_file'],r['_line'],r['part_number'],'rec-not-in-cell',sorted(miss),c.strip()[:100]))
        elif extra: cnt['cell_not_in_rec']+=1; out.append((r['_file'],r['_line'],r['part_number'],'cell-not-in-rec',sorted(extra),c.strip()[:100]))
        else: cnt['ok']+=1
    print(cnt)
    for o in out[:int(os.environ.get('N','40'))]: print(o)
