"""R3 NGK India 4W spark plug application charts (2026 editions) -> research/r3-ngk.jsonl
Source: https://www.ngkntk.in/wp-content/uploads/2026/06/4W-ApplicationChart-*.pdf (+ launch notices).
Run from catalogue/: python3 -I extractors/r3_ngk.py   (PDFs cached in cache/r3-ign/ngk26-*.pdf)
Prices (MRP in launch notices) are never read."""
import json, re, sys, os
import pdfplumber

CACHE = 'cache/r3-ign/'
BASE = 'https://www.ngkntk.in/wp-content/uploads/'
CHARTS = [
    ('ngk26-4W-ApplicationChart-ConventionalPlugs.pdf', '2026/06/4W-ApplicationChart-ConventionalPlugs.pdf', 'Conventional (chart tier: Good)', 'conventional'),
    ('ngk26-4W-ApplicationChart-G-Power.pdf', '2026/06/4W-ApplicationChart-G-Power.pdf', 'G-Power / Platinum (chart tier: Better)', 'g-power'),
    ('ngk26-4W-ApplicationChart-IridiumPlugs.pdf', '2026/06/4W-ApplicationChart-IridiumPlugs.pdf', 'Iridium / Double Platinum (chart tier: Best)', 'iridium'),
]
LASER = {  # from NGK "New Product Launch" notices (type line only; prices ignored)
    'DILZKAR7C11H': 'Laser Iridium - Double Precious Metal (Ir + Pt)', 'IKER7A8EGS': 'Laser Iridium - Double Precious Metal (Ir + Pt)',
    'DILKAR6A11': 'Laser Iridium - Double Precious Metal (Ir + Pt)', 'IKR9J8': 'Laser Iridium - Double Precious Metal (Ir + Pt)',
    'ILZKR6Q11': 'Laser Iridium - Double Precious Metal (Ir + Pt)', 'ILKR9Q7G': 'Laser Iridium - Double Precious Metal (Ir + Pt)',
    'IZFR6P7': 'Laser Iridium - Double Precious Metal (Ir + Pt)', 'ILZKR7D8': 'Laser Iridium - Double Precious Metal (Ir + Pt)',
    'LKR8HI-8': 'Laser Iridium - Precious (Ir) Metal',
}
LAUNCH_URLS = {
    'ILZKR7D8': '2025/04/New-Product-Launch-details-4WSP-IC.pdf',
}
MAKE_NORM = [('MARUTI', 'Maruti Suzuki'), ('HYUNDAI', 'Hyundai'), ('TATA', 'Tata'), ('GENERAL MOTORS', 'Chevrolet (GM)'),
             ('HONDA', 'Honda'), ('FORD', 'Ford'), ('TOYOTA', 'Toyota'), ('FIAT', 'Fiat'), ('SKODA', 'Skoda'), ('MITSUBISHI', 'Mitsubishi'),
             ('VOLKSWAGEN', 'Volkswagen'), ('NISSAN', 'Nissan'), ('DATSUN', 'Datsun'), ('RENAULT', 'Renault'), ('HINDUSTAN', 'Hindustan Motors (Ambassador)'),
             ('KIA', 'Kia'), ('MG ', 'MG'), ('JEEP', 'Jeep'), ('BMW', 'BMW'), ('MAHINDRA', 'Mahindra')]
MODEL_MAKE = {'Qualis': 'Toyota', 'Innova': 'Toyota', 'Corolla': 'Toyota', 'Glanza': 'Toyota', 'Rumion': 'Toyota', 'Camry': 'Toyota',
              'Urban Cruiser': 'Toyota', 'Etios': 'Toyota', 'Superb': 'Skoda', 'Kushaq': 'Skoda', 'Rapid': 'Skoda', 'Slavia': 'Skoda', 'KYLAQ': 'Skoda', 'KAROQ': 'Skoda', 'Octavia': 'Skoda', 'Cedia': 'Mitsubishi', 'Lancer': 'Mitsubishi',
              'Venue': 'Hyundai', 'Creta': 'Hyundai', 'Aura': 'Hyundai', 'Grand I10': 'Hyundai', 'Grand i10': 'Hyundai', 'Xcent': 'Hyundai', 'I20': 'Hyundai',
              'I-20': 'Hyundai', 'ALCAZAR': 'Hyundai', 'Elantra': 'Hyundai', 'Tucson': 'Hyundai', 'New Santro': 'Hyundai', 'Santro': 'Hyundai', 'Kappa': 'Hyundai'}
MONTHS = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|January|February|March|April|June|July|August|September|October|November|December'
DATE = re.compile(r"(?:%s)[a-z]*[\s'’]*\s*(\d{4}|\d{2})\b" % MONTHS)
YEAR4 = re.compile(r"\b(20\d{2}|19\d{2})\b")
PRE = [  # text fixes so the splitter sees one item per model
    ('Getz (ALPHA 1.3Ltr) & (EPSILON\n1.1Ltr)', 'Getz (ALPHA 1.3Ltr / EPSILON 1.1Ltr)'), ('Getz (ALPHA 1.3Ltr) & (EPSILON 1.1Ltr)', 'Getz (ALPHA 1.3Ltr / EPSILON 1.1Ltr)'),
    ('Eeco 1.2 G12B & G12B BS-6', 'Eeco (1.2 G12B & G12B BS-6)'), ('Nexon 1.2 RVT BS-4 & REVOTRON 1.2 L TCIC BS-6', 'Nexon (1.2 RVT BS-4, REVOTRON 1.2 L TCIC BS-6)'),
    ('Jimny 4/5 Door K-15B Engine', 'Jimny (4/5 Door K-15B Engine)'), ('KIGER 1.0L RXE/ RXL/ RXT', 'KIGER 1.0L (RXE-RXL-RXT)'),
    ('740i/ 740 Li/ 320i', '740i, 740 Li, 320i'), ('Civic I-Vtec 1.8L / CRV I-Vtec 2.0L', 'Civic I-Vtec 1.8L, CRV I-Vtec 2.0L'),
    ('Maruti 800i 12v', '800 (800i 12v)'), ('Maruti 800,', '800,'), ('Maruti 1000', '1000'), ('Maruti 800 ', '800 '), ('Jazz 1.5 MT\n& AT', 'Jazz 1.5 MT/AT'), ('Jazz 1.5 MT & AT', 'Jazz 1.5 MT/AT'),
]

def clean(s): return re.sub(r'\s+', ' ', (s or '').replace('\n', ' ')).strip()

def norm_make(label):
    u = label.upper()
    found = [m for k, m in MAKE_NORM if k in u]
    return found

def split_outside(s, seps):
    """split s on any of the regex seps, only outside parentheses"""
    out, depth, cur, i = [], 0, '', 0
    pat = re.compile(seps)
    while i < len(s):
        ch = s[i]
        if ch == '(': depth += 1
        elif ch == ')': depth = max(0, depth - 1)
        if depth == 0:
            m = pat.match(s, i)
            if m and m.end() > i:
                out.append(cur); cur = ''; i = m.end(); continue
        cur += ch; i += 1
    out.append(cur)
    return [c.strip() for c in out if c.strip()]

def yr(tok):
    n = int(tok)
    return n if n >= 100 else 2000 + n

def parse_years(group):
    g = group
    dates = [yr(m.group(1)) for m in DATE.finditer(g)]
    if not dates:
        dates = [int(m.group(1)) for m in YEAR4.finditer(g)]
    low = g.lower()
    yf = yt = None
    if not dates: return None, None
    if re.search(r'up\s?to', low): yt = dates[-1]
    elif len(dates) >= 2 and re.search(r'\bto\b|\d\s*-\s*\d', low) and 'from' in low or (len(dates) == 2 and re.search(r'\bto\b', low)):
        yf, yt = dates[0], dates[-1]
    elif len(dates) == 1 and ('from' in low or 'model year' in low or re.fullmatch(r"\s*[A-Za-z]+[\s'’]*\d{2,4}\s*(-\s*[A-Z0-9]+)?\s*", g)):
        yf = dates[0]
    elif len(dates) == 1 and re.search(r"-\s*[KkGg]\d", g): yf = dates[0]
    return yf, yt

def parse_item(it):
    groups = re.findall(r'\(([^()]*)\)', it)
    base = re.sub(r'\([^()]*\)', ' ', it)
    base = clean(base)
    m = re.match(r'^(.*?)(?:\s+(\d\.\d.*|\d{3,4}\s?cc.*|\d\.\d.*)|\s+(1200|1000)\b.*)?$', base)
    model = clean(m.group(1)) if m else base
    spec = clean(base[len(model):])
    yf = yt = None
    notes = [spec] if spec else []
    for g in groups:
        a, b = parse_years(g)
        if a or b:
            yf, yt = yf or a, yt or b
            notes.append(clean(g))
        else:
            notes.append(clean(g))
    return model, yf, yt, '; '.join(n for n in notes if n)

def parse_cell(text, label_make):
    t = text.replace("’", "'")
    t = re.sub(r'(?<=\w)-\s*\n?\s*(?=[A-Za-z0-9])', '-', t)
    for a, b in PRE: t = t.replace(a, b)
    t = clean(t)
    prefix_note = ''
    m = re.match(r'^Kappa Engine Model(?: \(2nd Generation\))?\s*[-:]\s*', t)
    if m:
        prefix_note = clean(m.group(0).rstrip(' -:'))
        t = t[m.end():]
    segs = split_outside(t, r',\s*')
    items = []
    for si, seg in enumerate(segs):
        parts = split_outside(seg, r'\s&\s|\s/\s|/\s+(?=[A-Za-z])')
        for p in parts:
            items.append((p, prefix_note if si == 0 and prefix_note else ''))
    res, seen = [], set()
    for p, pn in items:
        if re.search(r'SUPER CARRY|\bACE\b|Bolero|Maxi Truck', p, re.I): continue
        model, yf, yt, note = parse_item(p)
        make = label_make
        for k, v in MODEL_MAKE.items():
            if model.lower().startswith(k.lower()): make = v
        model = re.sub(r'^Maruti\s+(?=\d)', '', model)  # "Maruti 800" -> make Maruti Suzuki, model 800
        if not model: continue
        assert make != '?', (p, model)
        note = '; '.join(x for x in [pn, note] if x)
        key = (make, model, note)
        if key in seen: continue
        seen.add(key)
        res.append({'make': make, 'model': model, 'year_from': yf, 'year_to': yt, 'note': note or None})
    return res

def read_chart(fname):
    rows = []
    with pdfplumber.open(CACHE + fname) as pdf:
        for pg in pdf.pages:
            cur = None
            for tbl in pg.extract_tables():
                for r in tbl:
                    if len(r) < 3 or r[0] in ('Company',) or (r[1] or '').startswith('Model Recommendation'): continue
                    if r[0] and r[0].startswith('Disclaimer'): continue
                    if r[1] is None and r[0] and '4-Wheeler' in r[0]: continue
                    if not r[1]: continue
                    if r[0] is not None and r[0].strip():
                        cur = norm_make(r[0])
                    elif r[0] == '' and cur is not None:
                        cur = ['?']
                    rows.append((cur, r[1], r[2]))
    return rows

def main():
    recs = {}
    order = []
    for fname, upath, series, key in CHARTS:
        for cur, text, codecell in read_chart(fname):
            codes = [c.strip() for c in (codecell or '').replace('-\n', '\n').split('\n') if re.fullmatch(r'[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*(?:/[A-Z0-9-]+)?', c.strip())]
            codes = [c for c in codes if c not in ('CNG',)]
            if not codes or 'Bolero' in text or text.startswith('ACE'):
                continue
            # special two-line row: Civic/CRV + Qualis share one cell with two codes
            if len(codes) == 2 and 'Qualis' in text:
                pairs = [(codes[0], 'Civic I-Vtec 1.8L / CRV I-Vtec 2.0L', ['Honda']), (codes[1], 'Qualis', ['Toyota'])]
            else:
                pairs = [(codes[0], text, cur)]
            for code, txt, mk in pairs:
                mk = mk or ['?']
                label = mk[0] if len(mk) == 1 else 'Honda'  # merged Honda/Toyota cell: default Honda, override by model name
                fit = parse_cell(txt, label)
                if code not in recs:
                    recs[code] = {'series': series, 'key': key, 'fit': [], 'raw': [], 'url': upath}
                    order.append(code)
                r = recs[code]
                r['fit'].extend(fit)
                makes = sorted({f['make'] for f in fit}) or [label]
                r['raw'].append('%s: %s' % (' / '.join(makes), clean(txt)))
    out = []
    for code in order:
        r = recs[code]
        specs = {'series': r['series'], 'plug_code': code, 'chart_edition': 'NGK India 4-Wheeler Application Chart, 2026', 'engine_type': 'petrol'}
        if code in LASER: specs['series'] = 'Laser Iridium'; specs['laser_iridium_type'] = LASER[code]; specs['chart_column'] = r['series']
        elif r['key'] == 'iridium' and code.endswith(('IX', 'IX-11', 'IX-P')): specs['series'] = 'Iridium IX'; specs['chart_column'] = r['series']
        elif r['key'] == 'conventional' and code in ('KR6A-10', 'LKR6F-10'): specs['note_series'] = 'these two codes were the High-Ignitability chart in the 2020 edition'
        out.append({
            'source': 'web-ngk-india-r3', 'source_ref': BASE + r['url'], 'source_type': 'web', 'brand': 'NGK',
            'product_type': 'spark plug', 'name_raw': 'NGK %s spark plug (%s)' % (code, specs['series']), 'part_number': code, 'alt_part_numbers': [],
            'specs': specs, 'fitment': r['fit'], 'fitment_raw': r['raw'], 'fits_all_cars': False, 'vehicle_segment': 'car',
            'description_raw': None, 'image_urls': [], 'image_files': [], 'confidence': 'high',
            'notes': 'Niterra India (NGK) 4W application chart 2026 (ngkntk.in). Light-commercial rows (Tata Ace, Mahindra CNG pick-up, Maruti Super Carry) omitted. Thread/gap/heat range not on the chart.'})
    # codes only in launch notices
    out.append({
        'source': 'web-ngk-india-r3', 'source_ref': BASE + LAUNCH_URLS['ILZKR7D8'], 'source_type': 'web', 'brand': 'NGK',
        'product_type': 'spark plug', 'name_raw': 'NGK ILZKR7D8 spark plug (Laser Iridium)', 'part_number': 'ILZKR7D8', 'alt_part_numbers': [],
        'specs': {'series': 'Laser Iridium', 'plug_code': 'ILZKR7D8', 'laser_iridium_type': LASER['ILZKR7D8'], 'engine_type': 'petrol'},
        'fitment': [{'make': 'Maruti Suzuki', 'model': 'Fronx', 'year_from': 2023, 'year_to': None, 'note': '1.0L K10C'}],
        'fitment_raw': ['Maruti Suzuki India Ltd.: FRONX 1.0L K10C (model from 2023)'], 'fits_all_cars': False, 'vehicle_segment': 'car',
        'description_raw': None, 'image_urls': [], 'image_files': [], 'confidence': 'high',
        'notes': 'From NGK India new product launch notice (4W spark plug, Apr 2025). Price in notice not captured.'})
    with open('research/r3-ngk.jsonl', 'w') as f:
        for o in out: f.write(json.dumps(o, ensure_ascii=False) + '\n')
    print(len(out), 'records;', sum(1 for o in out if o['fitment']), 'with fitment;', sum(len(o['fitment']) for o in out), 'fit rows')

main()
