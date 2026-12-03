#!/usr/bin/env python3
"""Search Openverse for openly licensed photos (CC0, Public Domain Mark, CC BY, CC BY-SA only).

Usage: python3 -I scripts/articles/find_image.py "brake disc car" [--n 8]
Prints candidates: id | licence | creator | size | title | image url | landing page.
Pexels photos (https://www.pexels.com/license/) are also allowed if you have a direct photo URL.
"""
import json, sys, urllib.parse, urllib.request, argparse

ap = argparse.ArgumentParser()
ap.add_argument('query')
ap.add_argument('--n', type=int, default=8)
a = ap.parse_args()
q = urllib.parse.urlencode({'q': a.query, 'page_size': a.n, 'license': 'cc0,pdm,by,by-sa', 'mature': 'false'})
req = urllib.request.Request(f'https://api.openverse.org/v1/images/?{q}', headers={'User-Agent': 'RaghavMotors-articles/1.0'})
d = json.load(urllib.request.urlopen(req, timeout=30))
for r in d.get('results', []):
    print(' | '.join(str(x) for x in [r['id'], (r['license'] + ' ' + (r.get('license_version') or '')).strip(), r.get('creator') or '?',
        f"{r.get('width')}x{r.get('height')}", r.get('title'), r['url'], r.get('foreign_landing_url')]))
