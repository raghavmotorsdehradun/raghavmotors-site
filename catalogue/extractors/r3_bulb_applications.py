"""R3 bulb applications from the Lumax 4W Bulb Catalogue 'BULB APPLICATION CHART' (pp 10-12 of the catalogue = PDF pages 14-16).
Source: https://www.lumaxworld.in/aftermarket/downloads/4WBulbCataloge.pdf  (text layer cross-checked against page images;
fog values for rows 1-14 are missing from the text layer and were read from the image). Output research/r3-bulb-applications.jsonl
Run from catalogue/: python3 -I extractors/r3_bulb_applications.py  (needs cache/r3-ign/lumax-rows.json written by the table step)."""
import json, re
SRC = 'https://www.lumaxworld.in/aftermarket/downloads/4WBulbCataloge.pdf'
rows = json.load(open('cache/r3-ign/lumax-rows.json'))
FOG_1_14 = ['H3','H3','H3/H8','H8','H3','H3','H8','H8','H3','H1','H8','H8','H8','H8']
OEM = {'msz':'Maruti Suzuki','hynd':'Hyundai','mhdra':'Mahindra','tml':'Tata','hnda':'Honda','tyta':'Toyota','rnlt':'Renault','fod':'Ford','nsn':'Nissan','vwagen':'Volkswagen','skda':'Skoda'}
# printed abbreviation -> expanded model; flag 'm' = my expansion is less certain
M = {'VNTO':('Vento',''),'800CC':('800',''),'OMN':('Omni',''),'ECO':('Eeco','m'),'ALT K10':('Alto K10',''),'ZN (LXI)':('Zen LXi',''),'ZN (ESTLO)':('Zen Estilo',''),'CLRO':('Celerio',''),'SPRSO':('S-Presso',''),
 'WGNR':('Wagon R',''),'ESTM':('Esteem',''),'IGNS':('Ignis',''),'SWFT':('Swift',''),'DZRE':('Dzire',''),'BLNO':('Baleno',''),'GPSY':('Gypsy',''),'ERTG':('Ertiga',''),'BRZA':('Brezza',''),
 'CIZ':('Ciaz',''),'SCROS':('S-Cross',''),'GRND VITRA':('Grand Vitara',''),'RTZ':('Ritz',''),'VRSA':('Versa',''),
 'CRTA OM':('Creta','m'),'CRTA NM':('Creta','m'),'SNTR':('Santro',''),'VNUE':('Venue',''),'ACNT':('Accent',''),'XCNT':('Xcent',''),'AUR':('Aura',''),'I TEN N':('i10','m'),'I TEN GRND':('Grand i10',''),
 'I TEN':('i10',''),'i2':('i20','m'),'VRNA':('Verna',''),'EMBR':('Sonata Embera','m'),'ELNT':('Elantra',''),'TRACN':('Terracan','m'),'TSKN':('Tucson','m'),'TSKN New':('Tucson','m'),'EN':('Eon','m'),
 'SCPR':('Scorpio',''),'BLRO':('Bolero',''),'XLO':('Xylo',''),'XV-500':('XUV500',''),'XV-300':('XUV300','m'),'TV-300':('TUV300',''),'KV-100':('KUV100',''),'THR':('Thar',''),'VRTO':('Verito',''),'QNTO':('Quanto',''),
 'ALTRS':('Alturas G4','m'),'RXTON':('Rexton','m'),'BLT':('Bolt',''),'ST':('Zest',''),'VSTA':('Indica Vista',''),'INDG':('Indigo',''),'INDC XTA':('Indica Xeta',''),'INDG MRINA':('Indigo Marina',''),
 'INDG MZA':('Indigo Manza',''),'SMO':('Sumo','m'),'SFRI DCOR':('Safari Dicor',''),'NNO':('Nano',''),'ARA':('Aria',''),'SFRI STRM':('Safari Storme',''),'HXA':('Hexa',''),'TIGR':('Tigor',''),
 'TIAG':('Tiago',''),'TIAG N':('Tiago','m'),'ALTRO':('Altroz',''),'HARIR':('Harrier',''),'NXON':('Nexon',''),'ACRD':('Accord',''),'CTY':('City',''),'CTY ITECH':('City i-DTEC','m'),'CTY (2018-2019)':('City',''),
 'CVIC':('Civic',''),'CRV-Old':('CR-V',''),'CRV-New':('CR-V',''),'JAZN':('Jazz',''),'MBILO':('Mobilio',''),'AMZ':('Amaze',''),'WR-V':('WR-V',''),'BR-V':('BR-V',''),'INVA':('Innova',''),
 'INVA CRSTA':('Innova Crysta',''),'ETOS':('Etios',''),'LVA':('Etios Liva','m'),'LOGN':('Logan',''),'DSTR':('Duster',''),'PLSE':('Pulse',''),'SCLA':('Scala',''),'TRBER':('Triber',''),'KWD':('Kwid',''),
 'CPTUR':('Captur',''),'FGO':('Figo',''),'FGO FRELNDER':('Figo Freestyle','m'),'EC SPRT':('EcoSport',''),'EC SPRT N':('EcoSport','m'),'X-TRAL':('X-Trail',''),'X-TRAL N':('X-Trail','m'),'MCRA N':('Micra','m'),
 'SNY':('Sunny',''),'JET':('Jetta',''),'JET N':('Jetta','m'),'PSAT':('Passat',''),'PLO':('Polo',''),'PLO 2015':('Polo',''),'GLF':('Golf',''),'BETL':('Beetle',''),'AMI':('Ameo',''),'TIGUN':('Tiguan',''),
 'FBIA':('Fabia',''),'FBIA N':('Fabia','m'),'OCTA':('Octavia',''),'OCTA N':('Octavia','m'),'OCTA-2018':('Octavia',''),'SUPRB':('Superb',''),'SUPRB N':('Superb','m'),'RPID':('Rapid',''),'RPID-2015':('Rapid',''),'RPID N':('Rapid','m')}
FOLD = {'ITEN':'I TEN','cviC':'CVIC','ciz':'CIZ','T™ML':'TML','ML':'TML','SMo':'SMO','NNO':'NNO'}
BULB = {'9005':'HB3','9006':'HB4','9012':'HIR2'}
def norm_model(s):
    s = s.replace('| TEN GRND','I TEN GRND').replace('| ', '').replace('ITENN', 'I TEN N').replace('TIAGN', 'TIAG N').replace('FBIAN','FBIA N').replace('OCTAN','OCTA N').replace('SUPRB N','SUPRB N').replace('RPIDN','RPID N').replace('JETN','JET N').replace('X-TRALN','X-TRAL N').replace('ECSPRT N','EC SPRT N').replace('VNTO','VNTO')
    s = s.replace('CRTAOM','CRTA OM').replace('CRTA NM','CRTA NM').replace('SFRIDCOR','SFRI DCOR').replace('FGO FRELNDER','FGO FRELNDER').replace('TIGUN','TIGUN')
    s = s.replace('ZN (LX1)','ZN (LXI)').replace('MCRA N','MCRA N').replace('JAZN','JAZN').replace('SMo','SMO')
    return FOLD.get(s, s)
def model_years(m):
    y = re.search(r'\((\d{4})-(\d{4})\)', m)
    if y: return int(y.group(1)), int(y.group(2)), re.sub(r'\s*\(\d{4}-\d{4}\)', '', m)
    y = re.search(r'[\s(-](20\d{2})\)?$', m)
    if y: return int(y.group(1)), None, re.sub(r'[\s(-]20\d{2}\)?$', '', m).strip()
    y = re.search(r'\((\d{4})\)', m)
    if y: return int(y.group(1)), None, re.sub(r'\s*\(\d{4}\)', '', m)
    return None, None, m
def btype(t):
    t = t.strip().replace('Hi1', 'H11')
    if not t: return []
    out = []
    for part in re.split(r'/\s*', t):
        part = part.strip()
        if part: out.append(part)
    return out
OUT = []
for r in rows:
    n = int(r['sno'])
    oem = OEM[re.sub(r'[^a-z]', '', r['oem'].lower().replace('mmsz', 'msz').replace('t™ml', 'tml')) if False else {'MmSsz':'msz','Mmsz':'msz','T™ML':'tml','ML':'tml'}.get(r['oem'], r['oem']).lower()]
    printed = norm_model(r['model'])
    yf, yt, base = model_years(printed)
    exp, flag = M.get(printed, M.get(base, (None, '')))
    if exp is None: raise SystemExit('unmapped %s %s' % (n, printed))
    cols = {'hl': r['hl'], 'high': r['high'], 'low': r['low'], 'fog': r['fog']}
    if n <= 14: cols['fog'] = FOG_1_14[n - 1]
    def emit(pos, raw, note=None):
        for b in btype(raw):
            bt = BULB.get(b, b)
            bt = 'D-series (HID, type not printed)' if b.startswith('D-') else bt
            OUT.append({'make': oem, 'model': exp, 'model_as_printed': printed + (' [' + r['oem'] + ']' if False else ''), 'year_from': yf, 'year_to': yt, 'position': pos, 'bulb_type': bt,
                        'bulb_type_as_printed': b, 'source_ref': SRC + '#chart-row-%d' % n, 'source': 'lumax-4w-bulb-catalogue-application-chart',
                        'note': note, 'model_expansion_confidence': 'medium' if flag else 'high'})
    if cols['hl']:
        emit('low beam', cols['hl'], 'chart column "H/L bulb": one bulb for low and high beam')
        emit('high beam', cols['hl'], 'chart column "H/L bulb": one bulb for low and high beam')
    if cols['high']: emit('high beam', cols['high'], 'chart column "High beam"')
    if cols['low']: emit('low beam', cols['low'], 'chart column "Low beam"')
    if cols['fog']: emit('fog', cols['fog'], 'chart column "Fog bulb"')
    if r['hl'] and (r['high'] or r['low']):
        for o in OUT[-6:]:
            if o['source_ref'].endswith('-%d' % n): o['note'] = (o['note'] or '') + '; chart row prints both an H/L bulb and separate high/low bulbs (variants of the model)'
with open('research/r3-bulb-applications.jsonl', 'w') as f:
    for o in OUT: f.write(json.dumps(o, ensure_ascii=False) + '\n')
print(len(OUT), len({(o['make'], o['model']) for o in OUT}))
