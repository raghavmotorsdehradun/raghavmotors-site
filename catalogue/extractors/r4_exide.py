"""Build research/r4-exide.jsonl from saved exidecare.com brand pages + product pages.
Inputs (not in git): inputs/r4/exide/brands/<series>.html, inputs/r4/exide/prod/<series-slug>__<code>.html
Run: python3 -I extractors/r4_exide.py   (from catalogue/)"""
import re, html, glob, os, json, sys
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
IN = os.path.join(BASE, 'inputs', 'r4', 'exide')
EXISTING = os.path.join(BASE, 'inputs', 'r4', 'existing_exide.txt')
def txt(h): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', h))).strip()
SERIES = {'agmi': 'AGMi', 'dare': 'Dare', 'drive': 'Drive', 'eezy': 'Eezy', 'eezy-iss': 'Eezy ISS', 'eko': 'Eko', 'epiq': 'Epiq',
          'jai-kisaan': 'Jai Kisan', 'matrix': 'Matrix', 'mileage': 'Mileage', 'mileage-iss': 'Mileage ISS', 'ride': 'Ride', 'xpress': 'Xpress'}
existing = set(l.strip() for l in open(EXISTING)) if os.path.exists(EXISTING) else set()
def prod_page(series_slug, code):
    for s in (series_slug, series_slug.replace('jai-kisaan', 'jai-kisan')):
        f = os.path.join(IN, 'prod', f'exide-{s}__{code.lower()}.html')
        if os.path.exists(f): return f, f'https://www.exidecare.com/find-exide/products/exide-{s}/{code.lower()}'
    return None, None
def page_facts(f):
    t = open(f, errors='ignore').read()
    b = re.sub(r'<script.*?</script>|<style.*?</style>', '', t, flags=re.S)
    b = html.unescape(re.sub(r'<[^>]+>', '\n', b)); b = re.sub(r'\s*\n\s*', '\n', b)
    g = lambda p: (re.search(p, b) or [None, None])[1]
    return {'segment': g(r'Segment: ([^\n]+)'), 'warranty': g(r'(\d+) ?MONTH'), 'layout': g(r'LAYOUT :\n([^\n]+)'),
            'weight': g(r'Weight :\n([\d.]+)')}
out = []; conflicts = []
for f in sorted(glob.glob(os.path.join(IN, 'brands', '*.html'))):
    slug = os.path.basename(f)[:-5]
    h = open(f, errors='ignore').read()
    m = re.search(r'<table.*?</table>', h[h.find('Technical Specifications'):], re.S)
    if not m: continue
    for tr in re.findall(r'<tr>(.*?)</tr>', m.group(0), re.S):
        c = [txt(x) for x in re.findall(r'<td>(.*?)</td>', tr, re.S)]
        if len(c) < 5: continue
        code = re.sub(r'^FDR5-', '', c[0].upper())
        pf, url = prod_page(slug, code)
        if not pf: continue
        pg = page_facts(pf)
        seg = pg['segment'] or ''
        is_car = seg.startswith('CAR')
        if code not in existing and not is_car: continue
        specs = {'series': SERIES[slug], 'capacity_ah': c[1], 'voltage': '12', 'dimensions_mm': f'{c[2]}x{c[3]}x{c[4]}'}
        if len(c) > 5: specs['weight_kg'] = c[5]
        en = c[8] if len(c) > 8 and re.fullmatch(r'\d+', c[8]) else None
        sae = c[9] if len(c) > 9 and re.fullmatch(r'\d+', c[9]) else None
        if en: specs['cca'] = en; specs['cca_standard'] = 'EN'
        elif sae: specs['cca'] = sae; specs['cca_standard'] = 'SAE'
        if pg['warranty']: specs['warranty_months'] = pg['warranty']
        lay = (pg['layout'] or '').upper(); tbl = txt(c[11]).split()[0].upper() if len(c) > 11 and c[11] else None
        side = {'LEFT': 'L', 'RIGHT': 'R'}.get(lay)
        notes = None; conf = 'high'
        if tbl and tbl != lay:
            conflicts.append((code, 'product page', lay, 'brand table', tbl)); conf = 'medium'
            # two of Exide's three signals (code letter + range table) agree -> use them; else leave unset
            side = {'L': 'L', 'R': 'R'}.get(code[-1]) if {'L': 'LEFT', 'R': 'RIGHT'}.get(code[-1]) == tbl else None
            lay = tbl if side else lay
            specs['terminal_note'] = (f'Exide product page prints {pg["layout"].title()} layout, but the model code ends in {code[-1]} and the Exide range table prints {tbl.title()} layout; recorded as {tbl.title()}'
                                      if side else f'Exide product page prints {pg["layout"].title()} layout, Exide range table prints {tbl.title()} layout: unresolved, check the battery itself')
        elif side and code.endswith('R') and not code.endswith('DIN') and side == 'L' or side and re.search(r'\d(L|LBH|LH)$', code) and side == 'R':
            conflicts.append((code, 'code suffix', code, 'product page', lay)); side = None; conf = 'medium'
            specs['terminal_note'] = f'Exide product page prints {lay.title()} layout but the model code ends differently: unresolved, check the battery itself'
        if side:
            specs['terminal'] = side
            if 'terminal_note' not in specs: specs['terminal_note'] = f'{lay.title()} layout (Exide: positive terminal on the {lay.lower()})'
        r = {'source': 'r4-exide-exidecare', 'source_ref': url, 'source_type': 'web', 'brand': 'Exide', 'product_type': 'car battery',
             'name_raw': f'EXIDE {SERIES[slug].upper()} {code}', 'part_number': code, 'alt_part_numbers': [], 'specs': specs,
             'fitment': [], 'fitment_raw': [], 'fits_all_cars': False,
             'vehicle_segment': {'CAR SUV MUV': 'car', 'LCV/HCV': 'lcv', 'THREE WHEELER': '3w', 'TRACTOR': 'tractor'}.get(seg, 'unknown'),
             'description_raw': None, 'image_urls': [], 'image_files': [], 'confidence': conf,
             'notes': ('enrichment of existing part number' if code in existing else 'new model') + f'; range table: https://www.exidecare.com/brand/exide-{slug}'}
        out.append(r)

# existing part numbers that are on exidecare.com product pages but not in a range table: facts from the earlier crawl + the page's layout
prev = {}
_pf = os.path.join(BASE, 'research', 'exide.jsonl')
if os.path.exists(_pf):
    for l in open(_pf):
        d = json.loads(l); prev[d['part_number']] = d
done = {r['part_number'] for r in out}
for f in sorted(glob.glob(os.path.join(IN, 'prod', '*.html'))):
    sl, code = os.path.basename(f)[:-5].split('__'); code = code.upper()
    if code in done or code not in existing or code not in prev: continue
    pg = page_facts(f); lay = (pg['layout'] or '').upper(); side = {'LEFT': 'L', 'RIGHT': 'R'}.get(lay)
    ps = prev[code]['specs']
    specs = {'series': ps.get('series', '').replace('EXIDE ', '').title(), 'voltage': '12'}
    if ps.get('capacity_ah'): specs['capacity_ah'] = ps['capacity_ah']
    dm = re.findall(r'\d+', ps.get('dimensions_lxwxh_mm') or '')
    if len(dm) == 3: specs['dimensions_mm'] = 'x'.join(dm)
    if pg['weight']: specs['weight_kg'] = pg['weight']
    if pg['warranty']: specs['warranty_months'] = pg['warranty']
    if side: specs['terminal'] = side; specs['terminal_note'] = f'{lay.title()} layout (Exide: positive terminal on the {lay.lower()})'
    out.append({'source': 'r4-exide-exidecare', 'source_ref': f'https://www.exidecare.com/find-exide/products/{sl}/{code.lower()}', 'source_type': 'web', 'brand': 'Exide',
                'product_type': 'car battery', 'name_raw': prev[code]['name_raw'], 'part_number': code, 'alt_part_numbers': [], 'specs': specs, 'fitment': [], 'fitment_raw': [],
                'fits_all_cars': False, 'vehicle_segment': 'car', 'description_raw': None, 'image_urls': [], 'image_files': [], 'confidence': 'high',
                'notes': 'enrichment of existing part number (not in the range table; Ah and size from the product page crawl)'})

with open(os.path.join(BASE, 'research', 'r4-exide.jsonl'), 'w') as fh:
    for r in out: fh.write(json.dumps(r, ensure_ascii=False) + '\n')
print(len(out), 'records;', sum(1 for r in out if r['part_number'] in existing), 'enrichment')
for c in conflicts: print('CONFLICT', c)
