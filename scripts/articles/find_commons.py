#!/usr/bin/env python3
"""Search Wikimedia Commons for openly licensed photos (CC0, Public Domain, CC BY, CC BY-SA only).

Usage: python3 -I scripts/articles/find_commons.py "car brake caliper" [--n 10] [--previews DIR]
Prints: n | licence | creator | WxH | file title | 1280px image url | landing page.
With --previews DIR it also saves a small JPEG of each candidate as DIR/<n>.jpg so you can look at
them with the Read tool before choosing. Then save the chosen one with fetch_image.py <url> <slug>.
"""
import argparse, html, io, json, os, re, sys, time, urllib.parse, urllib.request

UA = 'RaghavMotors-car-guides/1.0 (https://raghavmotors-site.shop-raghavmotors.workers.dev/articles)'
OK = re.compile(r'^(cc0|cc[- ]by(-sa)?[- ]?\d|cc[- ]by(-sa)?$|public domain|pd\b|pdm)', re.I)

ap = argparse.ArgumentParser()
ap.add_argument('query'); ap.add_argument('--n', type=int, default=10); ap.add_argument('--previews')
a = ap.parse_args()
q = urllib.parse.urlencode({
    'action': 'query', 'format': 'json', 'generator': 'search', 'gsrnamespace': 6,
    'gsrsearch': a.query + ' filetype:bitmap', 'gsrlimit': a.n * 2,
    'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata', 'iiurlwidth': 1280})
req = urllib.request.Request('https://commons.wikimedia.org/w/api.php?' + q, headers={'User-Agent': UA})
d = json.load(urllib.request.urlopen(req, timeout=30))
pages = sorted(d.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 0))
strip = lambda s: re.sub(r'<[^>]+>', '', html.unescape(s or '')).strip()
k = 0
for p in pages:
    ii = (p.get('imageinfo') or [{}])[0]
    m = ii.get('extmetadata', {})
    lic = strip(m.get('LicenseShortName', {}).get('value'))
    if not OK.match(lic) or 'nc' in lic.lower() or 'nd' in lic.lower().split('-'):
        continue
    if ii.get('width', 0) < 1000:
        continue
    k += 1
    creator = strip(m.get('Artist', {}).get('value'))[:60] or '?'
    url = ii.get('thumburl') or ii.get('url')
    print(' | '.join(str(x) for x in [k, lic, creator, f"{ii.get('width')}x{ii.get('height')}", p['title'], url, ii.get('descriptionurl')]))
    if a.previews:
        os.makedirs(a.previews, exist_ok=True)
        try:
            from PIL import Image
            r = urllib.request.Request(url, headers={'User-Agent': UA})
            im = Image.open(io.BytesIO(urllib.request.urlopen(r, timeout=60).read())).convert('RGB')
            im.thumbnail((600, 600)); im.save(os.path.join(a.previews, f'{k}.jpg'), quality=80)
            time.sleep(1)
        except Exception as e:
            print('   preview failed:', e, file=sys.stderr)
    if k >= a.n:
        break
