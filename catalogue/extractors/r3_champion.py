"""R3 Champion India 4W spark plug chart -> research/r3-champion.jsonl
Source: https://www.championautoparts.com/content/dam/marketing/apac/champion-india/Ingition.pdf (image-only PDF; pages 3-4 =
'Spark plug - OEM wise application chart - 4W/6W/genset segment', read visually at 220 dpi; page 5 'product list' used only for
series (Copper+/CNG) and extra applications; its price column is never captured).
Buses, gensets and 2W rows are omitted. Run from catalogue/: python3 -I extractors/r3_champion.py"""
import json
URL = 'https://www.championautoparts.com/content/dam/marketing/apac/champion-india/Ingition.pdf'
CHART = 'chart p3-4'
def F(make, model, note=None, yf=None, yt=None): return {'make': make, 'model': model, 'year_from': yf, 'year_to': yt, 'note': note}
HY = ['Santro', 'Accent 1.5/1.6L', 'Getz', 'i10 1.1L (without Kappa engine)', 'Elantra', 'Verna']
def hyundai(fuel): return [F('Hyundai', m.split(' (')[0] if m.startswith('i10') else m.split(' 1.')[0] if m.startswith('Accent') else m,
                           ' '.join(x for x in [('1.5/1.6L' if m.startswith('Accent') else '1.1L, without Kappa engine' if m.startswith('i10') else ''), fuel] if x)) for m in HY]
DATA = [
 # code, series, fitment, raw lines
 ('N10YC', 'Copper+', [F('Maruti Suzuki', m, 'Non-MPFI (non-resistor)') for m in ['Zen', '800 (800cc)', '1000 (1000cc)', 'Gypsy', 'Omni', 'Gypsy King', 'Esteem']],
  ['Maruti Suzuki: Maruti Non Mpfi - Zen, 800CC, 1000CC, Gypsy, Omni, Gypsy King, Esteem (Non Resistor)']),
 ('RN10YC', 'Copper+', [F('Maruti Suzuki', 'Omni', 'MPFI (resistor type)'), F('Maruti Suzuki', '800', 'MPFI, 4 gears (resistor type)')],
  ['Maruti Suzuki: Maruti Mpfi - Omni, Maruti 800 - 4 gears (Resistor Type)']),
 ('RC8YC', 'Copper+', [F('Maruti Suzuki', m, 'MPFI' + (' (BS II & III)' if m == 'Baleno' else '')) for m in ['Esteem', 'Zen/Estilo', 'Swift', 'Versa', 'Baleno', 'Gypsy', 'Eeco', 'SX4', 'Grand Vitara']]
  + [F('Tata', 'Nano')]
  + [F('Chevrolet (GM)', 'Optra', '1.6L; from Champion product list'), F('Chevrolet (GM)', 'Corsa', '1.6L; from Champion product list'), F('Chevrolet (GM)', 'Astra', '1.6L; from Champion product list'), F('Daewoo', 'Nexia', 'from Champion product list')],
  ['Maruti Suzuki: Maruti - Mpfi - Esteem, Zen/Estilo, Swift, Versa, Baleno (BS II & III), Gypsy, Eeco, SX4, Grand Vitara', 'Tata: Nano',
   'Product list also names: GM - Optra 1.6L, Corsa 1.6L, Astra 1.6L, Nexia, Ashok Leyland CNG bus (bus omitted)']),
 ('RA7YC', 'Copper+ / CNG', [F('Maruti Suzuki', 'Alto 800', '12V, MPFI'), F('Maruti Suzuki', 'Alto', '1.1L 16V, MPFI'), F('Maruti Suzuki', 'Wagon R', 'MPFI'), F('Maruti Suzuki', '800', '5 gears, MPFI'), F('Maruti Suzuki', 'Estilo', 'MPFI'), F('Chevrolet (GM)', 'Beat', 'from Champion product list')],
  ['Maruti Suzuki: Maruti Mpfi - Alto 800 CC 12V, Alto 1.1L-16V, Wagon-R, 800CC - 5 Gears, Estilo', 'Product list also names: G.M - Beat']),
 ('RC9YC', 'Copper+', [F('Tata', 'Indica/XETA'), F('Tata', 'Indigo', 'Petrol / Marina / XL'), F('Tata', 'Safari', 'Petrol'), F('Fiat', 'Uno'), F('Fiat', 'Siena'), F('Ford', 'Escort', '1.3L (chart: RC9YC/RC9YCC)')],
  ['Tata: Indica/XETA, Indigo - Petrol/Marina, XL, Safari Petrol', 'Fiat: Uno, Siena', 'Ford: Escort 1.3L (RC9YC/RC9YCC)']),
 ('RC9YCC', None, [F('Ford', 'Escort', '1.3L (chart: RC9YC/RC9YCC)'), F('Honda', 'Civic', '1.5L & 1.6L'), F('PAL (Fiat group)', 'Peugeot 309'), F('Fiat', 'Uno', 'listed with PAL - Peugeot 309')],
  ['Honda: Civic 1.5L & 1.6L', 'Fiat group: Pal - Peugeot 309, Fiat - Uno', 'Ford: Escort 1.3L (RC9YC/RC9YCC)']),
 ('RN9YC', None, [F('Honda', 'Accord', '1.8L, 2L, 2.2L (chart: RN9YC/RN9YCC)'), F('Hyundai', 'Sonata'), F('Chevrolet (GM)', 'Astra', 'Opel Astra 1.6 / Astra Club (chart: RN9YC/RN9YCC)'), F('Ford', 'Ikon', '(chart: RN9YC/RN9YCC)'),
                  F('Toyota', 'Qualis', 'Petrol'), F('Daewoo', 'Cielo'), F('Daewoo', 'Matiz')],
  ['Honda: Accord 1.8L, 2L, 2.2L (RN9YC/RN9YCC)', 'Hyundai: Sonata', 'General Motors: Opel Astra 1.6 / Astra Club (RN9YC/RN9YCC)', 'Ford: Ikon (RN9YC/RN9YCC)', 'Toyota: Qualis - Petrol', 'Daewoo: Cielo, Matiz']),
 ('RN9YCC', None, [F('Honda', 'Accord', '1.8L, 2L, 2.2L (chart: RN9YC/RN9YCC)'), F('Chevrolet (GM)', 'Astra', 'Opel Astra 1.6 / Astra Club (chart: RN9YC/RN9YCC)'), F('Ford', 'Ikon', '(chart: RN9YC/RN9YCC)')],
  ['Honda: Accord 1.8L, 2L, 2.2L (RN9YC/RN9YCC)', 'General Motors: Opel Astra 1.6 / Astra Club (RN9YC/RN9YCC)', 'Ford: Ikon (RN9YC/RN9YCC)']),
 ('RN11YC', None, [F('Honda', 'Accord', '1.6L (chart: RN11YC/RN11YCC)')], ['Honda: Accord 1.6 L (RN11YC/RN11YCC)']),
 ('RN11YCC', None, [F('Honda', 'Accord', '1.6L (chart: RN11YC/RN11YCC)'), F('Toyota', 'Corolla'), F('Toyota', 'Corona'), F('Hindustan Motors', 'Ambassador', '1.5L/1.8L (resistor type)')],
  ['Honda: Accord 1.6 L (RN11YC/RN11YCC)', 'Toyota: Corolla, Corona', 'Hindustan Motors: Ambassador 1.5L/1.8L (Resistor Type)']),
 ('RC10YC', 'CNG', [F('Honda', 'City', '1.3/1.5L, CNG', None, 2008), F('Honda', 'Brio', 'CNG')] + hyundai('CNG'),
  ['Honda: City 1.3/1.5L (upto Sep 2008), Brio - CNG', 'Hyundai: Santro, Accent 1.5/1.6L, Getz, i10-1.1L (w/o Kappa), Elantra, Verna - CNG']),
 ('RC10YC4', 'Copper+', [F('Honda', 'City', '1.3/1.5L, petrol', None, 2008), F('Honda', 'Brio', 'Petrol')] + hyundai('petrol'),
  ['Honda: City 1.3/1.5L (upto Sep 2008), Brio - Petrol', 'Hyundai: Santro, Accent 1.5/1.6L, Getz, i10-1.1L (w/o Kappa), Elantra, Verna - Petrol']),
 ('RER8YC', 'Copper+', [F('Hyundai', 'i20', 'Kappa engine'), F('Hyundai', 'i10', 'Kappa engine')], ['Hyundai: i-20, i-10 Kappa Engine']),
 ('N11YC', 'Copper+', [F('PAL (Fiat group)', '118 NE'), F('Hindustan Motors', 'Ambassador', 'MK II, 3 & 4'), F('Hindustan Motors', 'Contessa'), F('Hindustan Motors', 'Trekker')],
  ['Fiat group: PAL 118 NE', 'Hindustan Motors: Ambassador MK II, 3 & 4, Contessa / Trekker']),
 ('RC8YC4', 'Copper+', [F('Chevrolet (GM)', 'Optra', '1.4L/1.6L'), F('Chevrolet (GM)', 'Aveo', '1.4L/1.6L'), F('Daewoo', 'Nexia')], ['General Motors: GM - Optra, Aveo - 1.4L/1.6L', 'Daewoo: Nexia']),
 ('RN9YC4', 'Copper+', [F('Chevrolet (GM)', 'Spark', '1.2L'), F('Chevrolet (GM)', 'UVA', '1.2L')], ['General Motors: GM - Spark, UVA - 1.2L']),
 ('L92YC', None, [F('Hindustan Motors', 'Ambassador', 'side valve engine')], ['Hindustan Motors: Ambassador (Side Valve Engine) / Ten Landmaster Traveller']),
]
with open('research/r3-champion.jsonl', 'w') as f:
    for code, series, fit, raw in DATA:
        specs = {'plug_code': code, 'engine_type': 'petrol'}
        if series: specs['series'] = series
        o = {'source': 'web-champion-india-r3', 'source_ref': URL + '#p3-5', 'source_type': 'web', 'brand': 'Champion',
             'product_type': 'spark plug', 'name_raw': 'Champion %s spark plug' % code, 'part_number': code, 'alt_part_numbers': [],
             'specs': specs, 'fitment': fit, 'fitment_raw': raw, 'fits_all_cars': False, 'vehicle_segment': 'car', 'description_raw': None,
             'image_urls': [], 'image_files': [], 'confidence': 'medium',
             'notes': 'Champion India OEM-wise application chart (image PDF, read visually). Old/legacy models; 2W, bus and genset rows omitted. Series from the same document product list; no prices captured.'}
        f.write(json.dumps(o, ensure_ascii=False) + '\n')
print(len(DATA))
