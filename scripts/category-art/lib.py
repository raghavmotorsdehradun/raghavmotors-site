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
    'copper': _v('#E2A27A', '#B26B45', '#5E3220'),                          # muted copper
    'cylCu': _cyl('#3E2012', '#A5623D', '#DDA07C', '#8A4E2F', '#2E170C'),
    'paintR': _d('#C4574A', '#8E2A22', '#4A100C'),                           # oxide red paint
    'paintB': _d('#6C86A8', '#33496A', '#141F33'),                           # muted deep blue paint
    'paintS': _d('#F3F4F5', '#B9BEC3', '#6A7077'),                           # silver paint
    'glassT': _d('#CFE4E6|.55', '#8FB8BE|.45', '#3E6670|.55'),               # lightly tinted glass
    'sheen': _d('#FFFFFF|.30', '#FFFFFF|.06', '#FFFFFF|0'),
    'cone2': ('radial', 'cx=".5" cy=".5" r=".5"', [(0, '#050607'), (.55, '#15171A'), (1, '#3A3D42')]),
    'shadow': ('radial', 'cx=".5" cy=".5" r=".5"', [(0, '#000|.62'), (1, '#000|0')]),
    'cylS': ('linear', 'x1="0" y1="0" x2="1" y2="0"', [(0, '#3A3E43'), (.12, '#9A9FA5'), (.26, '#E8EAEC'), (.34, '#FAFBFB'), (.46, '#A7ACB2'), (.62, '#C4C8CC'), (.8, '#6E737A'), (1, '#2E3236')]),
    'cylC': ('linear', 'x1="0" y1="0" x2="1" y2="0"', [(0, '#1E2124'), (.15, '#8A9096'), (.28, '#FFFFFF'), (.36, '#5A6066'), (.55, '#D9DCDF'), (.75, '#4A4F55'), (1, '#1A1C1F')]),     # chrome
    'cylD': ('linear', 'x1="0" y1="0" x2="1" y2="0"', [(0, '#08090A'), (.18, '#2E3135'), (.3, '#5C6066'), (.4, '#33363A'), (.7, '#1C1E21'), (.88, '#2A2C30'), (1, '#070808')]),     # black plastic / rubber
    'cylR': _cyl('#3E0D0A', '#9E2F27', '#C9665A', '#7E2219', '#2E0907'),     # red
    'cylB': _cyl('#0A1630', '#22508F', '#5F86BC', '#1A3E72', '#071126'),     # blue
    'cylW': _cyl('#8E9196', '#E9EAE8', '#FFFFFF', '#CFD0CE', '#7E8186'),     # white plastic / ceramic
    'cylY': _cyl('#3F3108', '#B08A26', '#DCC176', '#8C6C1A', '#2F2406'),     # yellow
    'cylG': _cyl('#4B3A12', '#C79B3C', '#F4D58A', '#A27A26', '#3A2C0C'),     # gold / brass
    'cylBr': _cyl('#1E1712', '#5B4636', '#7B6350', '#3E3026', '#16110D'),    # brown rubber boot
    'cylP': _cyl('#4A1428', '#A9405F|.92', '#D58CA3|.92', '#8E2E4C|.92', '#3A0E20'),  # translucent pink
    'cylT': _cyl('#3B2A06', '#A87A14|.95', '#E8C25A|.95', '#8C6410|.95', '#2E2005'),  # amber translucent
    'cylAl': _cyl('#575B60', '#B9BDC1', '#E3E6E8', '#9DA1A6', '#4A4E53'),    # brushed aluminium
    'steel': _v('#F1F2F3', '#C2C6CA', '#8C9197', '#B4B8BD', '#5E636A', '#3E4247'),
    'steelD': _v('#9AA0A6', '#5E636A', '#3E4247', '#565B61', '#25282C'),
    'steelL': _v('#FFFFFF', '#D5D8DB', '#9A9EA3'),
    'iron': _v('#6D6A66', '#46433F', '#262422'),                              # cast iron
    'rubber': _v('#45484D', '#232528', '#141517'),
    'plastic': _v('#3A3D42', '#1E2023', '#111214'),
    'red': _v('#C8584C', '#9A2C24', '#4E0F0B'),
    'blue': _v('#5F86BC', '#22508F', '#0C1E3D'),
    'yellow': _v('#DCC176', '#B08A26', '#5E4710'),
    'orange': _v('#D99A5A', '#B5621F', '#6B3508'),
    'gold': _v('#F6DE96', '#D3A848', '#8F6A1E'),
    'amberOil': _v('#FFD978', '#EBA022', '#9E5C06'),
    'pink': _v('#D98AA2', '#B04468', '#6A1A38'),
    'paper': _v('#E8D8B0', '#CBAE76', '#9C7D4A'),
    'paperW': _v('#FFFFFF', '#E3E5E6', '#B9BDC1'),
    'carbon': _v('#5B5F64', '#34373B', '#1C1E21'),
    'friction': _v('#6A5A4C', '#463A30', '#2B231D'),
    'lensRed': _v('#E0685C', '#A8191A', '#4E0607'),
    'lensAmber': _v('#F2C277', '#D48420', '#7A4304'),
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
    'discFace': ('linear', 'x1="0" y1="0" x2="1" y2="1"', [(0, '#D8DBDE'), (.3, '#9EA3A9'), (.48, '#E6E8EA'), (.62, '#8D9298'), (.85, '#B3B7BC'), (1, '#5A5F65')]),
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

# The "real" pass over every drawing: a soft bevel lit from the top left (specular light on the blurred
# silhouette), ambient occlusion along the lower-right edges, and a fine material grain. It turns flat
# vector fills into lit, slightly textured surfaces. Rendered once per image by the browser.
REAL = (
    '<filter id="real" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">'
    '<feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="b"/>'
    '<feSpecularLighting in="b" surfaceScale="2.4" specularConstant=".62" specularExponent="22" lighting-color="#FFFFFF" result="s">'
    '<feDistantLight azimuth="225" elevation="42"/></feSpecularLighting>'
    '<feComposite in="s" in2="SourceAlpha" operator="in" result="spec"/>'
    '<feGaussianBlur in="SourceAlpha" stdDeviation="3" result="b2"/>'
    '<feOffset in="b2" dx="-3" dy="-4" result="o"/>'
    '<feComposite in="SourceAlpha" in2="o" operator="out" result="edge"/>'
    '<feFlood flood-color="#000" flood-opacity=".42"/>'
    '<feComposite in2="edge" operator="in" result="ao"/>'
    '<feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="7" result="n"/>'
    '<feColorMatrix in="n" type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 .07" result="n2"/>'
    '<feComposite in="n2" in2="SourceAlpha" operator="in" result="grain"/>'
    '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="ao"/><feMergeNode in="grain"/></feMerge>'
    '<feBlend in2="spec" mode="screen" result="lit"/>'
    '<feComposite in="lit" in2="SourceAlpha" operator="in"/>'
    '</filter>'
)

def svg(body: str) -> str:
    body = body.strip()
    # floor shadows stay outside the filter; everything else is lit
    shadows = ''.join(re.findall(r'<ellipse[^>]*fill="url\(#shadow\)"[^>]*/>', body))
    rest = re.sub(r'<ellipse[^>]*fill="url\(#shadow\)"[^>]*/>', '', body)
    d = defs_for(body)
    d = (d[:-7] if d else '<defs>') + REAL + '</defs>'
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">'
            + d + shadows + '<g filter="url(#real)">' + rest + '</g></svg>\n')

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
