import json,re,collections,sys,pickle
sys.path.insert(0,'.')
from common import *
recs=load_records()
key_by={}
try:
    for l in open(ROOT+'out/products.jsonl'):
        p=json.loads(l)
        for s in p.get('sources',[]) if isinstance(p.get('sources'),list) else []: pass
except Exception as e: pass
# map part number -> stage1 key
pn2key={}
for l in open(ROOT+'out/products.jsonl'):
    p=json.loads(l)
    for k2 in ('part_number','pn'):
        if p.get(k2): pn2key.setdefault(nz(p[k2]),p.get('key'))
F=[]
def add(r,field,recorded,insrc,sev,fix,page=None):
    F.append({"key":pn2key.get(nz(r.get('part_number') or '')),"source":r.get('source'),"source_ref":r.get('source_ref'),"part_number":r.get('part_number'),"field":field,"recorded":recorded,"in_source":insrc,"page":page or r.get('_page'),"severity":sev,"suggested_fix":fix})
R={(r['_file'],r['_line']):r for r in recs}
def byfpn(f,pn):
    return [r for r in recs if r['_file']==f and r['part_number']==pn]
# ZIP part numbers
for f,pn,srcpn,insrc,sev,fix in [
 ('raw/zip-catalogue-2026-03','ZG-2022','ZP-2022','CNG FILTER SUPER CARRY CNG / PUNCH / ... printed as ZP-2022 (price list p.? and catalogue grid)','high','Change part number to ZP-2022 (prefix typo ZG- vs ZP-).'),
 ('raw/zip-catalogue-2026-03','ZG-2075','ZP-2075','price list: ZP-2075 CNG FILTER AURA / i10 NIOS','high','Change part number to ZP-2075.'),
 ('raw/zip-catalogue-2026-03','ZA-9352','ZD-9352','price list: ZD-9352 FUEL STRAINER TATA TRUCKS AND BUSES MODELS','high','Part number is ZD-9352 and type is fuel strainer, not air filter (truck item, 4W-excluded anyway).'),
 ]:
    for r in byfpn(f,pn):
        add(r,'part_number',pn,srcpn,sev,fix)
        add(r,'type',r['product_type'],'fuel strainer' if pn=='ZA-9352' else r['product_type'],'high' if pn=='ZA-9352' else 'low','Type per source row.' ) if pn=='ZA-9352' else None
# ZIP fitment bleed: 'CabinFilter' tokens
for r in recs:
    if r['_file'].startswith('raw/zip'):
        for it in r.get('fitment_raw') or []:
            if 'CabinFilter' in it or 'Cabin Filter' in it and r['product_type']!='cabin filter' and False:
                add(r,'fitment',it,'text of the neighbouring grid cell leaked into this cell (header word CabinFilter is not a model)','high','Drop the text before/after the word CabinFilter; it belongs to the neighbouring product.')
# ZO-1046
for r in byfpn('raw/zip-catalogue-2026-03','ZO-1046'):
    add(r,'fitment','POLO / VENTO / ACE DICOR / ACE MEGA / INTRA V10 BS-VIEO','ACE DICOR / ACE MEGA / INTRA V10 BS-VI (no Polo/Vento)','high','Remove POLO and VENTO (taken from a neighbouring cabin filter row) and the OCR garble BS-VIEO.')
for pn,rec,src in [('ZO-1072','1-20/GETZ ...','i-20 / GETZ ...'),('ZO-1032','CAMPASS / COMPASS PTL','COMPASS'),('ZD-5301','INOUSTRIAL','INDUSTRIAL'),('ZO-1032','','')]:
    pass
for r in recs:
    if r['_file']=='raw/zip-catalogue-2026-03':
        for it in r.get('fitment_raw') or []:
            for bad,good in [('1-20/GETZ','i-20 / GETZ'),('CAMPASS','COMPASS'),('INOUSTRIAL','INDUSTRIAL'),('MiTR BUS','MiTR BUS (check)')]:
                if bad in it and bad!='MiTR BUS': add(r,'fitment',it[:120],f'source prints "{good}"; OCR error','low',f'Correct OCR: {bad} -> {good}.')
            if 'VIEO' in it and r['part_number']!='ZO-1046': add(r,'fitment',it[:120],'BS-VI','low','OCR garble "BS-VIEO" -> BS-VI.')
# ZC-6352 bleed known
# Bosch plugs 0 242 236 810 missing Hyundai row
for r in byfpn('research/r5-bosch-plugs','0 242 236 810'):
    add(r,'fitment','Maruti (Eeco, Super Carry, Swift 1.3, Versa, Gypsy, SX4, Esteem, Zen) + Tata (Indica, Indigo, Nano)','also Hyundai: Santro Petrol [From 2018]; Santro Bi-fuel/CNG; i10 LPG/CNG; Accent 1.5 CNG/LPG (same Bosch PN 0242236810EHG FR7DE in the Hyundai row)','medium','Add the Hyundai row models to this plug.',page=1)
# Bosch filter leaflet: Porsche Macan
for r in recs:
    if r['_file']=='research/r5-bosch-filters' and r['part_number']=='1 987 432 369' and '1078' in r['source_ref']:
        add(r,'fitment','Audi Q5/A4/A5/S4/S5 only','Leaflet also lists Porsche Macan under 1987432369','medium','Add Porsche Macan to fitment.',page=2)
# Bosch brakes: Winger missing on thar etc.
for ln in (297,330,331):
    r=R.get(('research/r5-bosch-brakes',ln))
    if r: add(r,'fitment',r.get('fitment_raw'),'Source rows for this PN (other page groupings) also list Tata Winger','low','Add Tata Winger to fitment.')
# Motul unit
for r in recs:
    if r['_file']=='raw/motul' and r['name_raw'].startswith('CHAIN CARE KIT'):
        add(r,'spec:pack_size','1 pc','0.3 under header "Pack Size (L)" (a kit)','low','Check pack: source prints 0.3 (likely 300 ml kit); "1 pc" is an interpretation.')
    if r['_file']=='raw/motul' and 'Grease' in r['name_raw']:
        add(r,'spec:pack_size',r['specs'].get('pack_size'),'column header says Pack Size (L); value printed without unit','low','Greases are shown in kg by the extractor; source header says L. Keep kg (sensible) but note it is inferred.')
# Liquimoly translated names
for r in recs:
    if r['_file']=='research/r5-liquimoly-gaps':
        add(r,'name',r['name_raw'],'Brochure prints German name; English name is a translation','low','Name is a plain translation; keep but do not present as printed text.')
# Amaron battery 
for r in recs:
    if r['_file']=='raw/amaron_battery' and r['specs'].get('warranty_group')=='G-9/12':
        add(r,'spec:warranty_months',r['specs'].get('warranty_months'),'Section header G-9/12 (9 or 12 months not split per row)','low','Warranty 9 vs 12 inferred from the PN prefix (APZ-09/APZ-12); source header is "G-9/12".')
    if r['_file']=='raw/amaron_battery' and r['product_type']=='battery' and r['vehicle_segment']=='unknown' and r['specs'].get('warranty_months')=='36':
        pass
json.dump(F,open('/tmp/qa/F_base.json','w'))
print(len(F),collections.Counter(f['field'] for f in F))
