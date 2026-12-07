from common import *
import sys
# usage: show.py file line [lo hi]
f=sys.argv[1]; ln=int(sys.argv[2]); lo=int(sys.argv[3]) if len(sys.argv)>3 else 8; hi=int(sys.argv[4]) if len(sys.argv)>4 else 3
for r in load_records():
    if r['_file']==f and r['_line']==ln:
        print('REC',r['part_number'],'|',r['name_raw'],'|',r['product_type'],'|',r['specs'],'|',r.get('fitment_raw'),'|',[ (x.get('make'),x.get('model'),x.get('note')) for x in r.get('fitment',[])][:8],r['source_ref'])
        pg=pages(r['_pdf']); lines=pg[r['_page']-1].split('\n'); n=nz(r['part_number'])
        for i,l in enumerate(lines):
            if n in nz(l):
                print('\n'.join(x[:200] for x in lines[max(0,i-lo):i+hi+1])); print('----')
