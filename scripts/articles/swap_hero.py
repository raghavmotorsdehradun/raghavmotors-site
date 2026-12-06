#!/usr/bin/env python3
"""Give a guide whose hero is one of our drawings a real photo at the top, and move the drawing into the body.

Usage: python3 -I scripts/articles/swap_hero.py <slug> <image-url> --credit "Name" --license "CC BY-SA 4.0" \
         --source "https://commons.wikimedia.org/wiki/File:..." --alt "What the photo shows" [--focus 0.5]
Steps: renames public/articles/img/<slug>-{1200,800,400}.webp to <slug>-art-*.webp, downloads the photo
with fetch_image.py as the new <slug>-*.webp, rewrites the hero block, and inserts the drawing as a
captioned figure just before the second "## " heading of the body. Refuses if the hero is not a drawing.
"""
import argparse, os, re, subprocess, sys
ap = argparse.ArgumentParser()
ap.add_argument('slug'); ap.add_argument('url')
ap.add_argument('--credit', required=True); ap.add_argument('--license', required=True)
ap.add_argument('--source', required=True); ap.add_argument('--alt', required=True)
ap.add_argument('--focus', default='0.5')
a = ap.parse_args()
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
md = os.path.join(root, 'src', 'content', 'articles', a.slug + '.md')
img = os.path.join(root, 'public', 'articles', 'img')
s = open(md).read()
m = re.search(r'^hero:\n((?:  .*\n)+)', s, re.M)
if not m or 'credit: "Raghav Motors"' not in m.group(1):
    sys.exit('hero is not one of our drawings; nothing done')
old_alt = re.search(r'  alt: "(.*)"', m.group(1)).group(1)
for w in (1200, 800, 400):
    os.replace(os.path.join(img, f'{a.slug}-{w}.webp'), os.path.join(img, f'{a.slug}-art-{w}.webp'))
r = subprocess.run([sys.executable, '-I', os.path.join(root, 'scripts', 'articles', 'fetch_image.py'), a.url, a.slug, '--focus', a.focus], capture_output=True, text=True)
if r.returncode:
    for w in (1200, 800, 400):
        os.replace(os.path.join(img, f'{a.slug}-art-{w}.webp'), os.path.join(img, f'{a.slug}-{w}.webp'))
    sys.exit('download failed, drawing restored: ' + (r.stderr or r.stdout).strip()[-300:])
q = lambda v: v.replace('"', "'")
hero = (f'hero:\n  src: /articles/img/{a.slug}-1200.webp\n  alt: "{q(a.alt)}"\n  credit: "{q(a.credit)}"\n'
        f'  license: "{a.license}"\n  sourceUrl: "{a.source}"\n')
s = s[:m.start()] + hero + s[m.end():]
fm_end = s.index('\n---', 4) + 4
body = s[fm_end:]
fig = f'![{q(old_alt)}](/articles/img/{a.slug}-art-800.webp "Illustration: Raghav Motors")\n\n'
heads = [x.start() for x in re.finditer(r'^## ', body, re.M)]
pos = heads[1] if len(heads) > 1 else (heads[0] if heads else len(body))
body = body[:pos] + fig + body[pos:]
open(md, 'w').write(s[:fm_end] + body)
print('ok', a.slug, r.stdout.strip())
