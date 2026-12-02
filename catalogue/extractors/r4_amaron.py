"""Build research/r4-amaron.jsonl from amaron.com product pages (parsed to inputs/r4/amaron/product_pages_parsed.json:
{item_code: {label: value}}; the Terminal Layout cell is an image named l-layout.png / r-layout.png).
Run: python3 -I extractors/r4_amaron.py   (from catalogue/)"""
import json, os, re
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
pages = json.load(open(os.path.join(BASE, 'inputs', 'r4', 'amaron', 'product_pages_parsed.json')))
existing = set(l.strip() for l in open(os.path.join(BASE, 'inputs', 'r4', 'existing_amaron.txt')))
CAR = {'Black', 'Flo', 'Go', 'Pro', 'Duro', 'Fresh'}
SKIP_NEW = re.compile(r'BL(900|1000|1300)')   # larger commercial-size Black models: not added
out = []
for code, d in sorted(pages.items(), key=lambda x: x[1]['_id']):
    if d.get('Series') not in CAR or 'Bike' in d['_h1']: continue
    new = code not in existing
    if new and SKIP_NEW.search(code): continue
    if new and d.get('Series') not in CAR: continue
    side = {'l-layout.png': 'L', 'r-layout.png': 'R'}.get(d.get('Terminal Layout'))
    s = {'series': d['Series'], 'model': d['Model'], 'voltage': d.get('Voltage (V)') or '12'}
    if d.get('Ref. Amphere Hour (AH)'): s['capacity_ah'] = d['Ref. Amphere Hour (AH)']
    if d.get('Cold Cranking Ability (CCA)'): s['cca'] = d['Cold Cranking Ability (CCA)']
    dim = re.sub(r'\s*[xX]\s*', 'x', d.get('Product Dimensions (LxBxH) (mm)') or '')
    if dim: s['dimensions_mm'] = dim
    if d.get('Total Warranty (Months)'):
        s['warranty_months'] = d['Total Warranty (Months)']
        s['free_warranty_months'] = d.get('Free Warranty (Months)'); s['prorata_warranty_months'] = d.get('Pro-rata Warranty (Months)')
    if side:
        s['terminal'] = side
        s['terminal_note'] = ('Left layout (Amaron product-page diagram: positive terminal on the left)' if side == 'L'
                              else 'Right layout (Amaron product-page diagram: positive terminal on the right)')
    out.append({'source': 'r4-amaron-site', 'source_ref': f"https://www.amaron.com/product/x/{d['_id']}/view", 'source_type': 'web', 'brand': 'Amaron',
                'product_type': 'car battery', 'name_raw': f"Amaron {d['Series']} {d['Model']}", 'part_number': code, 'alt_part_numbers': [], 'specs': s,
                'fitment': [], 'fitment_raw': [], 'fits_all_cars': False, 'vehicle_segment': 'car', 'description_raw': None, 'image_urls': [], 'image_files': [],
                'confidence': 'high', 'notes': 'new model (not in our data); Ah/CCA/warranty only where the page prints them' if new else 'enrichment of existing part number'})
with open(os.path.join(BASE, 'research', 'r4-amaron.jsonl'), 'w') as fh:
    for r in out: fh.write(json.dumps(r, ensure_ascii=False) + '\n')
print(len(out), 'records,', sum(r['notes'].startswith('new') for r in out), 'new')
print('existing site-listed codes not covered:', sorted(c for c in existing if c not in {r['part_number'] for r in out} and c.startswith('AAM-')))
