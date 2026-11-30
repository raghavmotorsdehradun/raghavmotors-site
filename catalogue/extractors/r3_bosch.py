"""R3 Bosch India: spark plugs + wiper blades + filters + horns -> research/r3-bosch.jsonl
Run from catalogue/: python3 -I extractors/r3_bosch.py   (PDFs cached in cache/r3-ign/bosch-*.pdf)"""
import json, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))
import r3_bosch_sparkplugs, r3_bosch_wipers, r3_bosch_filters

HORN_SRC = 'https://www.boschaftermarket.com/xrm/media/images/country_specific/in/parts_11/horns/pdf_74/horns_retailer_poster.pdf'
# (series, part, volt, hz, amp, dia_mm, pack, note)  -- Bosch India retailer poster; pairs read from the poster's own columns.
HORNS = [
 ('Europa / FC4 Disc', 'F 002 H50 904-8F8', 12, '300/375', '4.5 A', 140, 'Set', 'older Bosch India horn sheet prints 125 mm diameter for this part'),
 ('Europa / FC4 Disc', 'F 002 H50 909-8F8', 12, '300/375', '4.5 A', 140, 'Set', None),
 ('Europa / FC4 Disc', 'F 002 H50 910-8F8', 12, '300/375', '4.5 A', 140, 'Set', None),
 ('Europa / FC4 Disc', 'F 002 H50 911-8F8', 12, '300/375', '4.5 A', 140, 'Set', None),
 ('Europa / FC4 Disc', '0 986 320 191-8F8', 12, '335/420', '4.8 A', 96, 'Set', None),
 ('Europa / FC4 Disc', 'F 002 H50 941-8F8', 24, '335/420', '3 A', 96, 'Set', '24 V: for 24 V systems only'),
 ('Impact', 'F 002 H50 961-8F8', 12, '360/420', '2.5 A', 90, 'Set', 'poster: replacement of F 002 H10 187-8F8'),
 ('Impact', 'F 002 H50 964-8F8', 12, '360/420', '2.5 A', 90, 'Set', 'poster: replacement of F 002 H10 188-8F8'),
 ('Mini', '0 986 AH0 003-8F8', 12, '450', '2 A', 75, 'Single', None),
 ('Off-Roaders', 'F 002 H10 255-8F8', 12, '420', '3 A', 100, 'Single', None),
 ('Off-Roaders', 'F 002 H10 257-8F8', 12, '350/420', '3 A', 100, 'Set', None),
 ('Sharptone', 'F 002 H50 940-8F8', 12, '430', '2 A', 75, 'Single', None),
 ('Symphony', 'F 002 H10 028-8F8', 12, '420/500', '5 A', 95, 'Set', None),
 ('Scarlet', 'F 002 H50 950-8F8', 24, '420/500', '4 A', 110, 'Set', '24 V: for 24 V systems only'),
 ('Scarlet', 'F 002 H50 953-8F8', 12, '420/500', '5 A', 110, 'Set', None),
]
FANFARE = ('Fanfare EC9C', '6 033 FB1 510-3CT', 12, None, '6 A x 2', 93, 'Set', 'from the older Bosch India horn sheet (frequency not printed there)')
# Moto Horns F 002 H50 958-8F8 (82 mm, 430 Hz, single) are for two-wheelers: not written.

def horns():
    out = []
    for series, pn, v, hz, amp, dia, pack, note in HORNS + [FANFARE]:
        specs = {'series': series, 'voltage': '%d V' % v, 'diameter_mm': str(dia), 'current': amp, 'pack': pack.lower()}
        if hz: specs['tone_hz'] = hz
        out.append({'source': 'web-bosch-india-r3', 'source_ref': HORN_SRC, 'source_type': 'web', 'brand': 'Bosch', 'product_type': 'horn',
                    'name_raw': 'Bosch %s horn %s (%d V, %s)' % (series, pn, v, pack.lower()), 'part_number': pn, 'alt_part_numbers': [], 'specs': specs,
                    'fitment': [], 'fitment_raw': [], 'fits_all_cars': True, 'vehicle_segment': 'car' if v == 12 else 'cv', 'description_raw': None,
                    'image_urls': [], 'image_files': [],
                    'confidence': 'high' if hz else 'medium', 'notes': 'Universal horn (vehicle application shown only as icons on the Bosch sheet). ' + (note or '')})
    return out

def main():
    recs = r3_bosch_sparkplugs.build() + r3_bosch_wipers.build() + r3_bosch_filters.build() + horns()
    with open('research/r3-bosch.jsonl', 'w') as f:
        for r in recs: f.write(json.dumps(r, ensure_ascii=False) + '\n')
    import collections
    print(len(recs), collections.Counter(r['product_type'] for r in recs))
main()
