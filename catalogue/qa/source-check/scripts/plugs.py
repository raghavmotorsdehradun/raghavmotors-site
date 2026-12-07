import fitz,json,re,collections
from common import *
doc=fitz.open(ROOT+'inputs/shop/Updated_PC Spark Plug Application Chart.pdf')
rows=[];oem=None
for pi,p in enumerate(doc):
    for t in p.find_tables().tables:
        for row in t.extract()[2:]:
            c=[(x or '').replace('\n',' ') for x in row]
            if c[0].strip(): oem=c[0].strip()
            rows.append({'page':pi+1,'oem':oem,'models':c[1],'oe':c[2],'bosch':c[3],'type':c[4],'ngk':c[5],'champ':c[6]})
print(len(rows))
json.dump(rows,open('/tmp/qa/plugrows.json','w'))
def toks(s): return [nz(t) for t in re.split(r'[\s,;/\[\]()\-–]+',s) if len(nz(t))>=2]
def check(file,col,key):
    out=[]
    for r in load_records():
        if r['_file']!=file: continue
        code=r['part_number']
        if col=='bosch': hit=[x for x in rows if nz(code) in nz(x['bosch'])]
        else: hit=[x for x in rows if nz(code) in [nz(y) for y in re.split(r'[/|]| {2,}',x[col].replace(' / ','/'))] or nz(code) in nz(x[col].split('(')[0])]
        if not hit: out.append(('NO-ROW',r['_line'],code)); continue
        src=' '.join(x['models'] for x in hit); sn=nz(src)
        rec=' '.join(r.get('fitment_raw') or [])
        recn=nz(rec)
        miss_rec=[t for t in toks(rec) if t not in sn and t not in nz(' '.join(x['oem'] or '' for x in hit)) and t not in ('MARUTI','SUZUKI','HYUNDAI','TATA','HONDA','TOYOTA','MAHINDRA','FORD','RENAULT','NISSAN','SKODA','VOLKSWAGEN','CHEVROLET','FIAT','MOTORS','INDIA','LIMITED','KIA')]
        miss_src=[t for t in toks(src) if t not in recn]
        out.append((('FIT-REC-NOT-IN-SRC' if miss_rec else 'FIT-SRC-NOT-IN-REC' if miss_src else 'OK'),r['_line'],code,miss_rec[:12],miss_src[:12],len(hit)))
    return out
if __name__=='__main__':
    for file,col in [('research/r5-bosch-plugs','bosch'),('research/r5-ngk','ngk'),('research/r5-champion','champ')]:
        o=check(file,col,None)
        c=collections.Counter(x[0] for x in o); print(file,c)
        for x in o:
            if x[0]!='OK': print('  ',x)
