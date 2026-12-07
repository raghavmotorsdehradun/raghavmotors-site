from common import *
import sys
recs=load_records();cache={}
for r in recs:
    if r['_file'] not in sys.argv[1:]: continue
    pg=cache.setdefault(r['_pdf'],pages(r['_pdf']))
    if not pg or not r.get('part_number'): continue
    n=nz(r['part_number'])
    if not (r['_page'] and r['_page']<=len(pg) and n in nz(pg[r['_page']-1])):
        print(r['_file'],r['_line'],r['part_number'],'|',r['name_raw'],'|',r['source_ref'],'|',r['specs'], 'other' if n in nz(''.join(pg)) else 'MISSING')
