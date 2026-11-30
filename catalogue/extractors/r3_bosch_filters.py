"""R3 Bosch India Passenger Car Filters catalogue (air / oil / fuel / cabin filters per make, pages 6-33). Exposes build().
Source: https://www.boschaftermarket.com/xrm/media/images/country_specific/in/parts_11/filters_5/pdf_49/pc_filters.pdf
Layout is a 3-column grid of blocks: type, part number, OE PN, applications. No prices in this document."""
import re, pdfplumber
SRC = 'https://www.boschaftermarket.com/xrm/media/images/country_specific/in/parts_11/filters_5/pdf_49/pc_filters.pdf'
PDF = 'cache/r3-ign/bosch-pc-filters.pdf'
COLS = [19, 219, 418]
PN = re.compile(r'^(?:\d \d{3} \d{3} \d{3}|[FP] \d{3} [A-Z0-9]{3} \d{3})$')
MAKE_FIX = {'VW (Volkswagen)': 'Volkswagen', 'Tata Motors': 'Tata', 'Maruti': 'Maruti Suzuki', 'Chevrolet': 'Chevrolet (GM)'}
SKIP_MAKES = {'Force Motors'}
MAKE_FIX.update({'Hindustan Motors': 'Hindustan Motors', 'VW (Volkswagen)': 'Volkswagen'})  # vans / light trucks (Traveller): not for the car catalogue

def clean(s): return re.sub(r'\s+', ' ', re.sub(r'-\s*\n\s*(?=[A-Za-z0-9])', '-', (s or ''))).strip()
def split_outside(s):
    out, d, cur = [], 0, ''
    for ch in s:
        if ch == '(': d += 1
        elif ch == ')': d = max(0, d - 1)
        if ch == ',' and d == 0: out.append(cur); cur = ''
        else: cur += ch
    out.append(cur)
    return [c.strip() for c in out if c.strip()]
def parse_item(it, make):
    mm = re.match(r'^(.*?)(?:\s+(\d\.\d.*|\d{3,4}\s?cc.*|BS[- ]?[IV0-9]+.*|Generation.*|Gen.*|Smart Hybr.*|CNG.*|LPG.*|TD\b.*|CRDi.*|Petrol.*|Diesel.*|I{1,3}\b.*))?$', it)
    model = clean(mm.group(1)) if mm and mm.group(1) else it
    return {'make': make, 'model': model, 'year_from': None, 'year_to': None, 'note': clean(it[len(model):]) or None}

def build():
    recs = {}; order = []
    with pdfplumber.open(PDF) as pdf:
        for pi in range(5, 33):
            pg = pdf.pages[pi]
            words = pg.extract_words(x_tolerance=1.5)
            heads = []
            for w in words:
                if w['text'] == 'Suitable':
                    line = ' '.join(x['text'] for x in words if abs(x['top'] - w['top']) < 2 and x['x0'] >= w['x0'])
                    mh = re.match(r'Suitable for (.+)$', line)
                    if mh: heads.append((w['top'], clean(mh.group(1))))
            heads.sort()
            if not heads: continue
            labels = []
            for w in pg.extract_words(x_tolerance=1.5):
                if w['text'] in ('Air', 'Oil', 'Fuel', 'Cabin'):
                    nxt = [x for x in pg.extract_words(x_tolerance=1.5) if abs(x['top'] - w['top']) < 2 and x['x0'] > w['x0'] and x['text'] == 'Filter']
                    col = [i for i, c in enumerate(COLS) if abs(w['x0'] - c) < 12]
                    if nxt and col: labels.append((col[0], w['top'], w['text']))
            for col, top, typ in labels:
                below = [t for c, t, _ in labels if c == col and t > top + 5] + [t for t, _ in heads if t > top + 5]
                bottom = (min(below) - 3) if below else min(pg.height - 50, top + 130)
                brand = [b for t, b in heads if t < top][-1]
                make = MAKE_FIX.get(brand, brand)
                if brand in SKIP_MAKES or brand == 'ICML': continue
                x0 = COLS[col] - 4
                cell = pg.crop((max(0, x0), top - 2, min(pg.width, x0 + 198), bottom)).extract_text(x_tolerance=1.5) or ''
                lines = [l.strip() for l in cell.split('\n') if l.strip()]
                if len(lines) < 3: continue
                pn = lines[1]
                if not PN.match(pn): continue
                rest = lines[2:]
                if rest[0].startswith('OE PN'):
                    oe = rest[0][len('OE PN'):].lstrip(' :')
                    i = 1
                    while oe.endswith(',') and i < len(rest):
                        oe += ' ' + rest[i]; i += 1
                    oes = [x.strip() for x in oe.split(',') if x.strip()]
                else:
                    i = 0; oes = []
                models = clean(' '.join(rest[i:]))
                if pn.startswith('F') : pass
                key = (pn, typ)
                if key not in recs:
                    recs[key] = {'oe': oes, 'fit': [], 'raw': []}; order.append(key)
                d = recs[key]
                for o in oes:
                    if o not in d['oe']: d['oe'].append(o)
                d['raw'].append('%s: %s' % (make, models))
                for it in split_outside(models):
                    if re.fullmatch(r'Models?', it): continue
                    f = parse_item(it, make)
                    if f['model'] and f not in d['fit']: d['fit'].append(f)
    out = []
    for key in order:
        pn, typ = key; d = recs[key]
        ptype = '%s filter' % typ.lower()
        out.append({'source': 'web-bosch-india-r3', 'source_ref': SRC, 'source_type': 'web', 'brand': 'Bosch', 'product_type': ptype,
                    'name_raw': 'Bosch %s %s' % (ptype, pn), 'part_number': pn, 'alt_part_numbers': d['oe'][:10], 'specs': {'filter_type': typ.lower()},
                    'fitment': d['fit'], 'fitment_raw': d['raw'], 'fits_all_cars': False, 'vehicle_segment': 'car', 'description_raw': None,
                    'image_urls': [], 'image_files': [], 'confidence': 'high',
                    'notes': 'Bosch India Passenger Car Filters catalogue; alt_part_numbers are the OE part numbers printed there. Application text as printed (no years).'})
    return out
