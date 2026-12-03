"""Writes public/cat-art/<name>.svg for every drawing in drawings.py. Run: python3 scripts/category-art/build.py"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import svg
from drawings import D

out = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'cat-art')
os.makedirs(out, exist_ok=True)
for name in os.listdir(out):
    if name.endswith('.svg') and name[:-4] not in D:
        os.remove(os.path.join(out, name))
total = 0
for name, fn in D.items():
    s = svg(fn())
    total += len(s)
    with open(os.path.join(out, name + '.svg'), 'w') as fh:
        fh.write(s)
print(f'{len(D)} drawings, {total/1024:.0f} KB total')
