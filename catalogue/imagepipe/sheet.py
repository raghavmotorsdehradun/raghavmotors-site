"""Contact sheet for human review: HTML (with before/after) and a PNG overview."""
from __future__ import annotations

import html
from pathlib import Path

from PIL import Image, ImageDraw

from .config import CATALOGUE

ORDER = {"failed": 0, "flagged": 1, "ok": 2}


def write_contact_sheet(manifest: dict, out: Path, cfg) -> None:
    prods = sorted(manifest["products"].values(), key=lambda p: (ORDER[p["status"]], p["key"]))
    cards = []
    for p in prods:
        imgs = "".join(
            f'<figure><img src="{html.escape(im["files"]["400"])}" width="200" height="200" loading="lazy">'
            f'<img class="src" src="../../{html.escape(im["source_thumb"])}" height="200" loading="lazy">'
            f'<figcaption class="{im["status"]}">#{im["n"]} {im["status"]} · {im["method"]} · {im["bytes"]["1200"]//1024} KB'
            f'{" · " + html.escape(im["reason"]) if im["reason"] else ""}</figcaption></figure>'
            for im in p["images"])
        fails = "".join(f'<p class="failed">failed: {html.escape(f["source"])[:90]}: {html.escape(f["reason"])}</p>' for f in p["failed"])
        cards.append(f'<section class="{p["status"]}"><h3>{html.escape(p["key"])} <small>{p["status"]}</small></h3>'
                     f'<p>{html.escape(p.get("name") or "")}</p><div class="row">{imgs}</div>{fails}</section>')
    counts = {s: sum(1 for p in prods if p["status"] == s) for s in ORDER}
    doc = f"""<!doctype html><meta charset="utf-8"><title>Image contact sheet</title>
<style>body{{font:14px system-ui;margin:20px;background:#111;color:#ddd}}section{{display:inline-block;vertical-align:top;margin:8px;padding:10px;border:1px solid #333;border-radius:6px;max-width:560px}}
.flagged{{border-color:#d9a400}}.failed{{border-color:#c0392b}}h3{{margin:0 0 4px;font-family:monospace}}small{{font-weight:normal}}
.row{{display:flex;gap:8px;flex-wrap:wrap}}figure{{margin:0}}img{{background:#ccc;margin-right:4px}}img.src{{background:#fff}}figcaption{{font-size:12px;max-width:420px}}
figcaption.flagged{{color:#f0c040}}p.failed{{color:#e66;font-size:12px}}p{{margin:2px 0}}</style>
<h1>Image review</h1><p>{counts['ok']} ok · {counts['flagged']} flagged · {counts['failed']} failed. Flagged files are in <code>_review/</code>; run <code>python -m imagepipe approve KEY</code> to accept one. Left: result (400 px), right: original.</p>
{''.join(cards)}"""
    (out / "contact-sheet.html").write_text(doc)

    # PNG overview (results only)
    cells = [(p, im) for p in prods for im in p["images"]]
    if not cells:
        return
    cols = min(6, len(cells))
    tile, pad = 240, 8
    rows = (len(cells) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * (tile + pad) + pad, rows * (tile + pad + 14) + pad), (17, 17, 17))
    d = ImageDraw.Draw(sheet)
    for i, (p, im) in enumerate(cells):
        x, y = pad + (i % cols) * (tile + pad), pad + (i // cols) * (tile + pad + 14)
        t = Image.open(out / im["files"]["400"]).resize((tile, tile), Image.LANCZOS)
        sheet.paste(t, (x, y))
        col = (255, 200, 60) if im["status"] == "flagged" else (170, 170, 170)
        d.text((x, y + tile + 1), f'{p["key"][:30]} {im["status"]}', fill=col)
    sheet.save(out / "contact-sheet.png")
