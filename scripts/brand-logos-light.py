#!/usr/bin/env python3
# Usage: python3 scripts/brand-logos-light.py public/brands /tmp/out   (then copy the files listed in
# LIGHT_TWINS in src/content/brands.ts into public/brands/light/; Champion is left out on purpose)
# Light-theme versions of brand logos: off-white lettering that sits on transparency (swapped from the
# brands' black for the dark site) goes back to near-black. White inside a coloured panel stays.
import sys, os
from PIL import Image
from collections import deque
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
INK = (17, 17, 18)
def is_light(p): return p[3] > 0 and min(p[0], p[1], p[2]) > 170 and max(p[0],p[1],p[2]) - min(p[0],p[1],p[2]) < 40
for f in sorted(os.listdir(src)):
    if not f.endswith('.webp'): continue
    im = Image.open(os.path.join(src, f)).convert('RGBA'); W, H = im.size; px = im.load()
    seen = [[False]*W for _ in range(H)]; changed = 0; total = 0
    for y in range(H):
        for x in range(W):
            if seen[y][x] or not is_light(px[x, y]): continue
            comp = []; touches = 0; border = 0
            q = deque([(x, y)]); seen[y][x] = True
            while q:
                cx, cy = q.popleft(); comp.append((cx, cy))
                for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    nx, ny = cx+dx, cy+dy
                    if not (0 <= nx < W and 0 <= ny < H): touches += 1; continue
                    p = px[nx, ny]
                    if is_light(p):
                        if not seen[ny][nx]: seen[ny][nx] = True; q.append((nx, ny))
                    else:
                        border += 1
                        if p[3] < 100: touches += 1
            total += len(comp)
            if border and touches / border > 0.5:
                for cx, cy in comp:
                    r, g, b, a = px[cx, cy]
                    px[cx, cy] = (*INK, a)
                changed += len(comp)
    if changed > 0.02 * max(total, 1) and changed > 50:
        im.save(os.path.join(out, f), 'WEBP', lossless=True, quality=100, method=6)
        print(f, changed)
