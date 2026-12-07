from common import *
import json
t=open('/tmp/qa/txt/Retailer Price List SF Vehicular & 2WL 1stOct26.txt').read()
F=[]
for r in load_records():
    if r['_file']!='raw/sf_battery': continue
    code=r['part_number']; sp=r['specs']
    m=re.search(r'(\d+(?:\.\d+)?)(?:\s*\(\s*[\d.]+V\s*\))?\s+'+re.escape(code)+r'\s+(\S+(?: FOC)?)',t)
    if not m: 
        m2=re.search(r'([\d.,A-Z+]+)\s+'+re.escape(code)+r'\s+(\S+)',t)
        print('NOLINE',code,m2.groups() if m2 else None); continue
    ah,w=m.groups()
    if str(sp.get('capacity_ah'))!=ah: print('AH',code,sp.get('capacity_ah'),ah)
    if sp.get('warranty_raw') and sp['warranty_raw'].replace(' ','')!=w.replace(' ',''): print('W',code,sp['warranty_raw'],w)
    # series check: heading for line
