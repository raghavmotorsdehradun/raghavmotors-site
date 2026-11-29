"""Parse a Valeo flipbook SVG layer into positioned text items. y grows upward (PDF space)."""
import re, html, pathlib, base64, io
CACHE = pathlib.Path(__file__).resolve().parents[1] / "cache" / "valeo" / "svg"
_T = re.compile(r'<svg:text transform="([^"]*)"[^>]*>(.*?)</svg:text>', re.S)
_S = re.compile(r'<svg:tspan([^>]*)>(.*?)</svg:tspan>', re.S)
_FONT_CACHE = {}
def _fonts(svg):
    """{family: (cmap, hmtx, upm)} from the embedded woff/woff2 fonts (needs fonttools; brotli for woff2)"""
    out = {}
    try:
        from fontTools.ttLib import TTFont
    except ImportError:
        return out
    for fam, b64 in re.findall(r'font-family: "([^"]+)";*\s*src: url\(data:font/woff2?;base64,([^)]+)\)', svg):
        try:
            f = TTFont(io.BytesIO(base64.b64decode(b64)))
            out[fam] = (f.getBestCmap() or {}, f['hmtx'].metrics, f['head'].unitsPerEm)
        except Exception:
            pass
    return out
def items(key, page):
    """word-level items: (x_left, y, text, x_right). One item per whitespace-separated token."""
    p = CACHE / key / f"{page:04d}.svg"
    if not p.exists(): return None
    s = p.read_text(encoding="utf-8")
    out = []; fonts = _fonts(s)
    for tr, body in _T.findall(s):
        nums = [float(v) for v in re.findall(r'-?\d+\.?\d*(?:e-?\d+)?', tr.split(')')[0])]
        if tr.startswith('matrix'): a, e, f = nums[0], nums[4], nums[5]
        else: a, e, f = 1.0, nums[0], nums[1]
        chars = []
        for attrs, t in _S.findall(body):
            t = html.unescape(t)
            xs = re.search(r' x="([^"]*)"', attrs); ys = re.search(r' y="([^"]*)"', attrs)
            xs = [float(v) for v in xs.group(1).split()] if xs else []
            ys = [float(v) for v in ys.group(1).split()] if ys else []
            fs = re.search(r'font-size="([\d.]+)', attrs); fs = float(fs.group(1)) if fs else 9
            fam = re.search(r'font-family="([^"]+)', attrs); fam = fam.group(1) if fam else None
            fn = fonts.get(fam)
            for i, ch in enumerate(t):
                x = xs[i] if i < len(xs) else (xs[-1] if xs else 0)
                y = ys[i] if i < len(ys) else (ys[-1] if ys else 0)
                adv = None
                if fn:
                    g = fn[0].get(ord(ch))
                    if g in fn[1]: adv = fn[1][g][0] / fn[2] * fs * a
                chars.append((ch, e + x * a, f - y, fs * a, adv))
        cur = []
        def flush():
            if cur:
                txt = ''.join(c[0] for c in cur)
                out.append((round(cur[0][1], 1), round(cur[0][2], 1), txt, round(cur[-1][1] + (cur[-1][4] or cur[-1][3] * 0.5), 1)))
                cur.clear()
        for c in chars:
            if c[0].isspace() or (cur and (abs(c[2] - cur[-1][2]) > 2 or c[1] < cur[-1][1] - 1 or
                    (c[1] - cur[-1][1] - (cur[-1][4] if cur[-1][4] is not None else 0.5 * cur[-1][3]) > (0.18 if cur[-1][4] is not None else 0.8) * cur[-1][3]))): flush()
            if not c[0].isspace(): cur.append(c)
        flush()
    return out
def rows(its, tol=2.5):
    """group items into rows by y (top to bottom), each row sorted by x"""
    its = sorted(its, key=lambda i: -i[1]); rs = []
    for it in its:
        if rs and abs(rs[-1][0] - it[1]) <= tol: rs[-1][1].append(it)
        else: rs.append([it[1], [it]])
    return [(y, sorted(r)) for y, r in rs]
if __name__ == '__main__':
    import sys
    for y, r in rows(items(sys.argv[1], int(sys.argv[2]))): print(round(y), ' | '.join(f"{x:.0f}:{t}" for x, _, t, _x2 in r))
