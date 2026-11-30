"""R3 Bosch India spark plug catalogue (Passenger Cars section, PDF pages 30-44) + cross-reference OE numbers.
Source: https://www.boschaftermarket.com/xrm/media/images/country_specific/in/parts_11/spark_plugs_2/pdf_47/spark_plug_catalogue.pdf
The MRP column is dropped at extraction. Output: appended by r3_bosch.py (this module exposes build())."""
import re, pdfplumber
SRC = 'https://www.boschaftermarket.com/xrm/media/images/country_specific/in/parts_11/spark_plugs_2/pdf_47/spark_plug_catalogue.pdf'
PDF = 'cache/r3-ign/bosch-sparkplug-cat.pdf'
PN = re.compile(r'^(?:\d \d{3} \d{3} \d{3}|F 002 G\d\d \d{3})$')
INDIAN_OE = ['MARUTI', 'SUZUKI', 'HYUNDAI', 'KIA', 'TATA', 'MAHINDRA', 'TOYOTA', 'HONDA', 'NISSAN', 'RENAULT', 'DATSUN', 'FORD', 'CHEVROLET', 'VW', 'SKODA']

MAKE_FIX = {'BMW': 'BMW', 'MG': 'MG', 'BMW MINI': 'MINI', 'HINDUSTAN MOTORS LIMITED (HML)': 'Hindustan Motors', 'TATA MOTORS': 'Tata', 'MARUTI': 'Maruti Suzuki', 'CHEVROLET': 'Chevrolet (GM)', 'VOLKSWAGEN': 'Volkswagen', 'MAHINDRA': 'Mahindra'}

def clean(s): return re.sub(r'\s+', ' ', re.sub(r'-\s*\n\s*(?=[A-Za-z0-9])', '-', (s or ''))).strip()

def split_outside(s, sep=','):
    out, d, cur = [], 0, ''
    for ch in s:
        if ch == '(': d += 1
        elif ch == ')': d = max(0, d - 1)
        if ch == sep and d == 0: out.append(cur); cur = ''
        else: cur += ch
    out.append(cur)
    return [c.strip() for c in out if c.strip()]

DATES = re.compile(r'\((\d{4})\.(\d{2})\s*-\s*(?:(\d{4})\.(\d{2})|-?>)\s*\)')
def parse_item(it, make):
    yf = yt = None
    m = None
    for m in DATES.finditer(it): pass
    if m:
        yf = int(m.group(1)); yt = int(m.group(3)) if m.group(3) else None
    note = it
    mm = re.match(r'^(.*?)(?:\s+(\d\.\d.*|\(P\).*|\d{3,4}\s?cc.*|BS[- ]?[IV0-9]+.*|\[.*|Smart Hybrid.*|Generation.*|Tour.*|CNG.*|LPG.*|\d{2}V.*|\d+ Kw.*))?$', it)
    model = clean(mm.group(1)) if mm else it
    if not model: model = it
    return {'make': make, 'model': model, 'year_from': yf, 'year_to': yt, 'note': clean(it[len(model):]) or None}

def crossref():
    ref = {}
    with pdfplumber.open(PDF) as pdf:
        for pg in pdf.pages[46:64]:
            for t in pg.extract_tables():
                for r in t:
                    if len(r) == 4 and r[0] and PN.match(clean(r[0])):
                        pn = clean(r[0]); txt = clean(r[3]).replace('\n', ' ')
                        lst = {}
                        for part in txt.split(';'):
                            part = part.strip()
                            m = re.match(r'^([A-Z][A-Z0-9 ()&.\-]*?)\s+-\s*(.*)$', part)
                            if m: lst[m.group(1).strip()] = [x.strip() for x in m.group(2).split(',') if x.strip()]
                        ref[pn] = lst
    return ref

def build():
    recs = {}; order = []
    make = tier = None
    with pdfplumber.open(PDF) as pdf:
        for pi in range(29, 44):  # pages 30-44 Passenger Cars
            pg = pdf.pages[pi]
            tbls = [t for t in pg.extract_tables() if len(t) > 1 and len(t[0]) == 5]
            for t in tbls:
                for r in t:
                    c = [clean(x) for x in r]
                    if c[0].startswith('Model Description'): continue
                    if c[0] and not any(c[1:]):
                        if c[0] in ('Premium', 'Standard'): tier = c[0]
                        else: make = MAKE_FIX.get(c[0], c[0].title() if c[0].isupper() else c[0])
                        continue
                    if not PN.match(c[1]): continue
                    pn = c[1]
                    model_text = c[0]
                    if pn not in recs:
                        recs[pn] = {'prod': c[2], 'type': c[3], 'tier': tier, 'fit': [], 'raw': []}
                        order.append(pn)
                    d = recs[pn]
                    d['raw'].append('%s: %s' % (make, model_text))
                    for it in split_outside(model_text):
                        d['fit'].append(parse_item(it, make))
    cr = crossref()
    out = []
    for pn in order:
        d = recs[pn]
        prod = d['prod']; is_set = 'Set' in prod
        mat = re.sub(r'^Spark Plug(?: Set)?,?\s*', '', prod)
        specs = {'plug_material_series': mat, 'type_code': d['type'], 'range': d['tier'], 'pack': 'set' if is_set else 'single'}
        alts = []
        for mk in INDIAN_OE:
            for k, v in cr.get(pn, {}).items():
                if k.startswith(mk): alts += ['%s %s' % (k, x) for x in v]
        alts = list(dict.fromkeys(alts))[:10]
        out.append({'source': 'web-bosch-india-r3', 'source_ref': SRC, 'source_type': 'web', 'brand': 'Bosch',
                    'product_type': 'spark plug set' if is_set else 'spark plug', 'name_raw': 'Bosch %s %s %s' % (prod, d['type'], '(' + pn + ')'),
                    'part_number': pn, 'alt_part_numbers': alts, 'specs': {k: v for k, v in specs.items() if v},
                    'fitment': d['fit'], 'fitment_raw': d['raw'], 'fits_all_cars': False, 'vehicle_segment': 'car',
                    'description_raw': None, 'image_urls': [], 'image_files': [], 'confidence': 'high',
                    'notes': 'Bosch India spark plug catalogue, Passenger Cars section (MRP column not captured). alt_part_numbers are the OE numbers Bosch prints in its cross-reference chart (max 10).'})
    return out
