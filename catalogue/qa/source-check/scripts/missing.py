from common import *
import pickle,json
allpn=pickle.load(open('/tmp/qa/allpn.pkl','rb'))
M=[]
# KK
ocr=open('/tmp/qa/ocr/kk-list.txt').read().split('\f'); txt=open('/tmp/qa/txt/kk-list.txt').read().split('\f')
heads={9:'MARUTI ZEN / MARUTI 1000',13:'TATA/Chevrolet Tavera page',18:'MAHINDRA TUV-300 / SUPRO',19:'MAHINDRA BOLERO T-II / Mahindra van',7:'LED / car head lamp page',11:'Hyundai page (Santro/Accent)',14:'Tata Sumo / Victa page',16:'page 16'}
seen=set()
for p in (7,9,11,13,14,16,18,19):
    for src in (txt[p-1],ocr[p-1]):
        for l in src.split('\n'):
            for m in re.findall(r'\bKK[- ]?\d{2}[- ]?\d{3,5}[A-Z]{0,2}\b',l):
                k=nz(m)
                if k in allpn or (p,k) in seen: continue
                seen.add((p,k))
                nm=re.sub(r'\s+',' ',re.sub(r'\bKK[- ]?\d{2}[- ]?\d{3,5}[A-Z]{0,2}\b','',l)).strip()
                nm=re.sub(r'\b(Each|Set|Unit|Part No\.|Description|P\.? STD|Acrylic)\b.*$','',nm).strip()
                nm=re.sub(r'\s+\d+(\+\d+)?$','',nm)
                if len(nm)<6: nm=None
                if p==7 and m not in ('KK-01-111',): continue
                if nm and re.search(r'(?i)leyland|truck|canter|hyva|bus|ind\)',nm): continue
                M.append({"brand":"KK Lighting","part_number":m,"name_raw":nm,"product_type":None,"specs":{},"fitment_raw":[nm] if nm else [],"source":"kk-lighting-list-2023","source_ref":f"kk-list.pdf#p{p}","confidence":"low","notes":f"Found by OCR of the image-only page (section: {heads[p]}); name could not be tied to the PN in every case; OCR can misread digits, verify against the page image. Vehicle segment 4W by section, not confirmed per item."})
# Bosch brakes
rows=json.load(open('/tmp/qa/brakes_rows.json'))
done=set()
for x in rows:
    pnl=re.findall(r'\*?(?:F|0)\s\d{3}\s[A-Z0-9]{3}\s\d{3}-[0-9A-Z]{3}|\*?0\s\d{3}\s\d{3}\s\d{3}-[0-9A-Z]{3}',x['pn'])
    for pn in pnl:
        pn=pn.lstrip('*')
        if nz(pn) in allpn or nz(pn) in done: continue
        if re.search(r'JCB|Tata 2515|1210',(x['section'] or '')+x['app']): continue
        done.add(nz(pn))
        M.append({"brand":"Bosch","part_number":pn,"name_raw":f"Bosch {x['desc']}".strip(),"product_type":"brake system part","specs":({"short_key":x['sk']} if x['sk'] else {}),"fitment_raw":[ (x['section'] or '')+' - '+x['app'] ],"source":"bosch-brakes-catalogue-v2-2022","source_ref":f"bosch_automotive_india_brakes_catalogue.pdf#p{x['page']}","confidence":"medium","notes":"Printed in the table, no record anywhere (price column not read). Check PN spacing (table cell)."})
# Castrol list
for nm,pk,pg in [('Castrol TRANSMAX MANUAL 90',"500 ml; 1 L; 5 L",2),('Castrol TRANSMAX AXLE 140',"500 ml; 1 L; 5 L",2),('Castrol RADICOOL HEAVY DUTY 1:4',"500 ml; 1 L; 3 L",2)]:
    M.append({"brand":"Castrol","part_number":None,"name_raw":nm,"product_type":"gear oil" if 'TRANSMAX' in nm else 'coolant',"specs":{"pack_sizes":pk},"fitment_raw":[],"source":"pdf-castrol-r5","source_ref":f"Catrol List Price Page_20075594_CO1.pdf#p{pg}","confidence":"low","notes":"Printed in the Castrol list; no record found by name. Heavy-duty / commercial use likely; four-wheeler relevance unconfirmed. Pack sizes below 20 L only."})
with open('../missing.jsonl','w') as f:
    for m in M: f.write(json.dumps(m,ensure_ascii=False)+'\n')
print(len(M),collections.Counter(m['brand'] for m in M))
for m in M[:5]+[x for x in M if x['brand']=='KK Lighting'][:25]: print(m['part_number'],m['name_raw'],m['source_ref'])
