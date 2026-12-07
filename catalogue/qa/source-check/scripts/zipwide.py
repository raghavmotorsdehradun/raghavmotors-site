from common import *
from frag import frags
import json
ZIPPDF=['ZIP-CABIN-FILTER-CATALOUGE-JANUARY-2026_-1.pdf','ZIP-CATALOUGE-MARCH-2026-1_compressed.pdf','Price-List-Zip-MARCH-2026_compressed-2.pdf']
allt=''.join(''.join(pages(p)) for p in ZIPPDF)
alln=nz(allt)
# also a version with O->0, I->1 folded for sloppy source typos
def fold(s): return s.replace('O','0').replace('I','1').replace('L','1')
allf=fold(alln)
res=[]
for r in load_records():
    if not r['_file'].startswith('raw/zip'): continue
    for f in frags(r.get('fitment_raw') or []):
        nf=nz(f)
        if nf in alln: continue
        words=[nz(w) for w in f.split() if len(nz(w))>1]
        miss=[w for w in words if w not in alln]
        res.append((r['_file'],r['_line'],r['part_number'],r['_page'],f,miss, fold(nf) in allf))
print(len(res))
for x in res: print(x)
json.dump(res,open('/tmp/qa/zipwide.json','w'))
