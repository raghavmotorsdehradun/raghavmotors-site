"""Compare browser output (run-uniform.cjs) with the Python pipeline: alpha IoU, method, composite difference, contact sheet.
   python3 analyse.py   (env PARITY=/tmp/claude-0/parity, OUT=<parity>/browser-out)"""
import json, os, numpy as np
from PIL import Image, ImageDraw
P = os.environ.get("PARITY", "/tmp/claude-0/parity"); O = os.environ.get("OUT", P + "/browser-out")
rows = json.load(open(O + "/results.json"))
pyA = {}
for f in os.listdir(P + "/py-alpha"):
    i, m = f[:-4].rsplit("-", 1); pyA[i] = (m, f)
rep = []
for r in rows:
    i = r["id"]; pm, pf = pyA[i]
    bm = {"model": "rembg"}.get(r["method"], r["method"])
    a = np.asarray(Image.open(f"{P}/py-alpha/{pf}").convert("L"), np.float32) / 255
    b = np.frombuffer(open(f"{O}/alpha/{i}-{r['method']}.u8", "rb").read(), np.uint8).reshape(r["h"], r["w"]).astype(np.float32) / 255
    if a.shape != b.shape:
        iou = float("nan")
    else:
        x, y = a > .5, b > .5
        iou = (x & y).sum() / max((x | y).sum(), 1)
    t = np.asarray(Image.open(f"{O}/thumb/{i}.{r['ext']}").convert("RGB"), np.float32)
    c = np.asarray(Image.open(f"{P}/py-composed/{i}.png").convert("RGB"), np.float32)
    mad = np.abs(t - c).mean() if t.shape == c.shape else float("nan")
    rep.append(dict(id=i, py=pm, br=bm, same=pm == bm, iou=iou, mad=mad, shapes=(a.shape, b.shape), full=r["fullBytes"], thumb=r["thumbBytes"]))
    print(f"{i} py={pm:6} br={bm:6} {'OK ' if pm==bm else 'DIFF'} iou={iou:.4f} mad={mad:.2f} full={r['fullBytes']//1000}KB thumb={r['thumbBytes']//1000}KB" + ("" if a.shape == b.shape else f" SHAPE {a.shape} vs {b.shape}"))
ious = np.array([x["iou"] for x in rep]); mads = np.array([x["mad"] for x in rep])
print(f"\nmethod match {sum(x['same'] for x in rep)}/{len(rep)}; IoU mean {np.nanmean(ious):.4f} min {np.nanmin(ious):.4f}; below .93: {[x['id'] for x in rep if x['iou']<.93]}")
print(f"MAD mean {np.nanmean(mads):.2f} max {np.nanmax(mads):.2f}; over 6: {[(x['id'], round(x['mad'],1)) for x in rep if x['mad']>6]}")
fs = np.array([x["full"] for x in rep]); ts = np.array([x["thumb"] for x in rep])
print(f"full bytes mean {fs.mean()/1000:.0f}KB max {fs.max()/1000:.0f}KB; thumb mean {ts.mean()/1000:.0f}KB max {ts.max()/1000:.0f}KB")
# contact sheet: python left, browser right
cell, cols = 300, 3
nrow = (len(rows) + cols - 1) // cols
sheet = Image.new("RGB", (cols * cell * 2 + 8 * cols, nrow * (cell + 14)), (30, 30, 30))
d = ImageDraw.Draw(sheet)
for k, r in enumerate(rows):
    i = r["id"]; cx = (k % cols) * (cell * 2 + 8); cy = (k // cols) * (cell + 14)
    sheet.paste(Image.open(f"{P}/py-composed/{i}.png").convert("RGB").resize((cell, cell), Image.LANCZOS), (cx, cy + 14))
    sheet.paste(Image.open(f"{O}/thumb/{i}.{r['ext']}").convert("RGB").resize((cell, cell), Image.LANCZOS), (cx + cell, cy + 14))
    d.text((cx + 2, cy + 1), f"{i} {rep[k]['py']}/{rep[k]['br']} iou {rep[k]['iou']:.3f} mad {rep[k]['mad']:.1f}", fill=(255, 255, 255))
sheet.save(P + "/browser-vs-python.png"); print("sheet", sheet.size)
