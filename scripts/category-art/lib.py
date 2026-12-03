"""Shared palette, gradients and shape helpers for the category drawings (public/cat-art/).

Every drawing is a 200x200 transparent SVG lit from the top left, with a soft floor shadow, so it sits
on the dark bands and tiles. Gradients are a small library; each file only carries the ones it uses.
"""
import math
import re

# ---- gradient library: id -> (kind, attrs, stops) ----
# Horizontal "cyl*" gradients shade a vertical cylinder: dark rim, bright highlight left of centre, falloff.
def _cyl(c0, c1, c2, c3, c4):
    return ('linear', 'x1="0" y1="0" x2="1" y2="0"', [(0, c0), (.2, c1), (.36, c2), (.72, c3), (1, c4)])

def _v(*stops):
    n = len(stops) - 1
    return ('linear', 'x1="0" y1="0" x2="0" y2="1"', [(i / n, c) for i, c in enumerate(stops)])

def _h(*stops):
    n = len(stops) - 1
    return ('linear', 'x1="0" y1="0" x2="1" y2="0"', [(i / n, c) for i, c in enumerate(stops)])

def _d(*stops):
    n = len(stops) - 1
    return ('linear', 'x1="0" y1="0" x2="1" y2="1"', [(i / n, c) for i, c in enumerate(stops)])

GRADS = {
    'shadow': ('radial', 'cx=".5" cy=".5" r=".5"', [(0, '#000|.62'), (1, '#000|0')]),
    'cylS': _cyl('#4A4E54', '#C3C7CB', '#F5F6F7', '#8E9298', '#363A3F'),
    'cylC': _cyl('#2E3136', '#9FA4AA', '#FFFFFF', '#6F747A', '#24272B'),     # chrome
    'cylD': _cyl('#0E0F11', '#3C3F44', '#5A5E64', '#24262A', '#0B0C0D'),     # black plastic / rubber
    'cylR': _cyl('#5A0E0B', '#C9332A', '#F2735F', '#A3221B', '#420A08'),     # red
    'cylB': _cyl('#0B1C40', '#2763C4', '#6E9EEC', '#1D4A9C', '#081633'),     # blue
    'cylW': _cyl('#8E9196', '#E9EAE8', '#FFFFFF', '#CFD0CE', '#7E8186'),     # white plastic / ceramic
    'cylY': _cyl('#5E4500', '#E2B21E', '#FFE27D', '#BD8F0E', '#4A3600'),     # yellow
    'cylG': _cyl('#4B3A12', '#C79B3C', '#F4D58A', '#A27A26', '#3A2C0C'),     # gold / brass
    'cylBr': _cyl('#1E1712', '#5B4636', '#7B6350', '#3E3026', '#16110D'),    # brown rubber boot
    'cylP': _cyl('#5C1430', '#D2476F|.92', '#F59AB5|.92', '#B2335A|.92', '#4A0E26'),  # translucent pink
    'cylT': _cyl('#3B2A06', '#A87A14|.95', '#E8C25A|.95', '#8C6410|.95', '#2E2005'),  # amber translucent
    'cylAl': _cyl('#575B60', '#B9BDC1', '#E3E6E8', '#9DA1A6', '#4A4E53'),    # brushed aluminium
    'steel': _v('#EEF0F2', '#A9ADB2', '#5C6066'),
    'steelD': _v('#8E9298', '#4E5257', '#2A2D31'),
    'steelL': _v('#FFFFFF', '#D5D8DB', '#9A9EA3'),
    'iron': _v('#6D6A66', '#46433F', '#262422'),                              # cast iron
    'rubber': _v('#45484D', '#232528', '#141517'),
    'plastic': _v('#3A3D42', '#1E2023', '#111214'),
    'red': _v('#F06A55', '#C9332A', '#7A130E'),
    'blue': _v('#6E9EEC', '#2763C4', '#0F2A5C'),
    'yellow': _v('#FFE27D', '#E2B21E', '#8A6500'),
    'orange': _v('#FFB25E', '#EE7B1C', '#9C4706'),
    'gold': _v('#F6DE96', '#D3A848', '#8F6A1E'),
    'amberOil': _v('#FFD978', '#EBA022', '#9E5C06'),
    'pink': _v('#FF9BBB', '#E2457A', '#8E1A45'),
    'paper': _v('#F7E7BE', '#E1C485', '#B8955A'),
    'paperW': _v('#FFFFFF', '#E3E5E6', '#B9BDC1'),
    'carbon': _v('#5B5F64', '#34373B', '#1C1E21'),
    'friction': _v('#6A5A4C', '#463A30', '#2B231D'),
    'lensRed': _v('#FF7A6C', '#D41E1E', '#6E0708'),
    'lensAmber': _v('#FFD27A', '#F59A1A', '#9A5200'),
    'glassV': _v('#FFFFFF|.85', '#DCE6EE|.35', '#9FB2C2|.25'),
    'sky': _d('#D9E6F0', '#8FA6B8', '#3B4A57'),
    'screen': _d('#123A55', '#0B2234', '#050C12'),
    'fabric': _v('#E3E6E9', '#B3B8BD', '#6F757B'),
    'seat': _v('#3B3D42', '#232528', '#121315'),
    'mat': _v('#2F3135', '#1C1D20', '#0F1012'),
    'liquidBlue': _v('#9FD3FF|.9', '#3F95E0|.85', '#1A5C9C|.9'),
    'wood': _v('#D9A066', '#A86B38', '#6B3F1C'),
    'glowLime': ('radial', 'cx=".5" cy=".5" r=".5"', [(0, '#E4FF6A|.95'), (.35, '#D4F542|.45'), (1, '#D4F542|0')]),
    'glowWhite': ('radial', 'cx=".5" cy=".5" r=".5"', [(0, '#FFFFFF|.95'), (.4, '#E6F0FF|.35'), (1, '#E6F0FF|0')]),
    'glowWarm': ('radial', 'cx=".5" cy=".5" r=".5"', [(0, '#FFF6D8|.95'), (.4, '#FFE7A0|.35'), (1, '#FFE7A0|0')]),
    'glowRed': ('radial', 'cx=".5" cy=".5" r=".5"', [(0, '#FF8A7A|.9'), (.45, '#FF3B2E|.3'), (1, '#FF3B2E|0')]),
    'glowAmber': ('radial', 'cx=".5" cy=".5" r=".5"', [(0, '#FFE2A0|.95'), (.45, '#FFA020|.35'), (1, '#FFA020|0')]),
    'reflector': ('radial', 'cx=".42" cy=".38" r=".62"', [(0, '#FFFFFF'), (.35, '#C9CED4'), (.8, '#5D636A'), (1, '#2A2E33')]),
    'discFace': ('radial', 'cx=".42" cy=".38" r=".7"', [(0, '#E9ECEE'), (.55, '#A3A8AD'), (1, '#5F646A')]),
    'dome': ('radial', 'cx=".38" cy=".34" r=".7"', [(0, '#FFFFFF'), (.4, '#C8CCD0'), (1, '#4C5156')]),
    'cone': ('radial', 'cx=".45" cy=".4" r=".62"', [(0, '#4A4D52'), (.7, '#1E2023'), (1, '#0C0D0E')]),
    'beam': ('linear', 'x1="0" y1="0" x2="1" y2="0"', [(0, '#F4F8FF|.55'), (1, '#F4F8FF|0')]),
}

def _stop(off, col):
    if '|' in col:
        c, o = col.split('|')
        return f'<stop offset="{off:g}" stop-color="{c}" stop-opacity="{o}"/>'
    return f'<stop offset="{off:g}" stop-color="{col}"/>'

def defs_for(body: str) -> str:
    ids = sorted(set(re.findall(r'url\(#([A-Za-z0-9]+)\)', body)))
    out = []
    for i in ids:
        kind, attrs, stops = GRADS[i]
        tag = 'linearGradient' if kind == 'linear' else 'radialGradient'
        out.append(f'<{tag} id="{i}" {attrs}>' + ''.join(_stop(o, c) for o, c in stops) + f'</{tag}>')
    return '<defs>' + ''.join(out) + '</defs>' if out else ''

def svg(body: str) -> str:
    body = body.strip()
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">'
            + defs_for(body) + body + '</svg>\n')

# ---- helpers ----
def f(n):
    return f'{n:.1f}'.rstrip('0').rstrip('.')

def floor(cx=100, cy=182, rx=62, ry=7, o=1):
    return f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="url(#shadow)" opacity="{o}"/>'

def g(content, tx=0, ty=0, s=1, r=0, cx=None, cy=None):
    t = []
    if tx or ty: t.append(f'translate({f(tx)} {f(ty)})')
    if r: t.append(f'rotate({f(r)}{"" if cx is None else f" {f(cx)} {f(cy)}"})')
    if s != 1: t.append(f'scale({s:g})')
    return f'<g transform="{" ".join(t)}">{content}</g>' if t else content

def cyl(x, y, w, h, fill, top=None, ry=None, stroke=None):
    """Vertical cylinder with its top face visible. (x, y) is the top-left of the side at the rim centre line."""
    ry = ry if ry is not None else w * 0.18
    cx = x + w / 2
    st = f' stroke="{stroke}" stroke-width=".8"' if stroke else ''
    side = (f'<path d="M{f(x)} {f(y)} L{f(x)} {f(y+h)} A{f(w/2)} {f(ry)} 0 0 0 {f(x+w)} {f(y+h)} L{f(x+w)} {f(y)} Z" fill="url(#{fill})"{st}/>')
    topf = top or 'steelL'
    tp = f'<ellipse cx="{f(cx)}" cy="{f(y)}" rx="{f(w/2)}" ry="{f(ry)}" fill="url(#{topf})"{st}/>' if top != 'none' else ''
    return side + tp

def hcyl(x, y, w, h, fill, ry=None):
    """Horizontal cylinder (axis along x), end cap on the left visible as an ellipse."""
    rx = ry if ry is not None else h * 0.18
    cy = y + h / 2
    return (f'<g><rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="url(#{fill})" transform="rotate(0)"/>'
            f'<ellipse cx="{f(x+w)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(h/2)}" fill="url(#{fill})"/>'
            f'<ellipse cx="{f(x)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(h/2)}" fill="url(#steelL)"/></g>')

def hexnut(cx, y, w, h, light='#E9EBED', mid='#A6AAAF', dark='#5A5E64'):
    """Front view of a hex nut / hex body: three visible faces."""
    q = w / 4
    return (f'<rect x="{f(cx-w/2)}" y="{f(y)}" width="{f(q)}" height="{f(h)}" fill="{dark}"/>'
            f'<rect x="{f(cx-w/2+q)}" y="{f(y)}" width="{f(2*q)}" height="{f(h)}" fill="{light}"/>'
            f'<rect x="{f(cx+q)}" y="{f(y)}" width="{f(q)}" height="{f(h)}" fill="{mid}"/>'
            f'<rect x="{f(cx-w/2)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="none" stroke="#2A2D31" stroke-width=".6" opacity=".6"/>')

def threads(x, y, w, h, pitch=3.2, col='#3E4247', o=.7, slant=1.2):
    s = []
    yy = y + pitch / 2
    while yy < y + h:
        s.append(f'M{f(x)} {f(yy+slant)} L{f(x+w)} {f(yy-slant)}')
        yy += pitch
    return f'<path d="{" ".join(s)}" stroke="{col}" stroke-width="1.1" opacity="{o}" fill="none"/>'

def hl(x, y, w, h, o=.22, rx=0):
    """Soft vertical highlight strip."""
    return f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" rx="{f(rx)}" fill="#FFFFFF" opacity="{o}"/>'

def ring(cx, cy, rx, ry, w, col, o=1):
    return f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="none" stroke="{col}" stroke-width="{f(w)}" opacity="{o}"/>'

def polar(cx, cy, r, deg):
    a = math.radians(deg)
    return cx + r * math.cos(a), cy + r * math.sin(a)

def coil(cx, top, bottom, rx, ry, turns, col_front, col_back, w=7):
    """Coil spring seen from the side: back half-turns darker, front half-turns bright."""
    back, front = [], []
    n = turns
    step = (bottom - top) / n
    for i in range(n):
        y0 = top + i * step
        # front arc: left -> right going down half a step; back arc: right -> left going down another half
        front.append(f'M{f(cx-rx)} {f(y0)} A{f(rx)} {f(ry)} 0 0 0 {f(cx+rx)} {f(y0+step/2)}')
        back.append(f'M{f(cx+rx)} {f(y0+step/2)} A{f(rx)} {f(ry)} 0 0 0 {f(cx-rx)} {f(y0+step)}')
    return (f'<path d="{" ".join(back)}" stroke="{col_back}" stroke-width="{f(w)}" fill="none" stroke-linecap="round"/>'
            f'<path d="{" ".join(front)}" stroke="{col_front}" stroke-width="{f(w)}" fill="none" stroke-linecap="round"/>'
            f'<path d="{" ".join(front)}" stroke="#FFFFFF" stroke-width="{f(w*.28)}" fill="none" stroke-linecap="round" opacity=".35" transform="translate(-1 -1.6)"/>')
