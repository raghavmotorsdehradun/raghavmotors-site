#!/usr/bin/env python3
"""Download one openly licensed photo and save it as article WebP images.

Usage: python3 -I scripts/articles/fetch_image.py <image-url> <name> [--focus 0.5]
Writes public/articles/img/<name>-1200.webp, -800.webp, -400.webp, cropped to 3:2 (focus = vertical
crop centre 0..1, default 0.5). <name> is the article slug, or <slug>-2 for a second in-body image.
Refuses images narrower than 900 px. Prints the web path to put in frontmatter.
"""
import io, sys, os, argparse, urllib.request
from PIL import Image, ImageOps

ap = argparse.ArgumentParser()
ap.add_argument('url'); ap.add_argument('name'); ap.add_argument('--focus', type=float, default=0.5)
a = ap.parse_args()
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'articles', 'img')
req = urllib.request.Request(a.url, headers={'User-Agent': 'RaghavMotors-car-guides/1.0 (https://raghavmotors-site.shop-raghavmotors.workers.dev/articles)'})
im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read()))
im = ImageOps.exif_transpose(im).convert('RGB')
w, h = im.size
if w < 900:
    sys.exit(f'too small: {w}x{h}, pick a bigger image')
tw, th = w, round(w * 2 / 3)
if th > h:
    th = h; tw = round(h * 3 / 2)
left = (w - tw) // 2
top = max(0, min(h - th, round(a.focus * h - th / 2)))
im = im.crop((left, top, left + tw, top + th))
for size in (1200, 800, 400):
    out = im if im.width <= size else im.resize((size, round(size * 2 / 3)), Image.LANCZOS)
    out.save(os.path.join(root, f'{a.name}-{size}.webp'), 'WEBP', quality=78, method=6)
print(f'/articles/img/{a.name}-1200.webp  (source {w}x{h})')
