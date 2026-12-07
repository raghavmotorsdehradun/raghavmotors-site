from common import *
import sys
def toks(s): return [t for t in re.findall(r'[A-Za-z0-9.]+',s) if len(nz(t))>=3 or re.search(r'\d',t)]
def run(files,show=True):
    cache={};res=[]
    for r in load_records():
        if r['_file'] not in files: continue
        pg=cache.setdefault(r['_pdf'],pages(r['_pdf']))
        if not pg: continue
        pgs=r['_pages'] or list(range(1,len(pg)+1))
        txt=nz(''.join(pg[p-1] for p in pgs if p<=len(pg)))
        miss=[]
        for it in (r.get('fitment_raw') or []):
            for tk in toks(it):
                if nz(tk) not in txt: miss.append(tk)
        for k,v in r['specs'].items():
            pass
        if miss: res.append((r['_file'],r['_line'],r['part_number'],r['_pages'],miss[:10]))
    if show:
        for x in res: print(x)
    print(len(res))
    return res
if __name__=='__main__': run(sys.argv[1:])
