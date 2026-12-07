import json,glob,re,os,collections
ROOT='/home/user/raghavmotors-site/catalogue/'
SHOP=set(os.listdir(ROOT+'inputs/shop'))
SCOPE=['raw/amaron_battery','raw/amaron_lubes','raw/liquimoly-2w','raw/liquimoly-additives-brochure','raw/liquimoly-oil-brochure','raw/liquimoly-special-tec','raw/liquimoly','raw/motul','raw/sf_battery','raw/zip-cabin-2026-01','raw/zip-catalogue-2026-03','raw/zip-pricelist-2026-03',
 'research/r5-bosch-brakes','research/r5-bosch-filters','research/r5-bosch-horns','research/r5-bosch-plugs','research/r5-bosch-wipers','research/r5-castrol','research/r5-champion','research/r5-ngk','research/r5-kk-lighting','research/r5-liquimoly-gaps']
def load_records():
    out=[]
    for s in SCOPE:
        for i,l in enumerate(open(ROOT+s+'.jsonl')):
            l=l.strip()
            if not l: continue
            r=json.loads(l)
            sr=r.get('source_ref') or ''
            pdf=sr.split('#')[0]
            if pdf not in SHOP: continue
            m=re.search(r'#p(\d+)',sr)
            r['_file']=s; r['_line']=i+1; r['_pdf']=pdf; r['_page']=int(m.group(1)) if m else None
            r['_pages']=sorted({int(x) for x in re.findall(r'#p(\d+)|,\s*p(\d+)|;[^#]*#p(\d+)',sr) for x in x if x}) or ([r['_page']] if r['_page'] else [])
            out.append(r)
    return out
def pages(pdf):
    base=pdf.replace('.pdf','.txt')
    for d in ('/tmp/qa/txt/','/tmp/qa/ocr/'):
        p=d+base
        if os.path.exists(p):
            t=open(p).read()
            if len(t.strip())>20: return t.split('\f')
    return None
def nz(s): return re.sub(r'[^A-Z0-9]','',str(s).upper())
