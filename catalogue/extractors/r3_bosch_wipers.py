"""R3 Bosch India wiper blade catalogue 2025 (application tables p6-36 + part number reference p37). Exposes build().
Source: https://www.boschaftermarket.com/xrm/media/images/country_specific/in/parts_11/wipers/pdf_73/wiper_blade_catalogue_06-05-2025.pdf
Truck / bus / three-wheeler brands skipped (Ashok Leyland, BharatBenz, Eicher, Piaggio; Tata/Mahindra commercial model names)."""
import re, pdfplumber
SRC = 'https://www.boschaftermarket.com/xrm/media/images/country_specific/in/parts_11/wipers/pdf_73/wiper_blade_catalogue_06-05-2025.pdf'
PDF = 'cache/r3-ign/bosch-wiper2025.pdf'
SKIP_BRANDS = {'ASHOK LEYLAND', 'BHARATBENZ', 'EICHER MOTORS LIMITED', 'PIAGGIO'}
SKIP_MODEL = re.compile(r'^(Ace|Magic|Super Ace|Prima|LPT|LPO|Signa|Starbus|Ultra|Marcopolo|Intra|407|Dost|Ape|20[67]\b)|Cityride|Movus|Winger|Tourister|Traveller|\bBus\b|Microbus|Minibus|Maxitruck|Pik ?up|Pick Up|Jeeto|Genio|^Gio\b|Maxx Pickup|Delivery|Ambulance|\bTrax\b|Toofan|Gama|Judo|Trump|Challenger|Excel-4|Cruiser Classic|Tempo|Supro|Utility|Yodha|Tatamobile|Camper|Town & Country|Voyager|Maximmo|Maxximo|Xenon', re.I)
PN = re.compile(r'^\d \d{3} \d{3} \d{2}[0-9A-Z]$')
MAKE_FIX = {'BMW': 'BMW', 'BMW Mini': 'MINI', 'MG': 'MG', 'TATA MOTORS': 'Tata', 'MARUTI': 'Maruti Suzuki', 'CHEVROLET': 'Chevrolet (GM)', 'MAHINDRA': 'Mahindra',
            'LAND ROVER GROUP': 'Land Rover', 'EICHER MOTORS LIMITED': 'Eicher', 'FORCE MOTORS': 'Force Motors', 'BYD AUTO INDUSTRY CO., LTD': 'BYD', 'SSANGYONG': 'SsangYong', 'PREMIER': 'Premier'}

def clean(s): return re.sub(r'\s+', ' ', re.sub(r'-\s*\n\s*(?=[A-Za-z0-9])', '-', (s or ''))).strip()
def fmt(pn):
    pn = re.sub(r'\s+', '', pn)
    return '%s %s %s %s' % (pn[0], pn[1:4], pn[4:7], pn[7:]) if re.fullmatch(r'\d{10}[0-9A-Z]?', pn) or re.fullmatch(r'\d{9}[0-9A-Z]{2}', pn) else None
def split_outside(s):
    out, d, cur = [], 0, ''
    for ch in s:
        if ch in '([': d += 1
        elif ch in ')]': d = max(0, d - 1)
        if ch == ',' and d == 0: out.append(cur); cur = ''
        else: cur += ch
    out.append(cur)
    return [c.strip() for c in out if c.strip()]
DATES = re.compile(r'\((\d{4})\.(\d{2})\s*-\s*(?:(\d{4})\.(\d{2})|-?>)\s*\)')
def parse_item(it, make):
    yf = yt = None
    m = DATES.search(it)
    if m:
        yf = int(m.group(1)); yt = int(m.group(3)) if m.group(3) and m.group(3) != '0000' else None
    fuel = []
    for tag, nm in (('(P)', 'petrol'), ('(D)', 'diesel'), ('(P+GAS)', 'petrol+gas')):
        if tag in it: fuel.append(nm)
    base = DATES.sub(' ', it)
    base = re.sub(r'\((?:P|D|P\+GAS)\)', ' ', base)
    base = clean(base)
    mm = re.match(r'^(.*?)(?:\s+(\d\.\d.*|\d+ ?(?:TDI|TFSI|TSI|CRDi|CDI|CDTI|HDi|D|i|d|T)\b.*|\d{3,4}\s?cc.*))?$', base)
    model = clean(mm.group(1)) if mm and mm.group(1) else base
    note = clean(base[len(model):])
    if fuel: note = clean(note + ' ' + '/'.join(fuel))
    return {'make': make, 'model': model, 'year_from': yf, 'year_to': yt, 'note': note or None}

def reference():
    ref = {}
    with pdfplumber.open(PDF) as pdf:
        for t in pdf.pages[36].extract_tables():
            title = clean(t[1][0]) if len(t) > 1 else ''
            for r in t[2:]:
                r = [clean(x) for x in r]
                if title.startswith('CLASSIC (SINGLE)'): pn, inch, mm_ = r[0], r[1], r[2]; series = 'Classic'; pack = 'single'; alt = None
                elif title.startswith('CLEAR'): pn, inch, mm_ = r[0], r[1], r[2]; series = 'Clear Advantage'; pack = 'single'; alt = None
                elif title.startswith('CLASSIC (SET)'): pn, alt, inch, mm_ = r[0], r[1], r[2], r[3]; series = 'Classic'; pack = 'set'
                elif title.startswith('AEROTWIN'): pn, inch, mm_ = r[0], r[1], r[2]; series = 'Aerotwin'; pack = 'single'; alt = None
                else: continue
                key = fmt(alt) if alt else fmt(pn)
                if not key: continue
                ref[key] = {'series': series, 'pack': pack, 'inch': inch, 'mm': mm_, 'old': fmt(pn) if alt else None}
    return ref

def build():
    ref = reference()
    recs = {}; order = []
    def add(pn, series, pack, fit, raw):
        if pn not in recs:
            recs[pn] = {'series': series, 'pack': pack, 'fit': [], 'raw': []}; order.append(pn)
        d = recs[pn]
        if fit not in d['fit']: d['fit'].append(fit)
        if raw not in d['raw']: d['raw'].append(raw)
    with pdfplumber.open(PDF) as pdf:
        brand = None
        for pi in range(5, 36):
            for t in pdf.pages[pi].extract_tables():
                if len(t) < 3 or len(t[0]) not in (5, 7): continue
                ncols = len(t[0])
                for r in t:
                    c = [clean(x) for x in r]
                    if c[0] in ('Brand', '') and c[1] in ('Size', ''): continue
                    if c[0] and not any(c[1:]):
                        brand = c[0]; continue
                    if not brand or brand in SKIP_BRANDS or not c[0]: continue
                    make = MAKE_FIX.get(brand, brand.title() if brand.isupper() else brand)
                    size = c[1]
                    if ncols == 7: cols = [('Classic', 'single', 'driver side', c[2]), ('Classic', 'single', 'passenger side', c[3]), ('Classic', 'set', 'set', c[4]),
                                           ('Clear Advantage', 'single', 'driver side', c[5]), ('Clear Advantage', 'single', 'passenger side', c[6])]
                    else: cols = [('Aerotwin Plus', 'single', 'driver side', c[2]), ('Aerotwin Plus', 'single', 'passenger side', c[3]), ('Aerotwin', 'set', 'set', c[4])]
                    items = []
                    for i in split_outside(c[0]):
                        if re.match(r'^\d\.\d|^\d+\s?(TD|TDI|CRDi)', i) and items: items[-1] += ' ' + i  # engine fragment of the previous model
                        else: items.append(i)
                    items = [i for i in items if not SKIP_MODEL.search(i)]
                    for series, pack, role, pn in cols:
                        if not PN.match(pn): continue
                        for it in items:
                            f = parse_item(it, make)
                            if not f['model']: continue
                            n = [role + ' blade']
                            if size: n.append('car blade size ' + size.replace('\n', ' '))
                            if f['note']: n.append(f['note'])
                            f['note'] = '; '.join(n)
                            add(pn, series, pack, f, '%s: %s%s' % (make, c[0], (' [size ' + size + ']') if size else ''))
    out = []
    for pn in order:
        d = recs[pn]
        r = ref.get(pn, {})
        specs = {'series': d['series'], 'pack': d['pack']}
        if r:
            specs['size_inches'] = r['inch']; specs['size_mm'] = r['mm']
        out.append({'source': 'web-bosch-india-r3', 'source_ref': SRC, 'source_type': 'web', 'brand': 'Bosch', 'product_type': 'wiper blade',
                    'name_raw': 'Bosch %s wiper blade %s%s' % (d['series'], 'set ' if d['pack'] == 'set' else '', pn),
                    'part_number': pn, 'alt_part_numbers': [r['old']] if r.get('old') else [], 'specs': specs, 'fitment': d['fit'], 'fitment_raw': d['raw'],
                    'fits_all_cars': False, 'vehicle_segment': 'car', 'description_raw': None, 'image_urls': [], 'image_files': [],
                    'confidence': 'high' if r else 'medium',
                    'notes': 'Bosch India wiper blade catalogue 2025, vehicle application tables. Size per part from the part number reference page where printed (not printed for Aerotwin Plus). No prices.'})
    # reference parts that never appear in the application tables are still real catalogue SKUs
    for pn, r in ref.items():
        if pn in recs: continue
        out.append({'source': 'web-bosch-india-r3', 'source_ref': SRC + '#p37', 'source_type': 'web', 'brand': 'Bosch', 'product_type': 'wiper blade',
                    'name_raw': 'Bosch %s wiper blade %s%s' % (r['series'], 'set ' if r['pack'] == 'set' else '', pn), 'part_number': pn,
                    'alt_part_numbers': [r['old']] if r.get('old') else [], 'specs': {'series': r['series'], 'pack': r['pack'], 'size_inches': r['inch'], 'size_mm': r['mm']},
                    'fitment': [], 'fitment_raw': [], 'fits_all_cars': False, 'vehicle_segment': 'car', 'description_raw': None, 'image_urls': [], 'image_files': [],
                    'confidence': 'high', 'notes': 'Listed in the Bosch India wiper catalogue part number reference; not used in the vehicle application tables.'})
    return out
