"""R3 Hella disc horns (Hella global product sheet, Jan 2026; adds the parts the earlier parse skipped) -> research/r3-hella.jsonl
Source: https://www.hella.com/forvia-us/assets/documents/BI_Disc_Horns_2026.pdf pages 2, 3, 6 (read with pdfplumber, pairs checked by eye).
Universal horns; the sheet is not India-specific. Motorcycle horns (S70M) skipped. Existing 15 parts from pages 4-5 are in research/hella.jsonl."""
import json
SRC = 'https://www.hella.com/forvia-us/assets/documents/BI_Disc_Horns_2026.pdf'
# (series, part, volt, watts, hz, pieces, diameter_cm, note, page, confidence)
H = [
 ('S77 Classic disc horn', '012588151', 12, '2 x 42 W', '360/430', 'set of 2', '7.7', None, 2, 'high'),
 ('S77 Classic disc horn', '012588351', 12, '1 x 42 W', '430', 'single (high tone)', '7.7', 'blister pack', 2, 'high'),
 ('S77 Classic disc horn', '011225881', 12, '2 x 42 W', '350/420', 'set of 2', '7.7', 'specific connector for Toyota', 2, 'high'),
 ('S77 Classic disc horn', '011225891', 12, '2 x 42 W', '350/420', 'set of 2', '7.7', 'specific connector for Honda', 2, 'high'),
 ('S92 Strong tone disc horn', '011225871', 12, '2 x 60 W', '335/435', 'set of 2', '9.2', None, 3, 'high'),
 ('S92 Strong tone disc horn', '002768821', 24, '2 x 72 W', '335/435', 'set of 2', '9.2', None, 3, 'high'),
 ('S92 Strong tone disc horn', '012588071', 12, '1 x 60 W', '435', 'single (high tone)', '9.2', 'blister pack', 3, 'high'),
 ('S92 Strong tone disc horn', '012588141', 12, '1 x 60 W', '335', 'single (low tone)', '9.2', 'blister pack', 3, 'high'),
 ('S98 Rich tone disc horn', '012588341', 12, '2 x 54 W', '335/400', 'set of 2', '9.8', None, 3, 'medium'),
 ('S98 Rich tone disc horn', '012588291', 12, '1 x 54 W', '400', 'single (low tone as printed)', '9.8', 'sheet prints "Low Tone" with 400 Hz', 3, 'medium'),
 (None, '006958901', 12, '1 x 66 W', '400', 'single (high tone)', '9.7', 'silver', 6, 'medium'),
 (None, '002952811', 12, '1 x 66 W', '335', 'single (low tone)', '9.7', 'sheet lists 002952811 / 002952861 as the silver and black low-tone horn; which is which is not clear', 6, 'medium'),
 (None, '002952861', 12, '1 x 66 W', '335', 'single (low tone)', '9.7', 'sheet lists 002952811 / 002952861 as the silver and black low-tone horn; which is which is not clear', 6, 'medium'),
 (None, '004811042', 12, '2 x 72 W', '310/380', 'set of 2', '13', None, 6, 'high'),
 (None, '004811001', 12, '1 x 72 W', '310', 'single (low tone)', '13', None, 6, 'high'),
 (None, '004811011', 12, '1 x 72 W', '380', 'single (high tone)', '13', None, 6, 'high'),
 (None, '004811132', 24, '2 x 84 W', '310/380', 'set of 2', '13', None, 6, 'high'),
 (None, '004811021', 24, '1 x 84 W', '310', 'single (low tone)', '13', None, 6, 'high'),
 (None, '004811031', 24, '1 x 84 W', '380', 'single (high tone)', '13', None, 6, 'high'),
]
with open('research/r3-hella.jsonl', 'w') as f:
    for series, pn, v, w, hz, pcs, dia, note, page, conf in H:
        specs = {'voltage': '%d V' % v, 'power': w, 'frequency_hz': hz, 'horn_type': 'disc horn', 'pieces': pcs, 'diameter_cm': dia}
        if series: specs['series'] = series
        fit = []
        if 'Toyota' in (note or ''): fit = [{'make': 'Toyota', 'model': None, 'year_from': None, 'year_to': None, 'note': 'horn with Toyota-specific connector'}]
        if 'Honda' in (note or ''): fit = [{'make': 'Honda', 'model': None, 'year_from': None, 'year_to': None, 'note': 'horn with Honda-specific connector'}]
        o = {'source': 'web-hella-horns-r3', 'source_ref': SRC + '#p%d' % page, 'source_type': 'web', 'brand': 'Hella', 'product_type': 'horn',
             'name_raw': 'Hella disc horn %s (%d V, %s, %s Hz)' % (pn, v, pcs, hz), 'part_number': pn, 'alt_part_numbers': [], 'specs': specs, 'fitment': fit,
             'fitment_raw': [note] if (note and fit) else [], 'fits_all_cars': not fit, 'vehicle_segment': 'car' if v == 12 else 'cv', 'description_raw': None,
             'image_urls': [], 'image_files': [], 'confidence': conf,
             'notes': 'Hella disc horn product sheet (global, not India specific). Universal. %s' % (note or '')}
        f.write(json.dumps(o, ensure_ascii=False) + '\n')
print(len(H))
