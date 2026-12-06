"""One function per drawing. Each returns SVG body markup in a 200x200 box (see lib.py)."""
import math
from lib import *

D = {}
def drawing(name):
    def wrap(fn):
        D[name] = fn
        return fn
    return wrap

# =====================================================================================
# Engine oil and fluids
# =====================================================================================
@drawing('engine-oil')
def engine_oil():
    return (floor(100, 182, 58)
        # handle arch
        + '<path d="M62 74 L66 50 Q68 40 78 40 L94 40 Q102 40 102 50 L102 74" fill="none" stroke="#1C1D20" stroke-width="13" stroke-linejoin="round"/>'
        + '<path d="M62 74 L66 50 Q68 40 78 40 L94 40 Q102 40 102 50 L102 74" fill="none" stroke="#4A4D52" stroke-width="3" opacity=".6" transform="translate(-2 -2)"/>'
        # neck and cap
        + '<rect x="114" y="46" width="24" height="22" fill="url(#cylD)"/>'
        + '<rect x="110" y="30" width="32" height="20" rx="3" fill="url(#cylG)"/>'
        + '<path d="M114 32v16M119 32v16M124 32v16M129 32v16M134 32v16M139 32v16" stroke="#6B5016" stroke-width="1" opacity=".6"/>'
        # body
        + '<path d="M54 74 Q54 64 64 64 L140 64 Q150 64 150 74 L150 172 Q150 180 142 180 L62 180 Q54 180 54 172 Z" fill="url(#cylD)"/>'
        + hl(62, 68, 7, 108, .1, 3)
        # oil level window
        + '<rect x="140" y="76" width="6" height="96" rx="3" fill="#0A0A0B"/>'
        + '<rect x="140" y="104" width="6" height="68" rx="3" fill="url(#amberOil)"/>'
        # label
        + '<rect x="64" y="92" width="72" height="66" rx="3" fill="url(#gold)"/>'
        + '<rect x="64" y="92" width="72" height="14" rx="3" fill="#141416"/>'
        + '<text x="100" y="138" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="19" fill="#141416" letter-spacing="-.5">5W-30</text>'
        + '<rect x="72" y="146" width="56" height="3" fill="#141416" opacity=".5"/>'
        + hl(64, 92, 72, 4, .25))

@drawing('coolant')
def coolant():
    return (floor(100, 182, 46)
        + '<path d="M70 70 Q70 58 82 54 L88 52 L88 40 L112 40 L112 52 L118 54 Q130 58 130 70 L130 172 Q130 180 122 180 L78 180 Q70 180 70 172 Z" fill="url(#cylP)"/>'
        # liquid line and empty head space
        + '<path d="M70 70 Q70 58 82 54 L88 52 L88 40 L112 40 L112 52 L118 54 Q130 58 130 70 L130 84 L70 84 Z" fill="#FFFFFF" opacity=".28"/>'
        + '<rect x="70" y="84" width="60" height="2" fill="#FFD3E0" opacity=".8"/>'
        + '<rect x="84" y="26" width="32" height="18" rx="3" fill="url(#cylW)"/>'
        + '<path d="M88 28v14M93 28v14M98 28v14M103 28v14M108 28v14M113 28v14" stroke="#9A9DA1" stroke-width="1"/>'
        # label
        + '<rect x="76" y="108" width="48" height="52" rx="2" fill="url(#cylW)"/>'
        + '<rect x="76" y="118" width="48" height="10" fill="#C2275C"/>'
        + '<path d="M100 136 v18 M92 140 l16 10 M108 140 l-16 10" stroke="#C2275C" stroke-width="2.4" stroke-linecap="round"/>'
        + hl(78, 60, 6, 112, .3, 3))

@drawing('brake-fluid')
def brake_fluid():
    return (floor(100, 182, 44)
        + '<path d="M66 108 Q66 92 84 88 L88 86 L112 86 L116 88 Q134 92 134 108 L134 174 Q134 180 128 180 L72 180 Q66 180 66 174 Z" fill="url(#cylW)"/>'
        + '<rect x="84" y="62" width="32" height="28" rx="3" fill="url(#cylY)"/>'
        + '<path d="M88 64v24M93 64v24M98 64v24M103 64v24M108 64v24M113 64v24" stroke="#8A6A00" stroke-width="1" opacity=".55"/>'
        + '<rect x="66" y="118" width="68" height="44" fill="#1E4FA8"/>'
        + '<rect x="66" y="118" width="68" height="44" fill="url(#cylB)" opacity=".7"/>'
        + '<text x="100" y="146" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="16" fill="#FFFFFF">DOT 4</text>'
        + '<rect x="66" y="152" width="68" height="3" fill="#F2C230"/>')

@drawing('gear-oil')
def gear_oil():
    return (floor(100, 182, 46)
        # nozzle cap
        + '<path d="M94 20 L106 20 L110 58 L90 58 Z" fill="url(#cylD)"/>'
        + '<rect x="97" y="14" width="6" height="8" rx="2" fill="#2A2C30"/>'
        + '<rect x="86" y="56" width="28" height="12" rx="2" fill="url(#cylD)"/>'
        # bottle
        + '<path d="M70 92 Q70 74 90 68 L110 68 Q130 74 130 92 L130 172 Q130 180 122 180 L78 180 Q70 180 70 172 Z" fill="url(#cylR)"/>'
        + '<rect x="70" y="112" width="60" height="50" fill="url(#cylS)"/>'
        + '<text x="100" y="135" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="13" fill="#5A0E0B">GEAR</text>'
        + '<text x="100" y="152" text-anchor="middle" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="13" fill="#1A1B1E">80W-90</text>'
        + hl(80, 76, 5, 100, .2, 2))

@drawing('additives')
def additives():
    return (floor(100, 182, 40)
        # aerosol can
        + '<rect x="91" y="30" width="18" height="12" rx="2" fill="url(#cylD)"/>'
        + '<rect x="96" y="24" width="8" height="8" rx="1" fill="#2A2C30"/>'
        + '<path d="M74 60 Q74 44 100 40 Q126 44 126 60 Z" fill="url(#cylC)"/>'
        + '<rect x="74" y="58" width="52" height="116" fill="url(#cylB)"/>'
        + '<path d="M74 172 A26 6 0 0 0 126 172 L126 176 A26 6 0 0 1 74 176 Z" fill="url(#cylC)"/>'
        + '<rect x="74" y="58" width="52" height="5" fill="url(#cylC)"/>'
        + '<rect x="74" y="100" width="52" height="34" fill="url(#cylW)"/>'
        + '<path d="M82 112 h36 M82 120 h24" stroke="#1D4A9C" stroke-width="3"/>'
        + '<rect x="74" y="140" width="52" height="4" fill="#F2C230"/>')

@drawing('engine-oil-fluids')
def engine_oil_fluids():
    return (engine_oil_scene())

def engine_oil_scene():
    # oil jug with a gold pour, brake fluid bottle in front
    jug = engine_oil().replace(floor(100, 182, 58), '')
    bottle = brake_fluid().replace(floor(100, 182, 44), '')
    return (floor(96, 182, 72)
        + g(jug, -14, 6, .88)
        + g(bottle, 112, 74, .58))

# =====================================================================================
# Filters
# =====================================================================================
def pleats_panel(A, B, C, Dp, n, light, dark, frame, thick=14, frame_col='#1C1D20'):
    """Isometric panel filter: top face A-B-C-D with pleats running from AB to DC, edge thickness down."""
    out = []
    # side faces (front-left D-C and front-right... ) visible: D->C edge and C->B edge
    Ax, Ay = A; Bx, By = B; Cx, Cy = C; Dx, Dy = Dp
    out.append(f'<path d="M{f(Dx)} {f(Dy)} L{f(Cx)} {f(Cy)} L{f(Cx)} {f(Cy+thick)} L{f(Dx)} {f(Dy+thick)} Z" fill="{frame_col}"/>')
    out.append(f'<path d="M{f(Cx)} {f(Cy)} L{f(Bx)} {f(By)} L{f(Bx)} {f(By+thick)} L{f(Cx)} {f(Cy+thick)} Z" fill="#0E0F10"/>')
    out.append(f'<path d="M{f(Ax)} {f(Ay)} L{f(Dx)} {f(Dy)} L{f(Dx)} {f(Dy+thick)} L{f(Ax)} {f(Ay+thick)} Z" fill="#2A2C30"/>')
    out.append(f'<path d="M{f(Ax)} {f(Ay)} L{f(Bx)} {f(By)} L{f(Cx)} {f(Cy)} L{f(Dx)} {f(Dy)} Z" fill="{frame}"/>')
    # inner area inset
    def lerp(p, q, t): return (p[0] + (q[0]-p[0])*t, p[1] + (q[1]-p[1])*t)
    i = 0.07
    a = lerp(lerp(A, B, i), lerp(Dp, C, i), i); b = lerp(lerp(A, B, 1-i), lerp(Dp, C, 1-i), i)
    c = lerp(lerp(A, B, 1-i), lerp(Dp, C, 1-i), 1-i); d = lerp(lerp(A, B, i), lerp(Dp, C, i), 1-i)
    for k in range(n):
        t0, t1, tm = k / n, (k + 1) / n, (k + .5) / n
        p0 = lerp(a, b, t0); p1 = lerp(a, b, t1); pm = lerp(a, b, tm)
        q0 = lerp(d, c, t0); q1 = lerp(d, c, t1); qm = lerp(d, c, tm)
        out.append(f'<path d="M{f(p0[0])} {f(p0[1])} L{f(pm[0])} {f(pm[1])} L{f(qm[0])} {f(qm[1])} L{f(q0[0])} {f(q0[1])} Z" fill="{light}"/>')
        out.append(f'<path d="M{f(pm[0])} {f(pm[1])} L{f(p1[0])} {f(p1[1])} L{f(q1[0])} {f(q1[1])} L{f(qm[0])} {f(qm[1])} Z" fill="{dark}"/>')
    return ''.join(out)

@drawing('air-filter')
def air_filter():
    return (floor(100, 170, 80, 9)
        + pleats_panel((22, 104), (112, 58), (180, 92), (90, 140), 15, '#F6E2B0', '#C9A462', '#2A2C30', 16)
        + '<path d="M22 104 L112 58 L180 92" fill="none" stroke="#5A5E64" stroke-width="1.2" opacity=".7"/>')

@drawing('cabin-filter')
def cabin_filter():
    # standing up, charcoal pleats in a white frame, seen slightly from the side
    out = [floor(100, 182, 66, 7)]
    out.append('<path d="M46 40 L150 26 L150 172 L46 178 Z" fill="url(#cylW)"/>')
    out.append('<path d="M150 26 L160 32 L160 170 L150 172 Z" fill="#9FA3A8"/>')
    n = 12
    for k in range(n):
        x0 = 54 + k * (88 / n); x1 = x0 + 88 / n; xm = (x0 + x1) / 2
        ty0 = 46 - (x0 - 46) * 0.135; ty1 = 46 - (x1 - 46) * 0.135; tym = (ty0 + ty1) / 2
        by0 = 170 - (x0 - 46) * 0.055; by1 = 170 - (x1 - 46) * 0.055; bym = (by0 + by1) / 2
        out.append(f'<path d="M{f(x0)} {f(ty0)} L{f(xm)} {f(tym)} L{f(xm)} {f(bym)} L{f(x0)} {f(by0)} Z" fill="#5A5E63"/>')
        out.append(f'<path d="M{f(xm)} {f(tym)} L{f(x1)} {f(ty1)} L{f(x1)} {f(by1)} L{f(xm)} {f(bym)} Z" fill="#26282B"/>')
    out.append('<path d="M46 40 L150 26 L150 172 L46 178 Z" fill="none" stroke="#FFFFFF" stroke-width="1" opacity=".4"/>')
    out.append('<rect x="52" y="100" width="10" height="4" fill="#E9EAE8" opacity=".9"/>')
    return ''.join(out)

@drawing('oil-filter')
def oil_filter():
    out = [floor(100, 180, 52)]
    out.append(cyl(62, 62, 76, 108, 'cylB', 'none', 14))
    # wrench flutes near the closed end (bottom)
    for k in range(9):
        x = 66 + k * 8.4
        out.append(f'<rect x="{f(x)}" y="146" width="3" height="24" fill="#0B1C40" opacity=".55"/>')
    out.append('<path d="M62 170 A38 14 0 0 0 138 170 L138 174 A38 14 0 0 1 62 174 Z" fill="#081633"/>')
    # seam band
    out.append('<rect x="62" y="62" width="76" height="10" fill="url(#cylS)"/>')
    # base plate on top
    out.append('<ellipse cx="100" cy="62" rx="38" ry="14" fill="url(#steel)"/>')
    out.append(ring(100, 62, 31, 11, 5, '#141517'))
    out.append(ring(100, 61, 31, 11, 1.2, '#4A4D52', .8))
    for a in range(0, 360, 45):
        x, y = polar(100, 62, 19, a)
        out.append(f'<ellipse cx="{f(x)}" cy="{f(y*1 if False else 62 + (y-62)*0.37)}" rx="3" ry="1.3" fill="#2A2D31"/>')
    out.append('<ellipse cx="100" cy="62" rx="9" ry="3.6" fill="#1A1B1E"/>')
    out.append('<ellipse cx="100" cy="62" rx="9" ry="3.6" fill="none" stroke="#9A9EA3" stroke-width="1" stroke-dasharray="2 1.4"/>')
    out.append(hl(72, 74, 6, 90, .18))
    out.append('<text x="100" y="118" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="12" fill="#FFFFFF" opacity=".9">OIL</text>')
    return ''.join(out)

@drawing('fuel-filter')
def fuel_filter():
    body = (
        '<rect x="-48" y="-22" width="96" height="44" rx="6" fill="url(#steel)"/>'
        '<rect x="-48" y="-22" width="96" height="44" rx="6" fill="url(#cylAl)" opacity="0" />'
        '<rect x="-48" y="-22" width="8" height="44" rx="3" fill="#7A7E84"/>'
        '<rect x="40" y="-22" width="8" height="44" rx="3" fill="#7A7E84"/>'
        '<path d="M-48 -22 h96" stroke="#FFFFFF" stroke-width="3" opacity=".5"/>'
        '<rect x="-60" y="-7" width="14" height="14" fill="url(#steelD)"/>'
        '<rect x="-80" y="-5" width="22" height="10" rx="2" fill="url(#steel)"/>'
        '<path d="M-76 -5 v10 M-70 -5 v10" stroke="#5C6066" stroke-width="1.6"/>'
        '<rect x="46" y="-7" width="14" height="14" fill="url(#steelD)"/>'
        '<rect x="58" y="-5" width="22" height="10" rx="2" fill="url(#steel)"/>'
        '<path d="M70 -5 v10 M76 -5 v10" stroke="#5C6066" stroke-width="1.6"/>'
        '<rect x="-24" y="-12" width="48" height="24" fill="#C9332A"/>'
        '<path d="M-14 0 h22 M2 -6 l8 6 l-8 6" stroke="#FFFFFF" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    )
    # shade the round body with vertical light: use a horizontal-axis cylinder look via a second overlay
    shade = '<rect x="-48" y="-22" width="96" height="44" rx="6" fill="#000" opacity=".0"/>'
    return floor(100, 160, 70, 8) + g(body + shade, 100, 104, 1, -18)

@drawing('cng-filter')
def cng_filter():
    # inline CNG filter: anodised aluminium canister with brass high-pressure fittings and a filter bowl below
    out = [floor(100, 178, 60, 8)]
    # brass inlet / outlet on the head, left and right
    for x0, x1 in ((26, 56), (144, 174)):
        out.append(f'<rect x="{x0}" y="56" width="{x1-x0}" height="16" rx="2" fill="url(#gold)"/>')
        out.append(threads(x0 + 2, 58, x1 - x0 - 4, 12, 3.4, '#6E5418', .55))
    out.append(hexnut(41, 52, 14, 24, '#F2D48A', '#C9A04A', '#7A5C1E'))
    out.append(hexnut(159, 52, 14, 24, '#F2D48A', '#C9A04A', '#7A5C1E'))
    # square machined head
    out.append('<rect x="54" y="40" width="92" height="48" rx="5" fill="url(#steelL)"/>')
    out.append('<rect x="54" y="40" width="92" height="7" rx="3" fill="#F4F5F6" opacity=".55"/>')
    out.append('<rect x="54" y="82" width="92" height="6" fill="#55595F" opacity=".55"/>')
    out.append('<circle cx="66" cy="52" r="3" fill="#2E3135"/><circle cx="134" cy="52" r="3" fill="#2E3135"/>')
    # filter bowl (anodised blue-grey aluminium)
    out.append(cyl(66, 88, 68, 74, 'cylAl', 'none', 11))
    out.append('<rect x="66" y="88" width="68" height="8" fill="#3E4247" opacity=".55"/>')
    for k in range(7):
        y = 104 + k * 7
        out.append(f'<path d="M66 {y} H134" stroke="#2E3135" stroke-width="1" opacity=".22"/>')
    # drain screw at the bottom
    out.append('<path d="M92 170 h16 v8 h-16 z" fill="url(#steelD)"/>')
    # label band with lime accent
    out.append('<rect x="72" y="116" width="56" height="22" rx="2" fill="#141517" opacity=".9"/>')
    out.append('<rect x="72" y="116" width="4" height="22" fill="#D4F542"/>')
    out.append('<text x="103" y="132" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="12" fill="#FFFFFF" opacity=".92">CNG</text>')
    out.append(hl(72, 96, 6, 62, .2))
    return ''.join(out)

@drawing('other-filters')
def other_filters():
    # round air filter element seen from above: polyurethane rings with radial pleats
    out = [floor(100, 176, 72, 8)]
    out.append('<path d="M30 92 L30 140 A70 26 0 0 0 170 140 L170 92 Z" fill="#E0BE7C"/>')
    for k in range(40):
        a = 0 + k * 4.5
        x = 100 - 70 * math.cos(math.radians(a))
        if 30 < x < 170:
            y = 140 + 26 * math.sin(math.radians(a))
            out.append(f'<path d="M{f(x)} {f(y-48)} V{f(y-4)}" stroke="#9A7838" stroke-width="1.6" opacity=".7"/>')
    out.append('<path d="M30 132 L30 140 A70 26 0 0 0 170 140 L170 132 A70 26 0 0 1 30 132 Z" fill="#B5621F"/>')
    out.append('<ellipse cx="100" cy="92" rx="70" ry="26" fill="#C0702A"/>')
    out.append('<ellipse cx="100" cy="92" rx="70" ry="26" fill="none" stroke="#FFB25E" stroke-width="1.5" opacity=".7"/>')
    out.append('<ellipse cx="100" cy="92" rx="42" ry="15" fill="#3A2F22"/>')
    out.append('<ellipse cx="100" cy="96" rx="36" ry="12" fill="#B58E4E"/>')
    for a in range(0, 360, 9):
        x0, y0 = 100 + 36 * math.cos(math.radians(a)), 96 + 12 * math.sin(math.radians(a))
        x1, y1 = 100 + 26 * math.cos(math.radians(a)), 100 + 8 * math.sin(math.radians(a))
        out.append(f'<path d="M{f(x0)} {f(y0)} L{f(x1)} {f(y1)}" stroke="#7A5C28" stroke-width="1.2"/>')
    out.append('<ellipse cx="100" cy="101" rx="24" ry="7" fill="#1B160F"/>')
    return ''.join(out)

@drawing('filters')
def filters():
    panel = air_filter().replace(floor(100, 170, 80, 9), '')
    can = oil_filter().replace(floor(100, 180, 52), '')
    return floor(104, 182, 80, 8) + g(panel, -6, -10, .95) + g(can, 70, 70, .6)

# =====================================================================================
# Brakes
# =====================================================================================
def disc(cx, cy, r, vented=True, drilled=True, hat='#2A2C30'):
    out = []
    out.append(f'<circle cx="{f(cx+5)}" cy="{f(cy+3)}" r="{f(r)}" fill="#3A3D42"/>')  # thickness
    if vented:
        for a in range(0, 360, 12):
            x, y = polar(cx + 5, cy + 3, r - 1, a)
            if -40 < a < 140 or a > 320:
                out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="1.6" fill="#141517"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="url(#discFace)"/>')
    for rr, o in [(r * (.56 + k * .022), .12 + (k % 3) * .06) for k in range(20)]:
        out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(rr)}" fill="none" stroke="#FFFFFF" stroke-width=".6" opacity="{o}"/>')
    if drilled:
        for ring_r in (r * .66, r * .8):
            for a in range(0, 360, 30):
                x, y = polar(cx, cy, ring_r, a + (15 if ring_r > r * .7 else 0))
                out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.035)}" fill="#1E2023"/>')
    hr = r * .5
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(hr)}" fill="{hat}"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(hr)}" fill="url(#iron)" opacity=".9"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(hr*.94)}" fill="none" stroke="#9A9EA3" stroke-width="1" opacity=".5"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(hr*.42)}" fill="#0E0F10"/>')
    for a in range(-90, 270, 72):
        x, y = polar(cx, cy, hr * .7, a)
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.05)}" fill="#0E0F10"/>')
        out.append(f'<circle cx="{f(x-.6)}" cy="{f(y-.6)}" r="{f(r*.05)}" fill="none" stroke="#7A7E84" stroke-width=".6"/>')
    # sheen
    out.append(f'<path d="M{f(cx-r*.85)} {f(cy-r*.35)} A{f(r)} {f(r)} 0 0 1 {f(cx-r*.2)} {f(cy-r*.97)}" stroke="#FFFFFF" stroke-width="{f(r*.08)}" fill="none" opacity=".35" stroke-linecap="round"/>')
    return ''.join(out)

@drawing('brake-disc')
def brake_disc():
    return floor(100, 184, 66, 7) + disc(98, 98, 78)

def caliper_shape(cx, cy, r0, r1, a0, a1):
    p = []
    x0, y0 = polar(cx, cy, r1, a0); x1, y1 = polar(cx, cy, r1, a1)
    x2, y2 = polar(cx, cy, r0, a1); x3, y3 = polar(cx, cy, r0, a0)
    return (f'M{f(x0)} {f(y0)} A{f(r1)} {f(r1)} 0 0 1 {f(x1)} {f(y1)} '
            f'L{f(x2)} {f(y2)} A{f(r0)} {f(r0)} 0 0 0 {f(x3)} {f(y3)} Z')

def caliper(cx, cy, r0, r1, a0, a1):
    d = caliper_shape(cx, cy, r0, r1, a0, a1)
    d2 = caliper_shape(cx, cy, r0 + 4, r1 - 4, a0 + 4, a1 - 4)
    am = (a0 + a1) / 2
    bx, by = polar(cx, cy, (r0 + r1) / 2, a0 + 9)
    bx2, by2 = polar(cx, cy, (r0 + r1) / 2, a1 - 9)
    nx, ny = polar(cx, cy, r1 - 3, am + 12)
    tx, ty = polar(cx, cy, (r0 + r1) / 2 + 1, am)
    return (f'<path d="{d}" fill="#3A0907" transform="translate(3 4)"/>'
        f'<path d="{d}" fill="url(#red)"/>'
        f'<path d="{d2}" fill="none" stroke="#FF8D7A" stroke-width="1.4" opacity=".55"/>'
        f'<circle cx="{f(bx)}" cy="{f(by)}" r="4" fill="url(#steel)"/><circle cx="{f(bx2)}" cy="{f(by2)}" r="4" fill="url(#steel)"/>'
        f'<circle cx="{f(nx)}" cy="{f(ny)}" r="3" fill="#C9CCD0"/><circle cx="{f(nx)}" cy="{f(ny)}" r="1.2" fill="#3A3D42"/>'
        f'<path d="M{f(tx-14)} {f(ty)} h28" stroke="#E8D9D6" stroke-width="2" opacity=".45" stroke-linecap="round" transform="rotate({f(am+90)} {f(tx)} {f(ty)})"/>')

@drawing('brakes')
def brakes():
    return floor(100, 184, 70, 7) + disc(96, 100, 74) + caliper(96, 100, 52, 82, -78, 2)

@drawing('brake-calipers')
def brake_calipers():
    body = 'M28 112 Q28 72 70 66 L130 66 Q172 72 172 112 L164 138 Q150 130 100 128 Q50 130 36 138 Z'
    return (floor(100, 170, 76, 8)
        # mounting bracket behind
        + '<path d="M44 122 L156 122 L166 150 Q100 140 34 150 Z" fill="url(#steelD)"/>'
        + '<circle cx="48" cy="140" r="5" fill="#0E0F10"/><circle cx="152" cy="140" r="5" fill="#0E0F10"/>'
        + f'<path d="{body}" fill="#3A0907" transform="translate(3 5)"/>'
        + f'<path d="{body}" fill="url(#red)"/>'
        # piston lobes
        + '<ellipse cx="74" cy="98" rx="30" ry="22" fill="url(#cylR)" opacity=".55"/>'
        + '<ellipse cx="126" cy="98" rx="30" ry="22" fill="url(#cylR)" opacity=".55"/>'
        + '<path d="M40 86 Q60 70 100 70 Q140 70 160 86" stroke="#FF9A88" stroke-width="2.4" fill="none" opacity=".7" stroke-linecap="round"/>'
        + '<path d="M72 106 h56" stroke="#E8D9D6" stroke-width="3.4" stroke-linecap="round" opacity=".55"/>'
        # bridge bolts and bleed nipple
        + '<circle cx="42" cy="108" r="6" fill="url(#steel)"/><circle cx="42" cy="108" r="2.4" fill="#3A3D42"/>'
        + '<circle cx="158" cy="108" r="6" fill="url(#steel)"/><circle cx="158" cy="108" r="2.4" fill="#3A3D42"/>'
        + '<rect x="134" y="52" width="8" height="16" fill="url(#cylS)"/><rect x="131" y="46" width="14" height="8" rx="2" fill="#1A1B1E"/>'
        + f'<path d="{body}" fill="none" stroke="#2A0504" stroke-width="1" opacity=".6"/>')

@drawing('brake-pads')
def brake_pads():
    def pad(dx, dy, shade=1):
        return (g(
            '<path d="M18 86 Q100 58 182 86 L176 128 Q100 108 24 128 Z" fill="url(#steelD)"/>'
            '<circle cx="28" cy="98" r="5" fill="#141517"/><circle cx="172" cy="98" r="5" fill="#141517"/>'
            '<path d="M32 92 Q100 70 168 92 L162 124 Q100 106 38 124 Z" fill="url(#friction)"/>'
            '<path d="M100 76 L100 116" stroke="#1A1612" stroke-width="2.4"/>'
            '<path d="M36 94 Q100 74 164 94" stroke="#8A7663" stroke-width="1" fill="none" opacity=".7"/>'
            '<path d="M24 128 Q100 108 176 128 L176 134 Q100 114 24 134 Z" fill="#2A2D31"/>', dx, dy))
    clip = '<path d="M150 136 q10 10 2 22" stroke="url(#cylS)" stroke-width="3" fill="none"/>'
    return floor(100, 176, 76, 7) + pad(6, -26) + pad(-4, 18)

@drawing('brake-drum')
def brake_drum():
    out = [floor(100, 180, 70, 8)]
    out.append('<path d="M30 80 L30 132 A70 30 0 0 0 170 132 L170 80 Z" fill="url(#iron)"/>')
    for k in range(10):
        x = 38 + k * 14
        out.append(f'<path d="M{f(x)} {f(92)} V{f(130 + 26*math.sin(math.radians(180*(x-30)/140)))}" stroke="#2A2826" stroke-width="3" opacity=".6"/>')
    out.append('<ellipse cx="100" cy="80" rx="70" ry="30" fill="url(#steel)"/>')
    out.append('<ellipse cx="100" cy="80" rx="62" ry="26" fill="none" stroke="#FFFFFF" stroke-width=".8" opacity=".5"/>')
    out.append('<ellipse cx="100" cy="80" rx="30" ry="13" fill="url(#steelD)"/>')
    out.append('<ellipse cx="100" cy="80" rx="12" ry="5" fill="#0E0F10"/>')
    for a in range(0, 360, 90):
        x, y = polar(100, 80, 21, a + 45)
        out.append(f'<ellipse cx="{f(x)}" cy="{f(80+(y-80)*.43)}" rx="3.4" ry="1.6" fill="#0E0F10"/>')
    out.append('<path d="M34 72 A70 30 0 0 1 96 50" stroke="#FFFFFF" stroke-width="3" fill="none" opacity=".4" stroke-linecap="round"/>')
    return ''.join(out)

def arc_band(cx, cy, r0, r1, a0, a1, fill):
    x0, y0 = polar(cx, cy, r1, a0); x1, y1 = polar(cx, cy, r1, a1)
    x2, y2 = polar(cx, cy, r0, a1); x3, y3 = polar(cx, cy, r0, a0)
    return (f'<path d="M{f(x0)} {f(y0)} A{f(r1)} {f(r1)} 0 0 1 {f(x1)} {f(y1)} L{f(x2)} {f(y2)} '
            f'A{f(r0)} {f(r0)} 0 0 0 {f(x3)} {f(y3)} Z" fill="{fill}"/>')

@drawing('brake-shoes')
def brake_shoes():
    out = [floor(100, 184, 72, 7)]
    for a0, a1 in ((112, 248), (-68, 68)):
        out.append(f'<g transform="translate(3 5)">{arc_band(100, 98, 50, 76, a0, a1, "#08090A")}</g>')
        out.append(arc_band(100, 98, 64, 76, a0, a1, 'url(#friction)'))
        out.append(arc_band(100, 98, 58, 64, a0 - 4, a1 + 4, 'url(#steel)'))
        out.append(arc_band(100, 98, 40, 58, a0 + 8, a1 - 8, 'url(#steelD)'))
        for a in range(a0 + 22, a1 - 10, 34):
            x, y = polar(100, 98, 70, a)
            out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="2" fill="#1A1612"/>')
    # return springs across the top and bottom
    for y in (46, 150):
        out.append(''.join(f'<ellipse cx="{f(70 + k*5)}" cy="{y}" rx="2.6" ry="6" fill="none" stroke="#A8372B" stroke-width="2.2"/>' for k in range(13)))
    out.append('<path d="M66 46 L72 46 M128 46 L134 46 M66 150 L72 150 M128 150 L134 150" stroke="#A8372B" stroke-width="2.4"/>')
    # adjuster
    out.append('<rect x="70" y="128" width="60" height="8" rx="3" fill="url(#steel)"/>' + threads(84, 128, 32, 8, 2.4))
    return ''.join(out)

@drawing('brake-hoses')
def brake_hoses():
    path = 'M40 150 C70 150 70 60 110 70 S150 110 166 50'
    braid = ''.join(f'<path d="{path}" stroke="#1A1B1E" stroke-width="16" fill="none" stroke-linecap="round"/>' for _ in range(1))
    return (floor(100, 182, 68, 7)
        + braid
        + f'<path d="{path}" stroke="#C3C7CB" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="2 2"/>'
        + f'<path d="{path}" stroke="#FFFFFF" stroke-width="2.4" fill="none" opacity=".45" transform="translate(-1.5 -2)"/>'
        # banjo fitting
        + '<circle cx="34" cy="150" r="13" fill="url(#steel)"/><circle cx="34" cy="150" r="5" fill="#1A1B1E"/>'
        + '<rect x="40" y="144" width="14" height="12" fill="url(#steelD)"/>'
        # hex fitting at the far end
        + g(hexnut(0, -10, 16, 20) + '<rect x="-5" y="-26" width="10" height="16" fill="url(#cylS)"/>' + threads(-5, -26, 10, 16, 2.6), 166, 52, 1, 30))

# =====================================================================================
# Batteries
# =====================================================================================
@drawing('battery')
def battery():
    out = [floor(100, 182, 78, 8)]
    # isometric box: top face, front, right
    out.append('<path d="M22 84 L122 64 L180 82 L80 104 Z" fill="url(#steelD)"/>')
    out.append('<path d="M22 84 L80 104 L80 172 L22 150 Z" fill="#1F2124"/>')
    out.append('<path d="M80 104 L180 82 L180 150 L80 172 Z" fill="url(#plastic)"/>')
    out.append('<path d="M80 104 L180 82 L180 92 L80 114 Z" fill="#3A3D42"/>')
    # label band
    out.append('<path d="M80 124 L180 102 L180 132 L80 154 Z" fill="#E9EAE8"/>')
    out.append('<path d="M80 124 L180 102 L180 108 L80 130 Z" fill="#9FB83A"/>')
    out.append('<text x="0" y="0" font-family="Arial, sans-serif" font-weight="700" font-size="15" fill="#141416" transform="matrix(1 -.22 0 1 92 150)">12V</text>')
    out.append('<text x="0" y="0" font-family="Arial, sans-serif" font-weight="700" font-size="9" fill="#55585C" transform="matrix(1 -.22 0 1 128 142)">65Ah</text>')
    # terminals
    for (x, y, col) in ((52, 82, '#C9332A'), (140, 72, '#1A1B1E')):
        out.append(cyl(x - 9, y - 10, 18, 10, 'cylS', 'steelL', 4))
        out.append(f'<path d="M{f(x-11)} {f(y-12)} Q{f(x)} {f(y-24)} {f(x+11)} {f(y-12)} L{f(x+11)} {f(y-6)} Q{f(x)} {f(y+0)} {f(x-11)} {f(y-6)} Z" fill="{col}"/>')
    out.append('<text x="47" y="69" font-family="Arial" font-weight="700" font-size="11" fill="#FFFFFF">+</text>')
    # charge eye
    out.append('<ellipse cx="96" cy="84" rx="6" ry="3" fill="#1A1B1E"/><ellipse cx="96" cy="84" rx="3.4" ry="1.7" fill="#4FB04B"/>')
    out.append('<path d="M22 84 L122 64" stroke="#FFFFFF" stroke-width="1.2" opacity=".35"/>')
    return ''.join(out)

# =====================================================================================
# Suspension and steering
# =====================================================================================
def strut_body(cx, top, bottom, w=22):
    return (f'<rect x="{f(cx-4)}" y="{f(top)}" width="8" height="{f(bottom-top)}" fill="url(#cylC)"/>')

@drawing('strut-spring')
def strut_spring():
    out = [floor(100, 186, 50, 6)]
    # top mount
    out.append(cyl(70, 22, 60, 12, 'cylD', 'rubber', 9))
    out.append('<rect x="96" y="12" width="8" height="12" fill="url(#cylS)"/>')
    # rod
    out.append('<rect x="96" y="30" width="8" height="50" fill="url(#cylC)"/>')
    # spring seat
    out.append('<ellipse cx="100" cy="38" rx="40" ry="9" fill="url(#steelD)"/>')
    # body
    out.append('<rect x="86" y="78" width="28" height="84" fill="url(#cylD)"/>')
    out.append('<ellipse cx="100" cy="132" rx="38" ry="8" fill="url(#steelD)"/>')
    out.append(coil(100, 42, 128, 36, 10, 5, '#A8372B', '#4E120C', 8))
    # knuckle bracket
    out.append('<path d="M84 160 L116 160 L120 186 L80 186 Z" fill="url(#steelD)"/>')
    out.append('<circle cx="92" cy="174" r="4" fill="#0E0F10"/><circle cx="108" cy="174" r="4" fill="#0E0F10"/>')
    return ''.join(out)

@drawing('struts')
def struts():
    out = [floor(100, 186, 46, 6)]
    out.append('<rect x="96" y="14" width="8" height="66" fill="url(#cylC)"/>')
    out.append(threads(96, 14, 8, 12, 2.2))
    out.append(cyl(82, 78, 36, 72, 'cylD', 'steelD', 6))
    out.append('<ellipse cx="100" cy="104" rx="34" ry="8" fill="url(#steelD)"/>')
    out.append('<ellipse cx="100" cy="102" rx="34" ry="8" fill="url(#steel)"/>')
    out.append('<path d="M76 140 L124 140 L130 182 L70 182 Z" fill="url(#steel)"/>')
    out.append('<path d="M76 140 L124 140 L130 182 L70 182 Z" fill="#000" opacity=".25"/>')
    out.append('<circle cx="88" cy="164" r="5" fill="#0E0F10"/><circle cx="112" cy="164" r="5" fill="#0E0F10"/>')
    out.append('<rect x="120" y="116" width="18" height="8" fill="url(#steelD)"/>')
    out.append(hl(88, 112, 4, 34, .15))
    return ''.join(out)

@drawing('shock-absorbers')
def shock_absorbers():
    body = (
        '<circle cx="0" cy="-78" r="11" fill="url(#steelD)"/><circle cx="0" cy="-78" r="6" fill="#1A1B1E"/><ellipse cx="0" cy="-78" rx="6" ry="6" fill="none" stroke="#3A3D42" stroke-width="3"/>'
        '<rect x="-4" y="-70" width="8" height="40" fill="url(#cylC)"/>'
        # ribbed dust boot
        + ''.join(f'<rect x="-13" y="{-50 + k*5}" width="26" height="4" rx="2" fill="url(#cylD)"/>' for k in range(6))
        + '<rect x="-15" y="-20" width="30" height="86" rx="3" fill="url(#cylY)"/>'
        '<rect x="-15" y="-20" width="30" height="5" fill="url(#cylS)"/>'
        '<rect x="-15" y="18" width="30" height="16" fill="url(#cylD)"/>'
        '<circle cx="0" cy="78" r="11" fill="url(#steelD)"/><circle cx="0" cy="78" r="6" fill="#1A1B1E"/>'
        '<rect x="-6" y="64" width="12" height="8" fill="url(#steelD)"/>'
    )
    return floor(100, 184, 50, 6) + g(body, 100, 96, 1, 24)

@drawing('bushes')
def bushes():
    def bush(cx, cy, r, l):
        rx = r * .42
        return (f'<path d="M{f(cx)} {f(cy-r)} L{f(cx+l)} {f(cy-r)} A{f(rx)} {f(r)} 0 0 1 {f(cx+l)} {f(cy+r)} L{f(cx)} {f(cy+r)} Z" fill="url(#steelD)"/>'
                f'<path d="M{f(cx)} {f(cy-r)} L{f(cx+l)} {f(cy-r)}" stroke="#FFFFFF" stroke-width="1.6" opacity=".4"/>'
                f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(r)}" fill="url(#steel)"/>'
                f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx*.86)}" ry="{f(r*.86)}" fill="url(#rubber)"/>'
                f'<path d="M{f(cx)} {f(cy-r*.86)} A{f(rx*.86)} {f(r*.86)} 0 0 0 {f(cx)} {f(cy+r*.86)}" fill="none" stroke="#5A5E63" stroke-width="1" opacity=".6"/>'
                f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx*.36)}" ry="{f(r*.36)}" fill="url(#steelL)"/>'
                f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx*.2)}" ry="{f(r*.2)}" fill="#0E0F10"/>')
    return floor(104, 176, 72, 7) + bush(112, 72, 30, 40) + bush(52, 122, 40, 52)

@drawing('mounts')
def mounts():
    out = [floor(100, 182, 74, 7)]
    # base plate (iso)
    out.append('<path d="M24 150 L100 128 L176 150 L100 172 Z" fill="url(#steel)"/>')
    out.append('<path d="M24 150 L100 172 L100 178 L24 156 Z" fill="#4E5257"/><path d="M100 172 L176 150 L176 156 L100 178 Z" fill="#33363A"/>')
    for (x, y) in ((46, 150), (154, 150)):
        out.append(f'<ellipse cx="{x}" cy="{y}" rx="7" ry="3.4" fill="#1A1B1E"/>')
        out.append(hexnut(x, y - 12, 12, 9))
    # rubber block
    out.append('<path d="M64 146 L64 96 A36 12 0 0 1 136 96 L136 146 A36 12 0 0 1 64 146 Z" fill="url(#cylD)"/>')
    out.append('<ellipse cx="100" cy="96" rx="36" ry="12" fill="url(#rubber)"/>')
    # top bracket and stud
    out.append('<path d="M70 92 L100 82 L130 92 L100 102 Z" fill="url(#steel)"/>')
    out.append('<rect x="95" y="46" width="10" height="44" fill="url(#cylS)"/>')
    out.append(threads(95, 46, 10, 34, 2.6))
    return ''.join(out)

@drawing('tie-rod-ends')
def tie_rod_ends():
    return (floor(100, 184, 76, 7)
        # threaded shaft
        + '<rect x="14" y="88" width="94" height="16" fill="url(#steel)"/>'
        + ''.join(f'<path d="M{14 + k*4} 88 l2 16" stroke="#4E5257" stroke-width="1.1" opacity=".8"/>' for k in range(16))
        + '<rect x="78" y="84" width="10" height="24" fill="url(#steelD)"/>'
        + hexnut(82, 84, 14, 24, '#C9CCD0', '#8A8E93', '#4E5257').replace('y="84"', 'y="84"')
        # forged arm and eye
        + '<path d="M100 84 L136 78 Q172 74 176 104 Q178 128 150 130 Q132 130 126 112 L100 110 Z" fill="#141517" transform="translate(3 4)"/>'
        + '<path d="M100 84 L136 78 Q172 74 176 104 Q178 128 150 130 Q132 130 126 112 L100 110 Z" fill="url(#iron)"/>'
        + '<path d="M104 86 L136 81 Q166 78 172 98" stroke="#A9ADB2" stroke-width="2" fill="none" opacity=".7"/>'
        + '<ellipse cx="152" cy="104" rx="16" ry="10" fill="url(#steelD)"/>'
        + '<circle cx="152" cy="102" r="4" fill="#C3C7CB"/>'
        # boot, stud, castle nut
        + '<path d="M136 124 Q152 116 168 124 L164 140 Q152 146 140 140 Z" fill="url(#cylD)"/>'
        + '<path d="M146 140 L158 140 L156 168 L148 168 Z" fill="url(#cylS)"/>'
        + threads(148, 154, 8, 14, 2.4)
        + hexnut(152, 166, 18, 9))

@drawing('control-arms')
def control_arms():
    out = [floor(100, 182, 76, 7)]
    out.append('<path d="M30 70 L60 60 L150 128 L172 150 L140 160 L118 140 L44 98 Z" fill="#141517"/>')
    out.append('<path d="M30 66 L58 56 L150 124 L170 146 L138 156 L116 136 L42 94 Z" fill="url(#steelD)"/>')
    out.append('<path d="M30 66 L58 56 L150 124" stroke="#9A9EA3" stroke-width="1.6" fill="none" opacity=".7"/>')
    out.append('<path d="M60 100 L132 52 L150 64 L82 116 Z" fill="url(#steelD)"/>')
    out.append('<path d="M60 100 L132 52" stroke="#9A9EA3" stroke-width="1.4" opacity=".6"/>')
    # bushes
    for (x, y, r) in ((40, 76, 15), (140, 56, 13)):
        out.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#steel)"/><circle cx="{x}" cy="{y}" r="{r*.72:.1f}" fill="url(#rubber)"/><circle cx="{x}" cy="{y}" r="{r*.32:.1f}" fill="url(#steelL)"/><circle cx="{x}" cy="{y}" r="{r*.16:.1f}" fill="#0E0F10"/>')
    # ball joint
    out.append('<ellipse cx="156" cy="146" rx="18" ry="8" fill="url(#steelD)"/>')
    out.append('<path d="M144 144 Q156 124 168 144 Z" fill="url(#rubber)"/>')
    out.append('<path d="M152 128 L160 128 L158 112 L154 112 Z" fill="url(#cylS)"/>')
    return ''.join(out)

@drawing('ball-joints')
def ball_joints():
    out = [floor(100, 182, 60, 7)]
    # flange (triangle with 3 holes), iso
    out.append('<path d="M44 150 Q40 138 52 134 L148 134 Q160 138 156 150 L110 172 Q100 176 90 172 Z" fill="url(#steel)"/>')
    out.append('<path d="M44 150 L90 172 Q100 176 110 172 L156 150 L156 156 L110 178 Q100 182 90 178 L44 156 Z" fill="#3E4247"/>')
    for (x, y) in ((56, 142), (144, 142), (100, 164)):
        out.append(f'<ellipse cx="{x}" cy="{y}" rx="6" ry="3" fill="#1A1B1E"/>')
    # housing
    out.append(cyl(72, 120, 56, 24, 'cylS', 'steelL', 10))
    # boot
    out.append('<path d="M74 120 Q70 84 100 78 Q130 84 126 120 Z" fill="url(#cylD)"/>')
    out.append('<path d="M80 104 Q100 98 120 104" stroke="#55585D" stroke-width="1.4" fill="none"/>')
    out.append('<path d="M84 92 Q100 87 116 92" stroke="#55585D" stroke-width="1.4" fill="none"/>')
    # stud
    out.append('<path d="M92 80 L108 80 L104 40 L96 40 Z" fill="url(#cylS)"/>')
    out.append(threads(96, 24, 8, 18, 2.4))
    out.append('<rect x="96" y="24" width="8" height="18" fill="url(#cylS)" opacity=".6"/>')
    out.append(hexnut(100, 40, 18, 9))
    return ''.join(out)

@drawing('stabiliser-links')
def stabiliser_links():
    def end(x, y, flip):
        s = -1 if flip else 1
        return (f'<circle cx="{x}" cy="{y}" r="14" fill="url(#steelD)"/>'
                f'<path d="M{x-11} {y} Q{x} {y+s*18} {x+11} {y} Z" fill="url(#rubber)"/>'
                f'<rect x="{x-4}" y="{y + (8 if s>0 else -30)}" width="8" height="22" fill="url(#cylS)"/>'
                + threads(x - 4, y + (14 if s > 0 else -30), 8, 14, 2.4)
                + hexnut(x, y + (18 if s > 0 else -22), 16, 6))
    return (floor(100, 182, 72, 7)
        + '<path d="M42 140 L158 62" stroke="#141517" stroke-width="12" stroke-linecap="round"/>'
        + '<path d="M42 140 L158 62" stroke="url(#steelD)" stroke-width="9" stroke-linecap="round"/>'
        + '<path d="M44 135 L156 58" stroke="#C3C7CB" stroke-width="2" opacity=".6"/>'
        + end(42, 140, False) + end(158, 62, True))

@drawing('top-mounts')
def top_mounts():
    out = [floor(100, 178, 70, 8)]
    out.append('<path d="M30 112 L30 128 A70 26 0 0 0 170 128 L170 112 Z" fill="url(#cylD)"/>')
    out.append('<ellipse cx="100" cy="112" rx="70" ry="26" fill="url(#rubber)"/>')
    out.append('<ellipse cx="100" cy="106" rx="56" ry="20" fill="url(#steel)"/>')
    out.append('<path d="M44 106 L44 112 A56 20 0 0 0 156 112 L156 106" fill="none" stroke="#4E5257" stroke-width="3"/>')
    out.append('<ellipse cx="100" cy="104" rx="22" ry="8" fill="url(#steelD)"/>')
    out.append('<ellipse cx="100" cy="103" rx="11" ry="4" fill="#0E0F10"/>')
    for a in (210, 330, 90):
        x, y = polar(100, 104, 40, a)
        y = 104 + (y - 104) * .36
        out.append(f'<rect x="{f(x-3.5)}" y="{f(y-34)}" width="7" height="34" fill="url(#cylS)"/>' + threads(x - 3.5, y - 34, 7, 28, 2.4))
    out.append('<path d="M48 96 A56 20 0 0 1 100 86" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".5"/>')
    return ''.join(out)

@drawing('gas-springs')
def gas_springs():
    body = (
        '<circle cx="-82" cy="0" r="8" fill="url(#steelD)"/><circle cx="-82" cy="0" r="3.4" fill="#0E0F10"/>'
        '<rect x="-76" y="-4" width="10" height="8" fill="url(#steelD)"/>'
        '<rect x="-68" y="-10" width="92" height="20" rx="3" fill="url(#cylD)" transform="rotate(90 -22 0) rotate(-90 -22 0)"/>'
        '<rect x="-68" y="-10" width="92" height="20" rx="3" fill="url(#rubber)"/>'
        '<rect x="-68" y="-8" width="92" height="3" fill="#FFFFFF" opacity=".18"/>'
        '<rect x="22" y="-4" width="56" height="8" fill="url(#steelL)"/>'
        '<rect x="22" y="-3" width="56" height="2" fill="#FFFFFF"/>'
        '<rect x="76" y="-6" width="8" height="12" fill="url(#steelD)"/>'
        '<circle cx="90" cy="0" r="8" fill="url(#steelD)"/><circle cx="90" cy="0" r="3.4" fill="#0E0F10"/>'
        '<text x="-50" y="4" font-family="Arial" font-size="8" font-weight="700" fill="#8E9298">400N</text>'
    )
    return floor(100, 164, 74, 7) + g(body, 100, 96, 1, -32) + g(body, 108, 128, .7, -32).replace('400N', '')

@drawing('drive-shafts')
def drive_shafts():
    def boot(n, w):
        return ''.join(f'<ellipse cx="{k*7}" cy="0" rx="4" ry="{f(w - abs(k - n/2) * 1.6)}" fill="url(#cylD)"/>' for k in range(n))
    body = (
        '<rect x="-60" y="-4" width="120" height="8" fill="url(#steel)"/>'
        + g(boot(7, 16), -96, 0)
        + '<path d="M-118 -18 L-100 -18 L-100 18 L-118 18 Z" fill="url(#steel)"/>'
        + '<rect x="-136" y="-6" width="20" height="12" fill="url(#steelD)"/>'
        + '<path d="M-134 -6 v12 M-130 -6 v12 M-126 -6 v12 M-122 -6 v12" stroke="#2A2D31" stroke-width="1"/>'
        + g(boot(7, 16), 52, 0)
        + '<path d="M98 -24 L118 -24 L118 24 L98 24 Z" fill="url(#steel)"/>'
        + '<rect x="118" y="-8" width="18" height="16" fill="url(#steelD)"/>'
    )
    return floor(100, 176, 80, 7) + g(body, 100, 100, .82, -28)

@drawing('steering-parts')
def steering_parts():
    def boot(x0, n):
        return ''.join(f'<ellipse cx="{x0 + k*6}" cy="104" rx="3.6" ry="{f(12 - abs(k - n/2) * 1.1)}" fill="url(#cylD)"/>' for k in range(n))
    return (floor(100, 170, 84, 7)
        + '<rect x="6" y="101" width="30" height="6" fill="url(#steel)"/>'
        + '<rect x="164" y="101" width="30" height="6" fill="url(#steel)"/>'
        + boot(34, 6) + boot(136, 6)
        + '<rect x="62" y="96" width="76" height="16" rx="3" fill="url(#steel)"/>'
        + '<rect x="62" y="96" width="76" height="4" fill="#FFFFFF" opacity=".4"/>'
        # pinion housing
        + '<path d="M78 96 L78 70 Q78 62 88 62 L100 62 Q108 62 108 70 L108 96 Z" fill="url(#cylAl)"/>'
        + '<rect x="88" y="40" width="10" height="24" fill="url(#cylS)"/>'
        + '<path d="M88 44 h10 M88 48 h10 M88 52 h10" stroke="#3E4247" stroke-width="1"/>'
        + '<rect x="116" y="92" width="12" height="24" rx="2" fill="url(#steelD)"/>'
        + '<circle cx="12" cy="104" r="7" fill="url(#steelD)"/><circle cx="188" cy="104" r="7" fill="url(#steelD)"/>')

@drawing('springs')
def springs():
    return (floor(100, 184, 54, 7)
        + '<ellipse cx="100" cy="30" rx="44" ry="11" fill="none" stroke="#4A3A0C" stroke-width="9"/>'
        + coil(100, 30, 170, 44, 12, 6, '#BF9B34', '#5A4510', 9)
        + '<ellipse cx="100" cy="170" rx="44" ry="11" fill="none" stroke="#BF9B34" stroke-width="9" stroke-dasharray="70 300"/>')

@drawing('suspension-kits')
def suspension_kits():
    spring = springs().replace(floor(100, 184, 54, 7), '')
    shock = shock_absorbers().replace(floor(100, 184, 50, 6), '')
    bump = (''.join(f'<ellipse cx="0" cy="{k*7}" rx="{f(10 + k*2.2)}" ry="4" fill="url(#cylD)"/>' for k in range(6)))
    return floor(100, 184, 82, 8) + g(spring, -10, 34, .66) + g(shock, 64, 22, .78) + g(bump, 150, 140, 1)

# =====================================================================================
# Lighting
# =====================================================================================
@drawing('headlights')
def headlights():
    out = [floor(100, 170, 84, 7)]
    housing = 'M14 92 Q20 62 60 56 L178 48 Q190 50 186 64 L170 128 Q166 140 150 140 L40 138 Q16 136 14 112 Z'
    out.append(f'<path d="{housing}" fill="#08090A" transform="translate(3 5)"/>')
    out.append(f'<path d="{housing}" fill="url(#plastic)"/>')
    out.append('<path d="M22 94 Q28 70 62 64 L172 56 Q180 58 177 68 L163 124 Q160 132 148 132 L44 130 Q24 128 22 110 Z" fill="#111214"/>')
    # reflector bowls
    out.append('<ellipse cx="66" cy="98" rx="30" ry="26" fill="url(#reflector)"/>')
    out.append('<ellipse cx="128" cy="94" rx="26" ry="24" fill="url(#reflector)"/>')
    # projector lens
    out.append('<circle cx="66" cy="98" r="17" fill="#0E1418"/><circle cx="66" cy="98" r="15" fill="url(#dome)" opacity=".85"/><circle cx="60" cy="92" r="5" fill="#FFFFFF" opacity=".8"/>')
    out.append('<circle cx="128" cy="94" r="10" fill="url(#dome)"/><circle cx="125" cy="91" r="3" fill="#FFFFFF"/>')
    # DRL strip
    out.append('<path d="M30 76 Q60 62 172 58" stroke="url(#glowWhite)" stroke-width="10" fill="none" opacity=".6"/>')
    out.append('<path d="M30 76 Q60 62 172 58" stroke="#F4F8FF" stroke-width="3" fill="none" stroke-linecap="round"/>')
    # amber indicator
    out.append('<path d="M156 108 L168 70 L176 68 L164 122 Q160 128 152 128 Z" fill="url(#lensAmber)"/>')
    # clear lens sheen
    out.append(f'<path d="{housing}" fill="url(#glassV)" opacity=".35"/>')
    out.append('<path d="M24 88 Q34 64 70 60" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".6" stroke-linecap="round"/>')
    return ''.join(out)

@drawing('tail-lights')
def tail_lights():
    out = [floor(100, 172, 80, 7)]
    shape = 'M20 70 L170 54 Q186 54 184 70 L176 120 Q172 136 156 138 L40 146 Q22 146 20 128 Z'
    out.append(f'<path d="{shape}" fill="#08090A" transform="translate(3 5)"/>')
    out.append(f'<path d="{shape}" fill="url(#lensRed)"/>')
    # LED bars
    for k in range(4):
        y = 80 + k * 13
        out.append(f'<path d="M34 {y + 3 - k*0} L150 {y - 10}" stroke="#FFB0A6" stroke-width="3" stroke-linecap="round" opacity="{.95 - k*.12:.2f}"/>')
    out.append('<path d="M34 80 L150 70" stroke="url(#glowRed)" stroke-width="16" opacity=".6"/>')
    # reverse lamp section
    out.append('<path d="M150 62 L170 60 Q178 60 177 70 L170 116 Q168 126 158 128 L150 128 Z" fill="#E9ECEE"/>')
    out.append('<path d="M150 62 L170 60 Q178 60 177 70 L170 116 Q168 126 158 128 L150 128 Z" fill="url(#glassV)"/>')
    out.append('<rect x="154" y="72" width="10" height="44" rx="3" fill="#C9CED4"/>')
    out.append(f'<path d="{shape}" fill="url(#glassV)" opacity=".35"/>')
    out.append('<path d="M26 72 L120 62" stroke="#FFFFFF" stroke-width="2" opacity=".6" stroke-linecap="round"/>')
    return ''.join(out)

@drawing('bulbs')
def bulbs():
    out = [floor(100, 184, 40, 6)]
    # glass capsule
    out.append('<path d="M74 92 L74 48 Q74 20 100 18 Q126 20 126 48 L126 92 Z" fill="url(#glassV)"/>')
    out.append('<path d="M74 92 L74 48 Q74 20 100 18 Q126 20 126 48 L126 92 Z" fill="none" stroke="#FFFFFF" stroke-width="1" opacity=".7"/>')
    out.append('<path d="M86 22 Q100 14 114 22 L112 30 Q100 24 88 30 Z" fill="#2A2C30"/>')   # black tip
    # filaments and shield
    out.append('<path d="M92 86 L92 52 M108 86 L108 52" stroke="#9AA0A6" stroke-width="1.6"/>')
    out.append(''.join(f'<ellipse cx="100" cy="{60 + k*3}" rx="5" ry="1.4" fill="none" stroke="#F2C230" stroke-width="1.1"/>' for k in range(4)))
    out.append('<path d="M90 76 Q100 70 110 76 L110 82 L90 82 Z" fill="#B9BDC1"/>')
    out.append('<ellipse cx="100" cy="62" rx="16" ry="14" fill="url(#glowWarm)" opacity=".7"/>')
    out.append('<rect x="80" y="30" width="5" height="56" rx="2" fill="#FFFFFF" opacity=".5"/>')
    # base
    out.append(cyl(70, 92, 60, 18, 'cylS', 'steelL', 6))
    out.append('<path d="M54 112 L146 112 L146 118 L54 118 Z" fill="url(#steel)"/>')
    out.append('<path d="M54 112 L62 106 L70 112 Z M130 112 L138 106 L146 112 Z" fill="#C3C7CB"/>')
    out.append(cyl(78, 118, 44, 26, 'cylD', 'none'))
    for x in (86, 99, 112):
        out.append(f'<rect x="{x}" y="144" width="4" height="26" fill="url(#cylG)"/>')
    return ''.join(out)

@drawing('indicators')
def indicators():
    out = [floor(100, 170, 64, 7)]
    shape = 'M30 106 Q30 74 72 66 L150 60 Q176 60 176 84 Q176 108 150 116 L70 134 Q30 140 30 106 Z'
    out.append(f'<path d="{shape}" fill="#08090A" transform="translate(3 5)"/>')
    out.append(f'<path d="{shape}" fill="url(#steelD)"/>')
    out.append('<path d="M38 104 Q38 80 74 74 L148 68 Q168 68 168 86 Q168 102 148 108 L72 126 Q38 130 38 104 Z" fill="url(#lensAmber)"/>')
    for k in range(7):
        x = 56 + k * 16
        out.append(f'<path d="M{x} {78 - k*1.2:.1f} L{x - 6} {124 - k*2.4:.1f}" stroke="#FFD99A" stroke-width="1.4" opacity=".7"/>')
    out.append('<ellipse cx="102" cy="96" rx="40" ry="24" fill="url(#glowAmber)"/>')
    out.append('<path d="M44 92 Q52 78 80 74" stroke="#FFFFFF" stroke-width="2.4" fill="none" opacity=".7" stroke-linecap="round"/>')
    return ''.join(out)

@drawing('fog-lamps')
def fog_lamps():
    out = [floor(100, 182, 62, 7)]
    out.append('<path d="M100 168 L84 184 L116 184 Z" fill="#141517"/>')
    out.append('<circle cx="104" cy="98" r="72" fill="#08090A"/>')
    out.append('<circle cx="100" cy="94" r="72" fill="url(#plastic)"/>')
    out.append('<circle cx="100" cy="94" r="64" fill="url(#steel)"/>')
    out.append('<circle cx="100" cy="94" r="58" fill="url(#reflector)"/>')
    for k in range(-5, 6):
        out.append(f'<path d="M{100 + k*10} 40 Q{100 + k*11} 94 {100 + k*10} 148" stroke="#FFFFFF" stroke-width="1" fill="none" opacity=".25"/>')
    out.append('<path d="M46 94 H154" stroke="#FFFFFF" stroke-width=".8" opacity=".25"/>')
    out.append('<circle cx="100" cy="94" r="14" fill="url(#glowWarm)"/>')
    out.append('<circle cx="100" cy="94" r="58" fill="#FFE7A0" opacity=".12"/>')
    out.append('<path d="M54 70 A58 58 0 0 1 96 36" stroke="#FFFFFF" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>')
    return ''.join(out)

@drawing('led-bulbs')
def led_bulbs():
    out = [floor(100, 186, 40, 6)]
    # chip blade
    out.append('<rect x="88" y="14" width="24" height="64" rx="3" fill="url(#cylG)"/>')
    for y in (26, 46):
        out.append(f'<rect x="92" y="{y}" width="16" height="12" rx="1" fill="#F2E28A"/><rect x="94" y="{y+2}" width="12" height="8" fill="#FFF8D0"/>')
    out.append('<ellipse cx="100" cy="40" rx="34" ry="34" fill="url(#glowWhite)"/>')
    # collar
    out.append(cyl(76, 78, 48, 12, 'cylD', 'plastic', 6))
    out.append('<path d="M60 92 L140 92 L140 98 L60 98 Z" fill="url(#steel)"/>')
    # heat-sink fins
    for k in range(8):
        y = 100 + k * 8
        out.append(f'<rect x="{70 + (k % 2)}" y="{y}" width="{60 - 2*(k % 2)}" height="5" rx="1" fill="url(#cylAl)"/>')
    out.append('<rect x="84" y="164" width="32" height="8" rx="2" fill="url(#cylD)"/>')
    out.append('<path d="M92 172 q-6 10 -18 12 M108 172 q6 10 18 12" stroke="#1A1B1E" stroke-width="4" fill="none" stroke-linecap="round"/>')
    return ''.join(out)

@drawing('lamp-lenses')
def lamp_lenses():
    def hexes(cx, cy, r, col1, col2):
        out = []
        for i in range(-4, 5):
            for j in range(-4, 5):
                x = cx + i * 9 + (j % 2) * 4.5
                y = cy + j * 7.8
                if (x - cx) ** 2 + (y - cy) ** 2 < (r - 5) ** 2:
                    out.append(f'<path d="M{f(x)} {f(y-4.5)} L{f(x+3.9)} {f(y-2.2)} L{f(x+3.9)} {f(y+2.2)} L{f(x)} {f(y+4.5)} L{f(x-3.9)} {f(y+2.2)} L{f(x-3.9)} {f(y-2.2)} Z" fill="{col1 if (i+j) % 2 else col2}"/>')
        return ''.join(out)
    return (floor(100, 182, 70, 7)
        + '<circle cx="76" cy="100" r="50" fill="#5A0708"/>'
        + '<circle cx="72" cy="96" r="50" fill="url(#lensRed)"/>' + hexes(72, 96, 50, '#FF5A4A', '#B3141A')
        + '<circle cx="72" cy="96" r="50" fill="none" stroke="#2A0405" stroke-width="3"/>'
        + '<path d="M36 74 A50 50 0 0 1 70 46" stroke="#FFFFFF" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"/>'
        + '<rect x="122" y="106" width="58" height="40" rx="6" fill="#6A3A00"/>'
        + '<rect x="118" y="102" width="58" height="40" rx="6" fill="url(#lensAmber)"/>'
        + ''.join(f'<path d="M{124 + k*7} 106 l-4 32" stroke="#FFE2A0" stroke-width="1.2" opacity=".7"/>' for k in range(8)))

@drawing('lighting')
def lighting():
    lamp = headlights().replace(floor(100, 170, 84, 7), '')
    return (floor(92, 168, 80, 7)
        + '<ellipse cx="150" cy="92" rx="70" ry="44" fill="url(#glowWhite)" opacity=".55"/>'
        + g(lamp, -14, 6, .9))

# =====================================================================================
# Ignition
# =====================================================================================
def spark_plug_body():
    return (
        '<rect x="-6" y="-92" width="12" height="12" rx="3" fill="url(#cylS)"/>'
        '<rect x="-4" y="-82" width="8" height="8" fill="url(#cylS)"/>'
        '<path d="M-11 -74 L11 -74 L13 -20 L-13 -20 Z" fill="url(#cylW)"/>'
        + ''.join(f'<rect x="-11.5" y="{-70 + k*7}" width="23" height="2.4" fill="#C9CBCC"/>' for k in range(6))
        + '<path d="M-14 -22 L14 -22 L16 -12 L-16 -12 Z" fill="url(#cylS)"/>'
        + '<g>' + hexnut(0, -12, 34, 20, '#E9EBED', '#A6AAAF', '#5A5E64') + '</g>'
        + '<rect x="-13" y="8" width="26" height="4" fill="url(#cylS)"/>'
        '<rect x="-10" y="12" width="20" height="34" fill="url(#cylS)"/>'
        + threads(-10, 12, 20, 34, 3)
        + '<rect x="-3" y="46" width="6" height="6" fill="#E9EAE8"/>'
        '<path d="M8 46 L8 58 L-1 58" stroke="#8E9298" stroke-width="3" fill="none"/>'
    )

@drawing('spark-plugs')
def spark_plugs():
    return floor(100, 182, 46, 6) + g(spark_plug_body(), 100, 100, 1.05, 24)

@drawing('glow-plugs')
def glow_plugs():
    body = (
        '<rect x="-3" y="-92" width="6" height="18" fill="url(#cylS)"/>' + threads(-3, -92, 6, 16, 2.2)
        + hexnut(0, -76, 14, 6)
        + '<rect x="-6" y="-70" width="12" height="10" fill="url(#cylW)"/>'
        + hexnut(0, -60, 26, 16)
        + '<rect x="-8" y="-44" width="16" height="30" fill="url(#cylS)"/>' + threads(-8, -44, 16, 30, 2.6)
        + '<rect x="-6" y="-14" width="12" height="70" fill="url(#cylS)"/>'
        + '<path d="M-3 56 L3 56 L3 82 Q0 88 -3 82 Z" fill="url(#cylD)"/>'
        + '<path d="M-3 70 L3 70 L3 82 Q0 88 -3 82 Z" fill="#F07A1E" opacity=".9"/>'
        + '<ellipse cx="0" cy="80" rx="10" ry="12" fill="url(#glowAmber)"/>'
    )
    return floor(100, 182, 40, 6) + g(body, 100, 94, 1, 28)

@drawing('ignition-coils')
def ignition_coils():
    body = (
        # connector head
        '<path d="M-26 -84 L26 -84 L30 -50 L-30 -50 Z" fill="url(#cylD)"/>'
        '<rect x="20" y="-80" width="26" height="18" rx="2" fill="url(#plastic)"/>'
        '<rect x="40" y="-76" width="6" height="10" fill="#0B0C0D"/>'
        '<path d="M-24 -70 L-34 -70 L-34 -58 L-28 -58" fill="url(#steelD)"/>'
        '<circle cx="-30" cy="-64" r="2.6" fill="#0E0F10"/>'
        '<rect x="-14" y="-50" width="28" height="70" fill="url(#cylD)"/>'
        '<rect x="-14" y="-40" width="28" height="3" fill="#55585D"/>'
        '<text x="0" y="-8" font-family="Arial" font-size="8" font-weight="700" fill="#6E7278" text-anchor="middle" transform="rotate(-90 0 -12)">12V</text>'
        # rubber boot
        '<path d="M-12 20 L12 20 L9 86 Q0 92 -9 86 Z" fill="url(#cylBr)"/>'
        + ''.join(f'<rect x="{-10 + k*0.4:.1f}" y="{30 + k*12}" width="{20 - k*0.8:.1f}" height="3" fill="#2A211A"/>' for k in range(4))
        + '<rect x="-3" y="84" width="6" height="8" fill="url(#cylS)"/>'
    )
    return floor(100, 184, 46, 6) + g(body, 98, 92, 1, 18)

@drawing('ignition')
def ignition():
    plug = spark_plug_body()
    spark = (
        '<circle cx="0" cy="60" r="26" fill="url(#glowLime)"/>'
        '<path d="M2 54 L-6 64 L2 64 L-4 76" stroke="#F4FFB0" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    )
    coilb = ignition_coils().replace(floor(100, 184, 46, 6), '')
    return floor(100, 184, 70, 7) + g(coilb, -34, -4, .8) + g(plug + spark, 118, 98, 1, 24)

# =====================================================================================
# Clutch
# =====================================================================================
def clutch_disc(cx, cy, r):
    out = []
    out.append(f'<circle cx="{f(cx+4)}" cy="{f(cy+4)}" r="{f(r)}" fill="#0E0F10"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="url(#friction)"/>')
    for a in range(0, 360, 20):
        x0, y0 = polar(cx, cy, r * .66, a); x1, y1 = polar(cx, cy, r * .98, a)
        out.append(f'<path d="M{f(x0)} {f(y0)} L{f(x1)} {f(y1)}" stroke="#2A221C" stroke-width="1.6"/>')
    for a in range(10, 370, 40):
        x, y = polar(cx, cy, r * .82, a)
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.04)}" fill="#C9CCD0"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.62)}" fill="url(#steel)"/>')
    for a in range(0, 360, 60):
        x, y = polar(cx, cy, r * .4, a)
        out.append(f'<rect x="{f(x-r*.11)}" y="{f(y-r*.06)}" width="{f(r*.22)}" height="{f(r*.12)}" rx="2" fill="#2A2D31" transform="rotate({a+90} {f(x)} {f(y)})"/>')
        out.append(f'<path d="M{f(x-r*.09)} {f(y)} h{f(r*.18)}" stroke="#A8372B" stroke-width="{f(r*.06)}" stroke-dasharray="2 1.4" transform="rotate({a+90} {f(x)} {f(y)})"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.2)}" fill="url(#steelD)"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.11)}" fill="#0E0F10"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.11)}" fill="none" stroke="#9A9EA3" stroke-width="1.2" stroke-dasharray="1.6 1.2"/>')
    out.append(f'<path d="M{f(cx-r*.86)} {f(cy-r*.4)} A{f(r)} {f(r)} 0 0 1 {f(cx-r*.3)} {f(cy-r*.94)}" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".3"/>')
    return ''.join(out)

def pressure_plate(cx, cy, r):
    out = [f'<circle cx="{f(cx+4)}" cy="{f(cy+4)}" r="{f(r)}" fill="#0E0F10"/>',
           f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="url(#steel)"/>',
           f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.92)}" fill="url(#steelD)"/>']
    for a in range(0, 360, 20):
        x0, y0 = polar(cx, cy, r * .2, a - 6); x1, y1 = polar(cx, cy, r * .2, a + 6)
        x2, y2 = polar(cx, cy, r * .78, a + 8); x3, y3 = polar(cx, cy, r * .78, a - 8)
        out.append(f'<path d="M{f(x0)} {f(y0)} L{f(x1)} {f(y1)} L{f(x2)} {f(y2)} L{f(x3)} {f(y3)} Z" fill="url(#steelL)" stroke="#3E4247" stroke-width=".6"/>')
    for a in range(30, 390, 60):
        x, y = polar(cx, cy, r * .86, a)
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.05)}" fill="#0E0F10"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.18)}" fill="#0E0F10"/>')
    return ''.join(out)

@drawing('clutch')
def clutch():
    return floor(100, 184, 76, 7) + pressure_plate(78, 82, 60) + clutch_disc(124, 116, 56)

@drawing('clutch-cylinders')
def clutch_cylinders():
    return (floor(100, 180, 72, 7)
        # reservoir
        + '<path d="M54 40 L106 40 L106 96 L54 96 Z" fill="#E9EAE8" opacity=".55"/>'
        + '<path d="M54 64 L106 64 L106 96 L54 96 Z" fill="url(#amberOil)" opacity=".75"/>'
        + '<path d="M54 40 L106 40 L106 96 L54 96 Z" fill="url(#glassV)"/>'
        + '<path d="M54 40 L106 40 L106 96 L54 96 Z" fill="none" stroke="#FFFFFF" stroke-width="1.2" opacity=".6"/>'
        + '<rect x="64" y="28" width="32" height="14" rx="3" fill="url(#cylD)"/>'
        + '<path d="M60 76 h10 M60 84 h6" stroke="#5A3A06" stroke-width="1.6"/>'
        # cylinder body
        + '<rect x="40" y="96" width="120" height="30" rx="6" fill="url(#steel)"/>'
        + '<rect x="40" y="98" width="120" height="5" rx="2" fill="#FFFFFF" opacity=".5"/>'
        + '<path d="M114 92 L134 92 L138 132 L110 132 Z" fill="url(#steel)"/>'
        + '<circle cx="116" cy="112" r="4" fill="#1A1B1E"/><circle cx="132" cy="112" r="4" fill="#1A1B1E"/>'
        # boot and push rod
        + ''.join(f'<ellipse cx="{164 + k*5}" cy="111" rx="3" ry="{11 - k*1.4:.1f}" fill="url(#cylD)"/>' for k in range(5))
        + '<rect x="186" y="108" width="12" height="6" fill="url(#steel)"/>'
        # outlet hose
        + '<path d="M40 112 Q18 112 18 140 Q18 160 44 162 L120 164" stroke="#1A1B1E" stroke-width="7" fill="none" stroke-linecap="round"/>'
        + '<path d="M40 110 Q20 110 20 138" stroke="#55585D" stroke-width="2" fill="none"/>')

# =====================================================================================
# Belts and pulleys
# =====================================================================================
def pulley(cx, cy, r, grooved=True):
    out = [f'<circle cx="{f(cx+3)}" cy="{f(cy+3)}" r="{f(r)}" fill="#0E0F10"/>',
           f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="url(#steel)"/>']
    if grooved:
        for k in range(1, 4):
            out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r - k*2.2)}" fill="none" stroke="#4E5257" stroke-width=".8"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.62)}" fill="url(#steelD)"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.28)}" fill="url(#steelL)"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.12)}" fill="#0E0F10"/>')
    return ''.join(out)

@drawing('belts-pulleys')
def belts_pulleys():
    # serpentine: crank (bottom), alternator (top-left), AC (right), tensioner (middle)
    belt = 'M58 30 A26 26 0 0 0 34 66 L80 166 A30 30 0 0 0 136 160 L170 104 A22 22 0 0 0 140 76 L106 86 A12 12 0 0 1 92 74 L82 50 A26 26 0 0 0 58 30 Z'
    return (floor(100, 190, 76, 6)
        + pulley(60, 56, 26) + pulley(108, 164, 30) + pulley(152, 92, 22) + pulley(98, 88, 12, False)
        + '<path d="M98 88 L74 120" stroke="url(#steelD)" stroke-width="10" stroke-linecap="round"/>'
        + '<path d="M98 88 L74 120" stroke="#3E4247" stroke-width="10" stroke-linecap="round"/>'
        + pulley(98, 88, 12, False) + '<circle cx="74" cy="120" r="6" fill="url(#steelL)"/>'
        + f'<path d="{belt}" fill="none" stroke="#0B0C0D" stroke-width="9" stroke-linejoin="round"/>'
        + f'<path d="{belt}" fill="none" stroke="#3A3D42" stroke-width="7" stroke-linejoin="round" stroke-dasharray="1.6 2.2"/>'
        + f'<path d="{belt}" fill="none" stroke="#6E7278" stroke-width="1" stroke-linejoin="round" opacity=".6" transform="translate(-1 -1)"/>')

@drawing('fan-belts')
def fan_belts():
    out = [floor(100, 174, 80, 8)]
    # belt loop in perspective, showing its ribbed inside on the far half and smooth back on the near half
    out.append('<ellipse cx="100" cy="100" rx="84" ry="46" fill="none" stroke="#0B0C0D" stroke-width="20"/>')
    out.append('<path d="M16 100 A84 46 0 0 1 184 100" fill="none" stroke="#2A2C30" stroke-width="14"/>')
    out.append('<path d="M16 100 A84 46 0 0 1 184 100" fill="none" stroke="#55585D" stroke-width="12" stroke-dasharray="1.4 1.8"/>')
    out.append('<path d="M16 100 A84 46 0 0 0 184 100" fill="none" stroke="url(#rubber)" stroke-width="18"/>')
    out.append('<path d="M16 100 A84 46 0 0 0 184 100" fill="none" stroke="#4A4D52" stroke-width="2" transform="translate(0 -8)"/>')
    out.append('<text font-family="Arial" font-size="9" font-weight="700" fill="#9A9EA3" letter-spacing="1"><textPath href="#beltpath" startOffset="30%">6PK 1230</textPath></text>')
    out.append('<path id="beltpath" d="M16 102 A84 46 0 0 0 184 102" fill="none"/>')
    return ''.join(out)

# =====================================================================================
# Wipers
# =====================================================================================
def blade_shape():
    return (
        '<path d="M-90 4 L90 -4 L92 2 L-88 12 Z" fill="#0B0C0D"/>'
        '<path d="M-90 -4 Q0 -16 90 -12 L90 -4 L-90 4 Z" fill="url(#plastic)"/>'
        '<path d="M-86 -6 Q0 -16 86 -12" stroke="#55585D" stroke-width="1.2" fill="none"/>'
        '<rect x="-14" y="-18" width="28" height="14" rx="3" fill="url(#steelD)"/>'
        '<rect x="-94" y="-6" width="8" height="12" rx="2" fill="#1A1B1E"/><rect x="86" y="-14" width="8" height="12" rx="2" fill="#1A1B1E"/>'
    )

@drawing('wiper-blades')
def wiper_blades():
    return floor(100, 168, 82, 7) + g(g(blade_shape(), 0, 0, 1.0), 100, 100, 1, -20).replace('<g transform="translate(100 100) rotate(-20)">', '<g transform="translate(100 100) rotate(-20) scale(1 1.7)">')

@drawing('wipers')
def wipers():
    drops = ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*1.15:.1f}" fill="url(#glassV)" stroke="#FFFFFF" stroke-width=".8" opacity=".95"/>'
                    for x, y, r in ((44, 44, 6), (64, 72, 4), (160, 120, 5), (176, 90, 3.4), (138, 150, 3.6), (30, 104, 4)))
    arm = ('<path d="M66 172 L118 58" stroke="#0B0C0D" stroke-width="9" stroke-linecap="round"/>'
           '<path d="M66 172 L118 58" stroke="#3A3D42" stroke-width="4" stroke-linecap="round"/>'
           '<path d="M66 172 L118 58" stroke="#8E9298" stroke-width="1" opacity=".6" transform="translate(-1.5 -.5)"/>'
           '<circle cx="66" cy="172" r="12" fill="url(#plastic)"/><circle cx="66" cy="172" r="5" fill="url(#steel)"/>')
    return floor(100, 186, 70, 6) + drops + g(blade_shape(), 118, 92, .95, -66) + arm

# =====================================================================================
# Electricals
# =====================================================================================
@drawing('horns')
def horns():
    out = [floor(100, 182, 66, 7)]
    out.append('<path d="M100 150 L100 176 L132 176" stroke="url(#steelD)" stroke-width="6" fill="none"/>')
    out.append('<path d="M100 150 L100 176 L132 176" stroke="#5C6066" stroke-width="6" fill="none"/>')
    out.append('<circle cx="104" cy="98" r="64" fill="#3A0907"/>')
    out.append('<circle cx="100" cy="94" r="64" fill="url(#red)"/>')
    # spiral
    pts = []
    for k in range(0, 600, 10):
        a = math.radians(k)
        r = 56 - k * .07
        pts.append(f'{f(100 + r*math.cos(a))} {f(94 + r*math.sin(a))}')
    out.append(f'<path d="M{" L".join(pts)}" stroke="#6E120F" stroke-width="3" fill="none"/>')
    out.append(f'<path d="M{" L".join(pts)}" stroke="#FF8D7A" stroke-width="1" fill="none" opacity=".6" transform="translate(-1 -1.5)"/>')
    out.append('<circle cx="100" cy="94" r="16" fill="#1A0403"/>')
    out.append('<path d="M100 94 m-56 0 a56 56 0 0 0 14 37 L100 110 Z" fill="#0E0F10" opacity="0"/>')
    out.append('<path d="M48 70 A60 60 0 0 1 86 36" stroke="#FFFFFF" stroke-width="4" fill="none" opacity=".45" stroke-linecap="round"/>')
    # terminals
    out.append('<rect x="152" y="120" width="12" height="7" fill="url(#cylG)"/><rect x="152" y="132" width="12" height="7" fill="url(#cylG)"/>')
    return ''.join(out)

@drawing('sensors')
def sensors():
    body = (
        '<path d="M-6 -90 L6 -90 L6 -54 L-6 -54 Z" fill="url(#cylD)"/>'
        '<rect x="-10" y="-56" width="20" height="16" fill="url(#cylS)"/>'
        + hexnut(0, -40, 34, 22)
        + '<rect x="-12" y="-18" width="24" height="26" fill="url(#cylS)"/>' + threads(-12, -18, 24, 26, 3)
        + '<path d="M-8 8 L8 8 L8 40 Q0 46 -8 40 Z" fill="url(#cylS)"/>'
        '<rect x="-6" y="14" width="3" height="10" fill="#141517"/><rect x="3" y="14" width="3" height="10" fill="#141517"/>'
        '<rect x="-6" y="28" width="3" height="8" fill="#141517"/><rect x="3" y="28" width="3" height="8" fill="#141517"/>'
    )
    wire = '<path d="M84 46 Q60 24 34 40 Q16 52 30 72" stroke="#0B0C0D" stroke-width="6" fill="none" stroke-linecap="round"/>'
    plug = '<rect x="20" y="70" width="22" height="26" rx="3" fill="url(#cylD)"/><rect x="24" y="74" width="14" height="4" fill="#55585D"/>'
    return floor(110, 182, 54, 7) + wire + plug + g(body, 108, 104, 1, 24)

@drawing('relays-fuses')
def relays_fuses():
    def fuse(x, y, col, label, rot=0):
        return g(f'<rect x="-14" y="-20" width="28" height="22" rx="3" fill="{col}"/>'
                 f'<rect x="-14" y="-20" width="28" height="22" rx="3" fill="url(#glassV)" opacity=".5"/>'
                 f'<text x="0" y="-4" text-anchor="middle" font-family="Arial" font-weight="700" font-size="10" fill="#141416">{label}</text>'
                 '<rect x="-11" y="2" width="7" height="20" fill="url(#cylS)"/><rect x="4" y="2" width="7" height="20" fill="url(#cylS)"/>', x, y, 1, rot)
    out = [floor(100, 182, 76, 7)]
    # relay cube (iso)
    out.append('<path d="M40 62 L92 50 L128 62 L76 76 Z" fill="#3A3D42"/>')
    out.append('<path d="M40 62 L76 76 L76 136 L40 122 Z" fill="#141517"/>')
    out.append('<path d="M76 76 L128 62 L128 122 L76 136 Z" fill="url(#plastic)"/>')
    out.append('<path d="M84 90 L120 80 M84 98 L112 90 M84 106 L116 97" stroke="#6E7278" stroke-width="1.6"/>')
    out.append('<path d="M40 62 L92 50" stroke="#FFFFFF" stroke-width="1" opacity=".3"/>')
    out.append(fuse(132, 140, '#B8352B', '10'))
    out.append(fuse(162, 128, '#2C5FA8', '15', 8))
    out.append(fuse(104, 152, '#CFA632', '20', -8))
    return ''.join(out)

@drawing('electricals')
def electricals():
    # multi-pin connector with colour-coded wires
    out = [floor(100, 182, 74, 7)]
    wires = (('#D63A2E', -18), ('#F2C230', -6), ('#2F6FD6', 6), ('#E9EAE8', 18))
    for col, dy in wires:
        out.append(f'<path d="M100 {100+dy} C70 {100+dy} 60 {150+dy*.4:.1f} 18 {160+dy*.6:.1f}" stroke="#0B0C0D" stroke-width="8" fill="none" stroke-linecap="round"/>')
        out.append(f'<path d="M100 {100+dy} C70 {100+dy} 60 {150+dy*.4:.1f} 18 {160+dy*.6:.1f}" stroke="{col}" stroke-width="6" fill="none" stroke-linecap="round"/>')
        out.append(f'<path d="M100 {98+dy} C70 {98+dy} 60 {148+dy*.4:.1f} 18 {158+dy*.6:.1f}" stroke="#FFFFFF" stroke-width="1.2" fill="none" opacity=".35"/>')
    out.append('<path d="M96 66 L150 54 L180 66 L180 118 L126 132 L96 118 Z" fill="#0E0F10"/>')
    out.append('<path d="M96 66 L150 54 L180 66 L126 78 Z" fill="#3A3D42"/>')
    out.append('<path d="M126 78 L180 66 L180 118 L126 132 Z" fill="url(#plastic)"/>')
    out.append('<path d="M96 66 L126 78 L126 132 L96 118 Z" fill="#1E2023"/>')
    for i in range(2):
        for j in range(3):
            x = 136 + j * 13; y = 92 - j * 3 + i * 16
            out.append(f'<rect x="{x}" y="{y}" width="8" height="8" fill="#0B0C0D"/><rect x="{x+2}" y="{y+2}" width="4" height="4" fill="url(#cylG)"/>')
    out.append('<path d="M120 54 L150 47 L160 52 L130 60 Z" fill="#4A4D52"/>')
    return ''.join(out)

# =====================================================================================
# Mirrors
# =====================================================================================
MIRROR = 'M20 70 Q24 40 70 38 L160 40 Q186 42 184 76 L178 128 Q174 150 146 152 L52 150 Q22 148 20 120 Z'

@drawing('mirrors')
def mirrors():
    out = [floor(100, 184, 78, 7)]
    out.append('<path d="M150 150 L170 182 L120 182 L128 150 Z" fill="url(#plastic)"/>')
    out.append(f'<path d="{MIRROR}" fill="#08090A" transform="translate(3 5)"/>')
    out.append(f'<path d="{MIRROR}" fill="url(#plastic)"/>')
    out.append('<path d="M30 74 Q34 50 72 48 L158 50 Q176 52 175 78 L170 124 Q167 140 146 141 L54 140 Q32 138 30 118 Z" fill="url(#sky)"/>')
    # reflected horizon and a road line
    out.append('<path d="M30 104 Q100 96 172 100 L170 124 Q167 140 146 141 L54 140 Q32 138 30 118 Z" fill="#2A3640" opacity=".8"/>')
    out.append('<path d="M96 140 L108 104 L112 104 L104 140 Z" fill="#D4D8DC" opacity=".6"/>')
    out.append('<path d="M36 70 Q40 54 70 54" stroke="#FFFFFF" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>')
    return ''.join(out)

@drawing('side-mirrors')
def side_mirrors():
    out = [floor(100, 184, 78, 7)]
    out.append('<path d="M150 136 L176 182 L124 182 L128 140 Z" fill="url(#plastic)"/>')
    out.append(f'<path d="{MIRROR}" fill="#050506" transform="translate(3 5)"/>')
    # glossy black housing seen from the front of the car, with an amber indicator strip
    out.append(f'<path d="{MIRROR}" fill="url(#plastic)"/>')
    out.append(f'<path d="{MIRROR}" fill="url(#cylD)" opacity=".5"/>')
    out.append('<path d="M30 70 Q34 48 72 46 L158 48 Q176 50 177 66 Q150 56 70 58 Q40 60 30 70 Z" fill="#FFFFFF" opacity=".22"/>')
    out.append('<path d="M22 112 Q24 144 52 146 L148 148 Q170 148 178 124 Q172 136 150 138 L54 136 Q30 134 22 112 Z" fill="url(#lensAmber)"/>')
    out.append('<path d="M44 140 L148 142" stroke="#FFF2C8" stroke-width="1.6" opacity=".8"/>')
    out.append('<ellipse cx="100" cy="141" rx="60" ry="8" fill="url(#glowAmber)" opacity=".6"/>')
    return ''.join(out)

# =====================================================================================
# Car accessories
# =====================================================================================
@drawing('car-accessories')
def car_accessories():
    out = [floor(100, 186, 70, 7)]
    # car seat with cover: back rest, headrest, cushion, lime stitching
    out.append('<rect x="88" y="10" width="8" height="18" fill="url(#cylC)"/><rect x="112" y="10" width="8" height="18" fill="url(#cylC)"/>')
    out.append('<path d="M78 2 Q104 -4 130 2 Q138 6 136 18 Q104 24 74 18 Q72 6 78 2 Z" fill="url(#seat)"/>')
    out.append('<path d="M62 30 Q104 18 146 30 L150 120 Q104 132 58 120 Z" fill="url(#seat)"/>')
    out.append('<path d="M84 36 Q104 32 124 36 L126 116 Q104 122 82 116 Z" fill="#26282C"/>')
    out.append('<path d="M84 36 Q104 32 124 36 L126 116 Q104 122 82 116 Z" fill="none" stroke="#D4F542" stroke-width="1" stroke-dasharray="2.4 2.2" opacity=".75"/>')
    for k in range(5):
        y = 50 + k * 14
        out.append(f'<path d="M85 {y} Q104 {y-3} 125 {y}" stroke="#0E0F10" stroke-width="1.6" fill="none"/>')
    out.append('<path d="M46 124 Q104 112 162 124 L168 160 Q104 176 40 160 Z" fill="url(#seat)"/>')
    out.append('<path d="M70 126 Q104 120 138 126 L140 158 Q104 166 68 158 Z" fill="#26282C"/>')
    out.append('<path d="M70 126 Q104 120 138 126 L140 158 Q104 166 68 158 Z" fill="none" stroke="#D4F542" stroke-width="1" stroke-dasharray="2.4 2.2" opacity=".75"/>')
    out.append('<path d="M66 32 Q104 22 142 32" stroke="#FFFFFF" stroke-width="1.6" fill="none" opacity=".25"/>')
    return ''.join(out)

@drawing('floor-mats')
def floor_mats():
    out = [floor(100, 176, 86, 8)]
    mat = 'M30 74 L150 40 Q166 36 172 50 L188 120 Q190 134 176 138 L52 168 Q38 172 34 158 L18 94 Q16 80 30 74 Z'
    out.append(f'<path d="{mat}" fill="#050506" transform="translate(0 8)"/>')
    out.append(f'<path d="{mat}" fill="url(#mat)"/>')
    out.append('<path d="M40 86 L150 54 Q160 52 163 62 L176 118 Q177 126 170 128 L58 156 Q50 158 48 150 L34 98 Q33 90 40 86 Z" fill="#141517"/>')
    for k in range(10):
        x0 = 44 + k * 12; y0 = 88 - k * 3.4
        out.append(f'<path d="M{x0} {y0:.1f} L{x0 + 14} {y0 + 64:.1f}" stroke="#2A2C30" stroke-width="3"/>')
    out.append(f'<path d="{mat}" fill="none" stroke="#3A3D42" stroke-width="2"/>')
    out.append('<path d="M30 74 L150 40 Q166 36 172 50" stroke="#55585D" stroke-width="2" fill="none"/>')
    out.append('<rect x="134" y="104" width="22" height="10" rx="2" fill="#D4F542" opacity="0"/>')
    return ''.join(out)

@drawing('car-covers')
def car_covers():
    out = [floor(100, 166, 90, 8)]
    car = 'M8 140 Q6 120 22 114 L54 106 Q72 80 100 76 L132 76 Q154 78 170 104 L186 110 Q196 116 194 132 L192 142 Q190 148 182 148 L18 148 Q8 148 8 140 Z'
    out.append(f'<path d="{car}" fill="url(#fabric)"/>')
    # folds
    for d in ('M60 108 Q70 128 64 148', 'M100 78 Q110 110 104 148', 'M140 80 Q150 114 146 148', 'M30 116 Q40 130 36 148', 'M170 106 Q176 126 172 148'):
        out.append(f'<path d="{d}" stroke="#7A8086" stroke-width="2" fill="none" opacity=".6"/>')
        out.append(f'<path d="{d}" stroke="#FFFFFF" stroke-width="1.6" fill="none" opacity=".5" transform="translate(3 0)"/>')
    out.append('<path d="M56 104 Q74 82 100 80 L130 80 Q150 82 164 102" stroke="#FFFFFF" stroke-width="3" fill="none" opacity=".6"/>')
    # elastic hem
    out.append('<path d="M10 146 L190 146" stroke="#4E5257" stroke-width="3"/>')
    # wheels peeking
    out.append('<path d="M38 148 A18 12 0 0 0 74 148 Z" fill="#0E0F10"/><path d="M128 148 A18 12 0 0 0 164 148 Z" fill="#0E0F10"/>')
    return ''.join(out)

@drawing('other-accessories')
def other_accessories():
    # phone holder clamp with a phone
    out = [floor(100, 184, 54, 7)]
    out.append('<path d="M100 150 L100 176" stroke="#1A1B1E" stroke-width="10"/>')
    out.append('<ellipse cx="100" cy="178" rx="24" ry="6" fill="url(#plastic)"/>')
    out.append('<circle cx="100" cy="146" r="9" fill="url(#steelD)"/>')
    out.append('<rect x="64" y="24" width="72" height="122" rx="10" fill="#08090A"/>')
    out.append('<rect x="68" y="30" width="64" height="110" rx="6" fill="url(#screen)"/>')
    out.append('<path d="M74 110 Q90 90 104 98 T128 64" stroke="#D4F542" stroke-width="2.4" fill="none"/>')
    out.append('<circle cx="128" cy="64" r="4" fill="#D4F542"/>')
    out.append('<path d="M70 32 L132 32 L74 120 Z" fill="#FFFFFF" opacity=".06"/>')
    # side clamps
    out.append('<path d="M52 64 L64 64 L64 112 L52 112 Q46 112 46 104 L46 72 Q46 64 52 64 Z" fill="url(#plastic)"/>')
    out.append('<path d="M148 64 L136 64 L136 112 L148 112 Q154 112 154 104 L154 72 Q154 64 148 64 Z" fill="url(#plastic)"/>')
    return ''.join(out)

@drawing('gadgets-tools')
def gadgets_tools():
    # portable tyre inflator
    out = [floor(100, 182, 70, 7)]
    out.append('<path d="M44 76 Q44 60 60 60 L140 60 Q156 60 156 76 L156 164 Q156 174 146 174 L54 174 Q44 174 44 164 Z" fill="url(#cylD)"/>')
    out.append('<path d="M44 132 L156 132 L156 164 Q156 174 146 174 L54 174 Q44 174 44 164 Z" fill="#B5621F"/>')
    out.append('<path d="M44 132 L156 132 L156 138 L44 138 Z" fill="#D99A5A"/>')
    # gauge
    out.append('<circle cx="100" cy="98" r="26" fill="url(#steel)"/><circle cx="100" cy="98" r="22" fill="#F4F5F2"/>')
    for a in range(150, 391, 24):
        x0, y0 = polar(100, 98, 18, a); x1, y1 = polar(100, 98, 21, a)
        out.append(f'<path d="M{f(x0)} {f(y0)} L{f(x1)} {f(y1)}" stroke="#1A1B1E" stroke-width="1.4"/>')
    out.append('<path d="M100 98 L112 86" stroke="#C9332A" stroke-width="2.4" stroke-linecap="round"/><circle cx="100" cy="98" r="3" fill="#1A1B1E"/>')
    out.append('<rect x="70" y="146" width="22" height="14" rx="3" fill="#141517"/><rect x="108" y="146" width="22" height="14" rx="3" fill="#141517"/>')
    # hose
    out.append('<path d="M156 90 Q186 96 180 130 Q174 160 190 176" stroke="#0B0C0D" stroke-width="6" fill="none" stroke-linecap="round"/>')
    out.append('<rect x="184" y="172" width="10" height="12" fill="url(#cylG)"/>')
    out.append('<path d="M50 64 Q100 56 150 64" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".25"/>')
    return ''.join(out)

# =====================================================================================
# Car audio
# =====================================================================================
def speaker(cx, cy, r, tweeter=True):
    out = [f'<circle cx="{f(cx+4)}" cy="{f(cy+5)}" r="{f(r)}" fill="#050506"/>',
           f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="url(#plastic)"/>']
    for a in range(45, 405, 90):
        x, y = polar(cx, cy, r * .9, a)
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.04)}" fill="url(#steel)"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.8)}" fill="#1E2023"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.8)}" fill="none" stroke="#3A3D42" stroke-width="{f(r*.08)}"/>')
    out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.7)}" fill="url(#cone)"/>')
    for k in range(1, 4):
        out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.7*k/4)}" fill="none" stroke="#2E3135" stroke-width=".8"/>')
    if tweeter:
        out.append(f'<path d="M{f(cx)} {f(cy)} L{f(cx)} {f(cy-r*.5)}" stroke="#3A3D42" stroke-width="{f(r*.05)}"/>')
        out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.24)}" fill="url(#dome)"/>')
    else:
        out.append(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.26)}" fill="url(#cone)"/><circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r*.26)}" fill="#FFFFFF" opacity=".06"/>')
    out.append(f'<path d="M{f(cx-r*.86)} {f(cy-r*.4)} A{f(r)} {f(r)} 0 0 1 {f(cx-r*.3)} {f(cy-r*.94)}" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".25"/>')
    return ''.join(out)

@drawing('speakers')
def speakers():
    return floor(100, 184, 76, 7) + speaker(70, 84, 54) + speaker(138, 124, 44)

@drawing('music-systems')
def music_systems():
    out = [floor(100, 172, 86, 7)]
    out.append('<path d="M14 62 L186 50 L186 140 L14 150 Z" fill="#050506" transform="translate(3 6)"/>')
    out.append('<path d="M14 62 L186 50 L186 140 L14 150 Z" fill="url(#plastic)"/>')
    out.append('<path d="M40 66 L178 57 L178 132 L40 141 Z" fill="url(#screen)"/>')
    # UI: album tile, track bars, progress
    out.append('<path d="M50 74 L86 72 L86 106 L50 108 Z" fill="#D4F542" opacity=".85"/>')
    out.append('<path d="M58 98 L68 84 L76 94 L80 90 L86 98 Z" fill="#0B2234" opacity=".7"/>')
    out.append('<path d="M96 76 L160 72 M96 86 L140 83" stroke="#E9EEF2" stroke-width="3.4" stroke-linecap="round" opacity=".9"/>')
    out.append('<path d="M50 124 L168 116" stroke="#2A4558" stroke-width="3" stroke-linecap="round"/>')
    out.append('<path d="M50 124 L108 120" stroke="#D4F542" stroke-width="3" stroke-linecap="round"/>')
    for k, h in enumerate((10, 18, 12, 22, 14, 8)):
        x = 100 + k * 9
        out.append(f'<rect x="{x}" y="{106 - h - k*.6:.1f}" width="5" height="{h}" fill="#7FB6E0" opacity=".85"/>')
    out.append('<path d="M40 66 L178 57 L120 57 L40 110 Z" fill="#FFFFFF" opacity=".05"/>')
    # knob and buttons
    out.append('<circle cx="27" cy="92" r="8" fill="url(#steel)"/><circle cx="27" cy="92" r="4" fill="url(#steelD)"/>')
    out.append('<rect x="21" y="112" width="12" height="5" rx="2" fill="#3A3D42"/><rect x="21" y="122" width="12" height="5" rx="2" fill="#3A3D42"/>')
    return ''.join(out)

@drawing('amplifiers-subwoofers')
def amplifiers_subwoofers():
    out = [floor(100, 184, 84, 8)]
    # angled enclosure (iso)
    out.append('<path d="M20 52 L128 36 L182 52 L74 70 Z" fill="#2A2C30"/>')
    out.append('<path d="M20 52 L74 70 L74 176 L20 156 Z" fill="#141517"/>')
    out.append('<path d="M74 70 L182 52 L182 156 L74 176 Z" fill="url(#mat)"/>')
    out.append(g(speaker(0, 0, 40, False), 128, 114, 1).replace('<circle cx="4" cy="5"', '<circle cx="4" cy="5" opacity="0"'))
    out.append('<path d="M20 52 L128 36 L182 52" stroke="#55585D" stroke-width="1.4" fill="none"/>')
    return ''.join(out)

@drawing('car-audio')
def car_audio():
    head = music_systems().replace(floor(100, 172, 86, 7), '')
    return floor(100, 186, 82, 7) + g(head, 0, -20, .8) + speaker(140, 132, 46)

# =====================================================================================
# Car care
# =====================================================================================
def spray_bottle():
    return (
        '<path d="M70 70 L70 60 L96 52 L104 52 L104 70 Z" fill="url(#cylW)"/>'
        '<path d="M60 56 L104 44 L108 52 L66 66 Z" fill="url(#cylD)"/>'
        '<path d="M58 54 L50 56 L52 62 L62 60 Z" fill="#1A1B1E"/>'
        '<path d="M80 66 Q78 84 70 88 L74 92 Q86 86 90 68 Z" fill="url(#cylD)"/>'
        '<path d="M68 82 L108 82 L110 92 Q122 104 122 124 L122 174 Q122 180 116 180 L64 180 Q58 180 58 174 L58 124 Q58 104 70 92 Z" fill="url(#liquidBlue)"/>'
        '<path d="M68 82 L108 82 L110 92 Q122 104 122 124 L122 130 L58 130 L58 124 Q58 104 70 92 Z" fill="#FFFFFF" opacity=".35"/>'
        '<rect x="64" y="138" width="52" height="30" fill="url(#cylW)"/>'
        '<rect x="64" y="146" width="52" height="5" fill="#2763C4"/>'
        '<rect x="66" y="96" width="5" height="76" rx="2" fill="#FFFFFF" opacity=".35"/>'
    )

@drawing('car-care')
def car_care():
    cloth = ('<path d="M96 150 Q120 132 160 140 Q186 146 188 166 Q160 176 120 176 Q100 174 96 150 Z" fill="#E2B21E"/>'
             '<path d="M96 150 Q124 144 150 156 Q170 166 188 166" stroke="#8A6500" stroke-width="1.6" fill="none"/>'
             '<path d="M104 162 Q130 156 170 170" stroke="#FFE27D" stroke-width="2" fill="none" opacity=".8"/>')
    return floor(110, 184, 80, 7) + g(spray_bottle(), -16, 0) + cloth

@drawing('cleaners-polish')
def cleaners_polish():
    tin = (cyl(96, 128, 84, 40, 'cylS', 'steelL', 14)
           + '<ellipse cx="138" cy="128" rx="42" ry="14" fill="url(#steel)"/>'
           + '<ellipse cx="138" cy="128" rx="36" ry="11" fill="#E9C46A"/>'
           + '<ellipse cx="138" cy="128" rx="36" ry="11" fill="url(#gold)" opacity=".8"/>'
           + '<path d="M112 124 Q138 118 160 126" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".6"/>'
           + '<rect x="96" y="144" width="84" height="12" fill="#C9332A"/>')
    bottle = ('<path d="M44 66 L68 66 L68 56 L60 46 L52 46 L44 56 Z" fill="url(#cylD)"/>'
              '<rect x="54" y="34" width="4" height="14" fill="#1A1B1E"/>'
              '<path d="M30 92 Q30 72 50 66 L62 66 Q82 72 82 92 L82 172 Q82 180 74 180 L38 180 Q30 180 30 172 Z" fill="url(#cylR)"/>'
              '<rect x="30" y="110" width="52" height="40" fill="url(#cylW)"/>'
              '<path d="M38 122 h36 M38 132 h24" stroke="#A3221B" stroke-width="3"/>')
    return floor(104, 184, 84, 7) + bottle + tin

@drawing('air-fresheners')
def air_fresheners():
    return (floor(100, 184, 46, 6)
        + '<path d="M100 0 L100 52" stroke="#C9A066" stroke-width="2"/>'
        + '<path d="M100 0 L94 52 M100 0 L106 52" stroke="#A47A44" stroke-width="1" opacity=".6"/>'
        + cyl(84, 52, 32, 24, 'cylBr', 'wood', 6).replace('cylBr', 'cylBr')
        + '<ellipse cx="100" cy="52" rx="16" ry="6" fill="url(#wood)"/>'
        + '<rect x="90" y="74" width="20" height="10" fill="url(#cylC)"/>'
        + '<path d="M90 84 L110 84 L134 108 Q144 120 144 138 Q144 172 100 176 Q56 172 56 138 Q56 120 66 108 Z" fill="url(#cylT)"/>'
        + '<path d="M58 132 Q100 124 142 132 Q144 172 100 176 Q56 172 58 132 Z" fill="#B67810" opacity=".55"/>'
        + '<path d="M70 106 Q62 122 64 146" stroke="#FFFFFF" stroke-width="4" fill="none" opacity=".45" stroke-linecap="round"/>'
        + '<path d="M90 84 L110 84 L134 108 Q144 120 144 138 Q144 172 100 176 Q56 172 56 138 Q56 120 66 108 Z" fill="none" stroke="#FFE7A0" stroke-width="1" opacity=".6"/>')

# =====================================================================================
# More parts / fallback
# =====================================================================================
@drawing('part')
def part():
    # hex bolt with washer and nut
    bolt = (
        '<path d="M-14 -70 L14 -70 L18 -50 L-18 -50 Z" fill="url(#steel)"/>'
        + hexnut(0, -72, 40, 22)
        + '<rect x="-11" y="-50" width="22" height="104" fill="url(#cylS)"/>'
        + threads(-11, -10, 22, 64, 3.2)
    )
    nut = (hexnut(0, 0, 44, 22) + '<rect x="-22" y="0" width="44" height="3" fill="#FFFFFF" opacity=".4"/>')
    washer = '<ellipse cx="0" cy="0" rx="26" ry="9" fill="url(#steel)"/><ellipse cx="0" cy="0" rx="12" ry="4" fill="#0E0F10"/>'
    return floor(100, 184, 72, 7) + g(bolt, 76, 100, 1, -12) + g(washer, 146, 168) + g(nut, 146, 120)

@drawing('more-parts')
def more_parts():
    gear = []
    cx, cy, r = 0, 0, 46
    pts = []
    for k in range(48):
        a = math.radians(k * 7.5)
        rr = r if (k // 2) % 2 == 0 else r - 9
        pts.append(f'{f(cx + rr*math.cos(a))} {f(cy + rr*math.sin(a))}')
    gear.append(f'<path d="M{" L".join(pts)} Z" fill="#141517" transform="translate(4 5)"/>')
    gear.append(f'<path d="M{" L".join(pts)} Z" fill="url(#steel)"/>')
    gear.append(f'<circle r="{r-14}" fill="url(#steelD)"/><circle r="14" fill="#0E0F10"/><circle r="14" fill="none" stroke="#C3C7CB" stroke-width="2"/>')
    for a in range(0, 360, 60):
        x, y = polar(0, 0, 24, a)
        gear.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="4" fill="#1A1B1E"/>')
    return floor(100, 184, 76, 7) + g(''.join(gear), 74, 84) + g(part().replace(floor(100, 184, 72, 7), ''), 70, 40, .6)



# =====================================================================================
# Cooling and AC
# =====================================================================================
def _rad(x=0, y=0, cap=True):
    """Radiator, front view: black plastic side tanks, aluminium louvered core, hose necks, filler cap."""
    o = []
    o.append(f'<rect x="{x+49}" y="{y+60}" width="108" height="92" fill="#0A0B0C" transform="translate(3 4)"/>')
    # core: dark tube bed with bright louvers
    o.append(f'<rect x="{x+46}" y="{y+56}" width="110" height="94" fill="#2B2E32"/>')
    rows = ''.join(f'M{x+46} {y+58+k*3.2:.1f} H{x+156}' for k in range(28))
    o.append(f'<path d="{rows}" stroke="#C4C8CC" stroke-width="1.7" opacity=".85"/>')
    cols = ''.join(f'M{x+46+k*11} {y+56} V{y+150}' for k in range(1, 10))
    o.append(f'<path d="{cols}" stroke="#7B8086" stroke-width=".9" opacity=".5"/>')
    o.append(f'<rect x="{x+46}" y="{y+56}" width="110" height="94" fill="url(#sheen)"/>')
    o.append(f'<rect x="{x+46}" y="{y+56}" width="110" height="3" fill="#E9EBED" opacity=".5"/>')
    # side tanks
    o.append(f'<rect x="{x+22}" y="{y+50}" width="26" height="106" rx="7" fill="url(#cylD)"/>')
    o.append(f'<rect x="{x+154}" y="{y+50}" width="26" height="106" rx="7" fill="url(#cylD)"/>')
    for tx in (x+24, x+156):
        o.append(f'<path d="M{tx} {y+66}h22M{tx} {y+82}h22M{tx} {y+98}h22M{tx} {y+114}h22M{tx} {y+130}h22" stroke="#000" stroke-width="1" opacity=".5"/>')
    o.append(hl(x+26, y+56, 4, 94, .12, 2))
    # crimp seam
    o.append(f'<rect x="{x+46}" y="{y+54}" width="3" height="98" fill="#8A8F95"/><rect x="{x+153}" y="{y+54}" width="3" height="98" fill="#8A8F95"/>')
    # inlet neck (top left) and outlet neck (bottom right)
    o.append(f'<rect x="{x+26}" y="{y+34}" width="18" height="20" rx="2" fill="url(#cylD)"/>'
             f'<rect x="{x+23}" y="{y+34}" width="24" height="5" rx="2" fill="url(#cylS)"/>')
    o.append(f'<rect x="{x+176}" y="{y+120}" width="18" height="18" rx="2" fill="url(#plastic)"/>'
             f'<rect x="{x+190}" y="{y+117}" width="5" height="24" rx="2" fill="url(#steel)"/>')
    if cap:
        o.append(f'<rect x="{x+152}" y="{y+40}" width="20" height="14" rx="2" fill="url(#cylD)"/>'
                 f'<rect x="{x+149}" y="{y+30}" width="26" height="12" rx="3" fill="url(#cylG)"/>'
                 f'<path d="M{x+154} {y+32}v8M{x+158} {y+32}v8M{x+162} {y+32}v8M{x+166} {y+32}v8M{x+170} {y+32}v8" stroke="#6B5016" stroke-width=".9" opacity=".6"/>')
    # mounting pins
    o.append(f'<rect x="{x+98}" y="{y+42}" width="8" height="14" rx="2" fill="url(#steelD)"/><rect x="{x+98}" y="{y+150}" width="8" height="12" rx="2" fill="url(#steelD)"/>')
    return ''.join(o)

@drawing('radiators')
def radiators():
    return floor(100, 180, 78, 7) + g(_rad(), -2, 0, 1)

def _fan(cx, cy, R=46, blades=7, shroud=True):
    """Electric cooling fan in its plastic shroud, seen from the front."""
    o = []
    S = R + 10
    if shroud:
        o.append(f'<rect x="{cx-S+4}" y="{cy-S+5}" width="{2*S}" height="{2*S}" rx="10" fill="#050606"/>')
        o.append(f'<rect x="{cx-S}" y="{cy-S}" width="{2*S}" height="{2*S}" rx="10" fill="url(#plastic)"/>')
        o.append(f'<rect x="{cx-S+1}" y="{cy-S+1}" width="{2*S-2}" height="3" rx="1.5" fill="#6E7278" opacity=".5"/>')
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            o.append(f'<circle cx="{cx+sx*(S-6)}" cy="{cy+sy*(S-6)}" r="3" fill="#0A0B0C"/><circle cx="{cx+sx*(S-6)}" cy="{cy+sy*(S-6)}" r="1.2" fill="#6E7278"/>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="{R+2}" fill="#030404"/>')
    # stator spokes behind the blades
    for k in range(4):
        a = math.radians(k * 90 + 45)
        o.append(f'<path d="M{f(cx)} {f(cy)} L{f(cx+(R)*math.cos(a))} {f(cy+(R)*math.sin(a))}" stroke="#25272B" stroke-width="5"/>')
    inner = []
    for k in range(blades):
        a = k * 360 / blades
        inner.append(f'<g transform="rotate({f(a)})">'
                     f'<path d="M10 -5 C26 -16 {R-14} -17 {R-3} -8 C{R+1} -2 {R-2} 6 {R-8} 8 C{R-24} 6 24 10 10 7 Z" fill="url(#carbon)" stroke="#8A8F95" stroke-width=".6" stroke-opacity=".5"/>'
                     f'<path d="M14 -4 C28 -13 {R-16} -14 {R-8} -9" fill="none" stroke="#FFFFFF" stroke-width="1.4" opacity=".28"/></g>')
    o.append(f'<g transform="translate({cx} {cy})">' + ''.join(inner) + '</g>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="none" stroke="#2D3035" stroke-width="3.4"/>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="{R-1.5}" fill="none" stroke="#9AA0A6" stroke-width=".8" opacity=".5"/>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="13" fill="url(#cylD)"/><circle cx="{cx}" cy="{cy}" r="13" fill="none" stroke="#5C6066" stroke-width="1.4"/>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="5" fill="url(#steelL)"/>')
    return ''.join(o)

@drawing('cooling-fans')
def cooling_fans():
    return floor(100, 182, 70, 7) + _fan(100, 98, 52, 7)

@drawing('cooling-ac')
def cooling_ac():
    return (floor(100, 182, 80, 7)
        + g(_rad(), -4, 8, .86)
        + g(_fan(0, 0, 40, 7), 128, 120, .94))

@drawing('water-pumps')
def water_pumps():
    cx, cy = 98, 104
    o = [floor(100, 184, 70, 7)]
    # cast housing with ears and inlet snout
    ears = ''.join(f'<circle cx="{f(cx+66*math.cos(math.radians(a)))}" cy="{f(cy+66*math.sin(math.radians(a)))}" r="12" fill="url(#cylAl)"/>' for a in (-60, 60, 180))
    o.append(f'<circle cx="{cx+4}" cy="{cy+5}" r="62" fill="#0A0B0C"/>')
    o.append(ears)
    o.append(f'<path d="M{cx+30} {cy+38} L{cx+66} {cy+52} L{cx+72} {cy+34} L{cx+40} {cy+16} Z" fill="url(#cylAl)"/>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="60" fill="url(#discFace)"/>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="60" fill="none" stroke="#E9EBED" stroke-width="1.2" opacity=".6"/>')
    for a in (-60, 60, 180):
        x, y = polar(cx, cy, 66, a)
        o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="5" fill="#16181A"/><circle cx="{f(x)}" cy="{f(y)}" r="3" fill="url(#steelL)"/>')
    # gasket face, bolts and dark cavity
    o.append(f'<circle cx="{cx}" cy="{cy}" r="52" fill="url(#iron)" opacity=".9"/>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="46" fill="#08090A"/>')
    for a in range(0, 360, 45):
        x, y = polar(cx, cy, 54.5, a + 22)
        o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="2.6" fill="url(#steelL)" stroke="#2A2D31" stroke-width=".6"/>')
    # impeller: back plate plus curved vanes
    o.append(f'<circle cx="{cx}" cy="{cy}" r="38" fill="url(#steelD)"/>')
    vanes = []
    for k in range(8):
        vanes.append(f'<g transform="rotate({k*45})"><path d="M7 -3 C16 -4 24 -13 36 -22 L40 -16 C30 -8 22 4 8 5 Z" fill="url(#steel)" stroke="#2E3236" stroke-width=".7"/></g>')
    o.append(f'<g transform="translate({cx} {cy})">' + ''.join(vanes) + '</g>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="38" fill="none" stroke="#C3C7CB" stroke-width="1.6" opacity=".8"/>')
    o.append(f'<circle cx="{cx}" cy="{cy}" r="9" fill="url(#cylC)"/><circle cx="{cx}" cy="{cy}" r="3.4" fill="#16181A"/>')
    # pipe outlet
    o.append(f'<rect x="{cx+60}" y="{cy+24}" width="18" height="20" rx="3" transform="rotate(24 {cx+60} {cy+34})" fill="url(#cylAl)"/>')
    return ''.join(o)

@drawing('thermostats')
def thermostats():
    o = [floor(100, 184, 54, 6)]
    # brass capsule and spring below the flange
    o.append(coil(100, 88, 142, 21, 4.6, 5, '#C5C9CD', '#4A4E53', 4.4))
    o.append('<rect x="88" y="136" width="24" height="34" rx="3" fill="url(#cylG)"/>')
    o.append('<path d="M88 146h24M88 154h24" stroke="#6B5016" stroke-width="1" opacity=".6"/>')
    o.append('<rect x="95" y="168" width="10" height="9" rx="2" fill="url(#cylG)"/>')
    # frame arms rising from the flange to the valve cap
    o.append('<path d="M52 82 C58 52 74 40 100 38 C126 40 142 52 148 82" fill="none" stroke="#1B1D20" stroke-width="9"/>')
    o.append('<path d="M52 82 C58 52 74 40 100 38 C126 40 142 52 148 82" fill="none" stroke="url(#steel)" stroke-width="6"/>')
    o.append('<path d="M56 76 C62 52 76 44 98 42" fill="none" stroke="#FFFFFF" stroke-width="1.4" opacity=".5"/>')
    o.append('<ellipse cx="100" cy="40" rx="15" ry="5" fill="url(#cylC)"/>')
    # rubber seal ring and flange
    o.append('<ellipse cx="100" cy="90" rx="66" ry="17" fill="#07080A"/>')
    o.append('<ellipse cx="100" cy="86" rx="66" ry="17" fill="url(#rubber)"/>')
    o.append('<ellipse cx="100" cy="84" rx="58" ry="14" fill="url(#steel)"/>')
    o.append('<ellipse cx="100" cy="84" rx="40" ry="9" fill="url(#steelD)"/>')
    o.append('<ellipse cx="100" cy="82" rx="26" ry="6" fill="#0A0B0C"/>')
    o.append('<rect x="56" y="80" width="88" height="3" fill="#FFFFFF" opacity="0"/>')
    o.append('<circle cx="62" cy="84" r="2.4" fill="#16181A"/><circle cx="138" cy="84" r="2.4" fill="#16181A"/>')
    o.append('<path d="M64 74 Q100 66 136 74" fill="none" stroke="#FFFFFF" stroke-width="1.4" opacity=".4"/>')
    return ''.join(o)

@drawing('ac-parts')
def ac_parts():
    o = [floor(100, 184, 72, 7)]
    # compressor body: ribbed aluminium cylinder lying on its side, pulley and clutch plate on the left
    o.append('<rect x="76" y="62" width="82" height="86" rx="12" fill="#0A0B0C" transform="translate(4 5)"/>')
    o.append('<rect x="76" y="62" width="82" height="86" rx="12" fill="url(#cylAl)" transform="rotate(90 117 105) translate(0 0)" opacity="0"/>')
    o.append('<rect x="76" y="62" width="82" height="86" rx="12" fill="url(#steel)"/>')
    o.append('<path d="M92 62v86M104 62v86M116 62v86M128 62v86M140 62v86" stroke="#3E4247" stroke-width="2" opacity=".55"/>')
    o.append('<path d="M94 62v86M106 62v86M118 62v86M130 62v86M142 62v86" stroke="#FFFFFF" stroke-width="1" opacity=".5"/>')
    o.append('<rect x="150" y="72" width="14" height="66" rx="5" fill="url(#steelD)"/>')
    # mounting ears
    o.append('<path d="M80 62 L68 50 L84 46 L96 62 Z" fill="url(#steelD)"/><circle cx="76" cy="52" r="4" fill="#0E0F10"/>')
    o.append('<path d="M80 148 L68 160 L84 164 L96 148 Z" fill="url(#steelD)"/><circle cx="76" cy="158" r="4" fill="#0E0F10"/>')
    # port block on top with two O-ring ports
    o.append('<rect x="104" y="40" width="46" height="26" rx="4" fill="url(#steel)"/>')
    o.append('<rect x="104" y="40" width="46" height="5" rx="2" fill="#FFFFFF" opacity=".45"/>')
    for px in (116, 138):
        o.append(f'<circle cx="{px}" cy="52" r="7" fill="#0A0B0C"/><circle cx="{px}" cy="52" r="5" fill="url(#steelD)"/><circle cx="{px}" cy="52" r="7" fill="none" stroke="#5B4636" stroke-width="2"/>')
    # clutch assembly: grooved pulley, then the clutch plate and centre nut
    o.append('<rect x="42" y="56" width="36" height="98" rx="5" fill="url(#steelD)"/>')
    o.append(''.join(f'<rect x="{44+k*5}" y="56" width="2.4" height="98" fill="#0E0F10" opacity=".7"/>' for k in range(7)))
    o.append('<rect x="42" y="56" width="36" height="5" fill="#FFFFFF" opacity=".3"/>')
    o.append('<rect x="28" y="68" width="16" height="74" rx="4" fill="url(#steel)"/>')
    o.append('<rect x="20" y="92" width="10" height="26" rx="3" fill="url(#cylS)"/>')
    o.append('<rect x="28" y="68" width="16" height="4" fill="#FFFFFF" opacity=".5"/>')
    o.append('<path d="M96 108 h50" stroke="#D4F542" stroke-width="3" stroke-linecap="round" opacity=".9"/>')
    return ''.join(o)

@drawing('cooling-hoses')
def cooling_hoses():
    path = 'M36 58 C36 134 78 162 110 130 C136 104 168 98 168 152'
    o = [floor(100, 184, 70, 7)]
    # steel pipe stubs
    o.append('<rect x="24" y="36" width="24" height="26" rx="2" fill="url(#cylS)"/><rect x="21" y="36" width="30" height="5" rx="2" fill="url(#cylC)"/>')
    o.append('<rect x="156" y="146" width="24" height="26" rx="2" fill="url(#cylS)"/><rect x="153" y="168" width="30" height="5" rx="2" fill="url(#cylC)"/>')
    o.append(f'<path d="{path}" fill="none" stroke="#050606" stroke-width="28" transform="translate(3 4)"/>')
    o.append(f'<path d="{path}" fill="none" stroke="#17181B" stroke-width="26"/>')
    o.append(f'<path d="{path}" fill="none" stroke="#2F3237" stroke-width="18" transform="translate(-2 -2)"/>')
    o.append(f'<path d="{path}" fill="none" stroke="#08090A" stroke-width="26" stroke-dasharray="1.6 8" opacity=".75"/>')
    o.append(f'<path d="{path}" fill="none" stroke="#9AA0A6" stroke-width="2.4" opacity=".45" transform="translate(-6 -3)"/>')
    # worm-drive hose clamps
    for (x, y) in ((36, 66), (168, 140)):
        o.append(f'<rect x="{x-16}" y="{y-5}" width="32" height="10" rx="2" fill="url(#steel)"/>'
                 f'<path d="M{x-14} {y-1}h28M{x-14} {y+2}h28" stroke="#5E636A" stroke-width=".7" opacity=".7"/>'
                 f'<rect x="{x+9}" y="{y-9}" width="12" height="18" rx="2" fill="url(#steelD)"/>'
                 f'<circle cx="{x+15}" cy="{y}" r="3.2" fill="url(#steelL)" stroke="#2A2D31" stroke-width=".6"/>')
    return ''.join(o)


# =====================================================================================
# Engine parts
# =====================================================================================
def _piston(cx, top, w=72, h=84, rings=True):
    """Piston in side view: crown, ring lands with rings, skirt and the gudgeon pin bore. Axis vertical."""
    x = cx - w / 2
    o = []
    o.append(f'<path d="M{f(x)} {f(top+8)} L{f(x)} {f(top+h-6)} Q{f(x)} {f(top+h)} {f(x+8)} {f(top+h)} L{f(x+w-8)} {f(top+h)} Q{f(x+w)} {f(top+h)} {f(x+w)} {f(top+h-6)} L{f(x+w)} {f(top+8)} Z" fill="url(#cylAl)"/>')
    # crown face
    o.append(f'<ellipse cx="{f(cx)}" cy="{f(top+8)}" rx="{f(w/2)}" ry="{f(w*.15)}" fill="url(#steelL)"/>')
    o.append(f'<ellipse cx="{f(cx)}" cy="{f(top+8)}" rx="{f(w/2-9)}" ry="{f(w*.15-4)}" fill="#8F959B"/>')
    o.append(f'<ellipse cx="{f(cx-8)}" cy="{f(top+7)}" rx="{f(w*.2)}" ry="{f(w*.05)}" fill="#14161A" opacity=".7"/>')
    if rings:
        for k in range(3):
            y = top + 20 + k * 8.5
            o.append(f'<rect x="{f(x-.5)}" y="{f(y)}" width="{f(w+1)}" height="5.4" rx="2.4" fill="url(#steelD)"/>'
                     f'<rect x="{f(x+2)}" y="{f(y)}" width="{f(w-4)}" height="1.6" fill="#FFFFFF" opacity=".45"/>')
    # skirt with pin boss, graphite-coloured stripe
    o.append(f'<rect x="{f(x+4)}" y="{f(top+h*.52)}" width="{f(w-8)}" height="{f(h*.46)}" rx="4" fill="#3C3F44" opacity=".35"/>')
    o.append(f'<ellipse cx="{f(cx)}" cy="{f(top+h*.66)}" rx="{f(w*.15)}" ry="{f(w*.15)}" fill="#0C0D0F"/>')
    o.append(f'<ellipse cx="{f(cx)}" cy="{f(top+h*.66)}" rx="{f(w*.15)}" ry="{f(w*.15)}" fill="none" stroke="#C3C7CB" stroke-width="1.6"/>')
    o.append(f'<circle cx="{f(cx)}" cy="{f(top+h*.66)}" r="{f(w*.1)}" fill="url(#cylS)"/>')
    o.append(hl(x + 5, top + 14, 5, h - 22, .22, 2))
    return ''.join(o)

def _conrod(cx, y0, y1, big=22):
    """Connecting rod pointing down from a small end at y0 to a big end at y1."""
    o = []
    o.append(f'<path d="M{cx-9} {y0} L{cx+9} {y0} L{cx+12} {y1-big+4} L{cx-12} {y1-big+4} Z" fill="url(#cylS)"/>')
    # I-beam web recess
    o.append(f'<rect x="{cx-4}" y="{y0+10}" width="8" height="{y1-big-y0-8}" rx="3" fill="#2B2E32"/>')
    o.append(f'<rect x="{cx-4}" y="{y0+10}" width="2" height="{y1-big-y0-8}" fill="#9AA0A6" opacity=".5"/>')
    # big end with bearing cap and two bolts
    o.append(f'<circle cx="{cx}" cy="{y1}" r="{big}" fill="url(#steel)"/>')
    o.append(f'<circle cx="{cx}" cy="{y1}" r="{big-8}" fill="#0A0B0C"/>')
    o.append(f'<circle cx="{cx}" cy="{y1}" r="{big-8}" fill="none" stroke="#B26B45" stroke-width="2.6"/>')
    o.append(f'<path d="M{cx-big} {y1+6} H{cx+big}" stroke="#2A2D31" stroke-width="1.2"/>')
    for sx in (-1, 1):
        o.append(f'<rect x="{cx+sx*(big-6)-3.5}" y="{y1+6}" width="7" height="{big-4}" rx="2" fill="url(#steelD)"/>'
                 f'<circle cx="{cx+sx*(big-6)}" cy="{y1+big+1}" r="4.6" fill="url(#steelL)" stroke="#2A2D31" stroke-width=".7"/>')
    return ''.join(o)

@drawing('engine-parts')
def engine_parts():
    rod = _conrod(0, -27, 58, 21)
    # small end sits inside the piston, so draw the rod first
    body = rod + _piston(0, -80, 68, 80, True)
    return floor(100, 184, 54, 6) + g(body, 98, 92, .98, 14)

@drawing('pistons-rings')
def pistons_rings():
    o = [floor(100, 184, 72, 7)]
    o.append(g(_piston(0, 0, 70, 84, True), 66, 40, 1, -6))
    # a ring set lying flat: three open rings stacked in perspective
    for k, (yy, c) in enumerate(((150, 'steelD'), (140, 'steel'), (130, 'steelL'))):
        pass
    for yy in (162, 152, 142):
        o.append(f'<ellipse cx="142" cy="{yy+3}" rx="34" ry="11" fill="none" stroke="#050606" stroke-width="5"/>')
        o.append(f'<ellipse cx="142" cy="{yy}" rx="34" ry="11" fill="none" stroke="#9AA0A6" stroke-width="4.4"/>')
        o.append(f'<ellipse cx="142" cy="{yy-1}" rx="34" ry="11" fill="none" stroke="#F2F3F4" stroke-width="1.4" opacity=".8"/>')
        o.append(f'<path d="M168 {yy-5} l5 -1" stroke="#0A0B0C" stroke-width="3.4"/>')
    return ''.join(o)

@drawing('gaskets-seals')
def gaskets_seals():
    o = [floor(100, 178, 80, 7)]
    gx, gy, gw, gh = 14, 44, 160, 82
    # multi-layer steel head gasket: thickness edge, face, bores with eyelets
    o.append(f'<rect x="{gx}" y="{gy+5}" width="{gw}" height="{gh}" rx="12" fill="#2E3236"/>')
    o.append(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" rx="12" fill="url(#steel)"/>')
    o.append(f'<rect x="{gx+3}" y="{gy+3}" width="{gw-6}" height="{gh-6}" rx="10" fill="none" stroke="#6E7278" stroke-width="1" opacity=".7"/>')
    for i, bx in enumerate((42, 80, 118, 156)):
        by = gy + gh / 2
        o.append(f'<circle cx="{bx}" cy="{by}" r="19" fill="url(#steelD)"/>')
        o.append(f'<circle cx="{bx}" cy="{by}" r="15" fill="#0A0B0C"/>')
        o.append(f'<circle cx="{bx}" cy="{by}" r="16.5" fill="none" stroke="#D5D8DB" stroke-width="2.2"/>')
        o.append(f'<circle cx="{bx}" cy="{by}" r="19" fill="none" stroke="#2E3236" stroke-width=".8"/>')
        for sy in (-1, 1):
            o.append(f'<circle cx="{bx+19}" cy="{by+sy*26}" r="3.6" fill="#0A0B0C"/>' if bx < 156 else '')
    for bx in (24, 61, 99, 137, 172):
        for by in (gy + 12, gy + gh - 12):
            o.append(f'<circle cx="{bx}" cy="{by}" r="4" fill="#0A0B0C"/><circle cx="{bx}" cy="{by}" r="4" fill="none" stroke="#CDD0D3" stroke-width="1.2"/>')
    # small coolant / oil passages
    for px in (61, 99, 137):
        o.append(f'<ellipse cx="{px}" cy="{gy+gh/2}" rx="4" ry="6" fill="#0A0B0C"/>')
    o.append(f'<path d="M26 {gy+7} H172" stroke="#FFFFFF" stroke-width="1.4" opacity=".55"/>')
    # radial lip seal in front, rubber with a steel case
    sx, sy = 148, 148
    o.append(f'<ellipse cx="{sx+3}" cy="{sy+5}" rx="30" ry="24" fill="#050606"/>')
    o.append(f'<circle cx="{sx}" cy="{sy}" r="27" fill="url(#rubber)"/>')
    o.append(f'<circle cx="{sx}" cy="{sy}" r="22" fill="url(#steel)"/>')
    o.append(f'<circle cx="{sx}" cy="{sy}" r="15" fill="url(#plastic)"/>')
    o.append(f'<circle cx="{sx}" cy="{sy}" r="11" fill="#07080A"/>')
    o.append(f'<circle cx="{sx}" cy="{sy}" r="13" fill="none" stroke="#9AA0A6" stroke-width="1.6"/>')
    o.append(f'<circle cx="{sx}" cy="{sy}" r="27" fill="none" stroke="#5C6066" stroke-width=".8" opacity=".6"/>')
    return ''.join(o)

def _valve(cx, top, L=84):
    o = []
    o.append(f'<path d="M{cx-2.8} {top} L{cx-2.8} {top+L-20} C{cx-3} {top+L-10} {cx-9} {top+L-6} {cx-21} {top+L} L{cx-21} {top+L+5} Q{cx} {top+L+10} {cx+21} {top+L+5} L{cx+21} {top+L} C{cx+9} {top+L-6} {cx+3} {top+L-10} {cx+2.8} {top+L-20} L{cx+2.8} {top} Z" fill="url(#cylS)"/>')
    o.append(f'<ellipse cx="{cx}" cy="{top+L+4}" rx="21" ry="5" fill="url(#steelD)"/>')
    o.append(f'<path d="M{cx-21} {top+L+5} Q{cx} {top+L+10} {cx+21} {top+L+5}" fill="none" stroke="#F2F3F4" stroke-width="1" opacity=".6"/>')
    # keeper grooves and chamfered tip
    for k in range(3):
        o.append(f'<rect x="{cx-3.2}" y="{top+5+k*3.4}" width="6.4" height="1.6" fill="#2A2D31"/>')
    o.append(f'<rect x="{cx-2.8}" y="{top}" width="5.6" height="3" fill="#F2F3F4" opacity=".6"/>')
    # hardened stem tip band
    o.append(f'<rect x="{cx-3}" y="{top+30}" width="6" height="2" fill="#B26B45" opacity=".9"/>')
    return ''.join(o)

@drawing('valves-camshafts')
def valves_camshafts():
    o = [floor(100, 184, 72, 7)]
    # camshaft along the top, tilted slightly
    cam = []
    cam.append('<rect x="-84" y="-5" width="168" height="10" rx="3" fill="url(#steel)"/>')
    for jx in (-70, -20, 30, 76):
        cam.append(f'<rect x="{jx-6}" y="-8" width="12" height="16" rx="2" fill="url(#steelD)"/><rect x="{jx-6}" y="-8" width="12" height="3" fill="#FFFFFF" opacity=".4"/>')
    for lx, ry, off in ((-50, 15, -5), (-38, 13, 4), (0, 16, -6), (12, 12, 5), (52, 15, -4), (64, 14, 5)):
        cam.append(f'<ellipse cx="{lx}" cy="{off}" rx="4.6" ry="{ry}" fill="#1A1C1F" transform="translate(1.5 2)"/>')
        cam.append(f'<ellipse cx="{lx}" cy="{off}" rx="4.6" ry="{ry}" fill="url(#cylS)"/>')
    # drive gear / sprocket on the end
    cam.append('<rect x="82" y="-14" width="10" height="28" rx="3" fill="url(#steelD)"/>')
    cam.append('<rect x="92" y="-3" width="8" height="6" rx="1" fill="url(#steel)"/>')
    o.append(g(''.join(cam), 98, 52, .86, -5))
    o.append(_valve(70, 82, 82))
    o.append(_valve(128, 76, 82))
    return ''.join(o)

@drawing('fuel-injectors')
def fuel_injectors():
    b = []
    # spray fan from the nozzle
    # nozzle tip and lower o-ring
    b.append('<rect x="-4.5" y="36" width="9" height="26" rx="2" fill="url(#cylG)"/>')
    b.append('<rect x="-6.5" y="30" width="13" height="8" rx="3" fill="#3B2B1D"/><rect x="-6.5" y="30" width="13" height="2" rx="1" fill="#8B6B4A" opacity=".7"/>')
    # body
    b.append('<rect x="-8.5" y="-34" width="17" height="66" rx="2" fill="url(#cylS)"/>')
    b.append('<rect x="-8.5" y="-6" width="17" height="3" fill="#2A2D31"/><rect x="-8.5" y="8" width="17" height="3" fill="#2A2D31"/>')
    b.append('<rect x="-8.5" y="-22" width="17" height="10" fill="url(#cylD)"/>')
    # top o-ring and fuel inlet neck
    b.append('<rect x="-7.5" y="-46" width="15" height="14" rx="2" fill="url(#cylC)"/>')
    b.append('<rect x="-9.5" y="-52" width="19" height="8" rx="3.5" fill="#3B2B1D"/><rect x="-9.5" y="-52" width="19" height="2" rx="1" fill="#8B6B4A" opacity=".7"/>')
    # electrical connector: black plastic shroud with two pins
    b.append('<path d="M-15 -38 L-34 -38 L-34 -62 L-15 -62 Z" fill="url(#cylD)" transform="translate(0 0)"/>')
    b.append('<rect x="-34" y="-62" width="20" height="24" rx="3" fill="url(#plastic)"/>')
    b.append('<rect x="-32" y="-59" width="16" height="18" rx="2" fill="#050607"/>')
    b.append('<rect x="-30" y="-55" width="2.6" height="10" fill="#C79B3C"/><rect x="-23" y="-55" width="2.6" height="10" fill="#C79B3C"/>')
    b.append('<rect x="-36" y="-52" width="3" height="10" rx="1" fill="#6E7278"/>')
    b.append('<rect x="-34" y="-62" width="20" height="2.6" rx="1" fill="#8A8F95" opacity=".6"/>')
    b.append('<rect x="-14" y="-40" width="10" height="5" fill="#16181A"/>')
    return floor(100, 184, 40, 5) + g(''.join(b), 98, 98, 1.12, 28)

@drawing('turbochargers')
def turbochargers():
    o = [floor(100, 184, 72, 7)]
    # exhaust outlet pipe and turbine housing (cast iron, behind and to the right)
    o.append('<rect x="118" y="132" width="44" height="40" rx="3" fill="url(#iron)" transform="rotate(-8 140 150)"/>')
    o.append('<rect x="112" y="166" width="56" height="9" rx="2" fill="url(#steelD)" transform="rotate(-8 140 170)"/>')
    o.append('<circle cx="124" cy="96" r="44" fill="#07080A" transform="translate(4 5)"/>')
    o.append('<circle cx="124" cy="96" r="44" fill="url(#iron)"/>')
    o.append('<path d="M124 96 m0 -40 a40 40 0 1 1 -40 40 a30 30 0 0 1 30 -30 a20 20 0 0 1 20 20" fill="none" stroke="#8C5C3E" stroke-width="1.6" opacity=".5"/>')
    o.append('<circle cx="124" cy="96" r="44" fill="none" stroke="#9A6A4A" stroke-width="2" opacity=".5"/>')
    for a in range(0, 360, 72):
        x, y = polar(124, 96, 36, a + 20)
        o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="2.6" fill="url(#steelD)"/>')
    # compressor volute (aluminium) with tangential outlet
    o.append('<path d="M82 52 C42 50 24 84 30 112 C36 144 64 158 92 154 C120 150 134 128 132 102 C130 86 124 70 120 60 L160 40 L172 66 L134 82 Z" fill="#050606" transform="translate(4 5)"/>')
    o.append('<path d="M82 52 C42 50 24 84 30 112 C36 144 64 158 92 154 C120 150 134 128 132 102 C130 86 124 70 120 60 L160 40 L172 66 L134 82 C130 70 108 52 82 52 Z" fill="url(#discFace)"/>')
    o.append('<path d="M82 52 C42 50 24 84 30 112" fill="none" stroke="#FFFFFF" stroke-width="1.6" opacity=".7"/>')
    o.append('<path d="M40 100 C44 74 64 62 86 64" fill="none" stroke="#6E7278" stroke-width="1.2" opacity=".6"/>')
    # outlet flange
    o.append('<path d="M150 36 L178 66 L170 72 L142 42 Z" fill="url(#steel)" stroke="#3E4247" stroke-width=".8"/>')
    # inlet bore and compressor wheel
    o.append('<circle cx="82" cy="104" r="40" fill="url(#steelD)"/>')
    o.append('<circle cx="82" cy="104" r="35" fill="#050607"/>')
    wheel = []
    for k in range(10):
        wheel.append(f'<g transform="rotate({k*36})"><path d="M5 -2 C14 -4 24 -12 31 -22 L35 -17 C28 -8 20 3 6 5 Z" fill="url(#steel)" stroke="#2E3236" stroke-width=".6"/></g>')
    o.append('<g transform="translate(82 104)">' + ''.join(wheel) + '</g>')
    o.append('<circle cx="82" cy="104" r="35" fill="none" stroke="#C3C7CB" stroke-width="1.4" opacity=".7"/>')
    o.append('<circle cx="82" cy="104" r="9" fill="url(#cylC)"/><circle cx="82" cy="104" r="3.5" fill="#16181A"/>')
    for a in range(0, 360, 60):
        x, y = polar(82, 104, 44, a + 30)
        o.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="2.3" fill="url(#steelL)" stroke="#2A2D31" stroke-width=".5"/>')
    return ''.join(o)

@drawing('engine-bearings')
def engine_bearings():
    def shell(cx, cy):
        # a half-shell resting on its split face, seen from above the front: thickness edge, steel back, lining
        t = [f'<g transform="translate({cx} {cy}) scale(1 .66)">']
        t.append(f'<g transform="translate(0 12)">{arc_band(0, 0, 38, 58, 0, 180, "#0C0D0F")}</g>')
        t.append(f'<g transform="translate(0 6)">{arc_band(0, 0, 38, 58, 0, 180, "url(#steelD)")}</g>')
        t.append(arc_band(0, 0, 38, 58, 0, 180, 'url(#steel)'))
        t.append(arc_band(0, 0, 38, 49, 0, 180, 'url(#copper)'))
        t.append(arc_band(0, 0, 40, 43, 6, 174, '#F2C9A8'))
        t.append('<path d="M-40 0 H-30 M30 0 H40" stroke="#E9EBED" stroke-width="2"/>')
        t.append('</g>')
        # locating tab and oil hole on the lining
        t.append(f'<rect x="{cx-61}" y="{cy-2}" width="9" height="6" rx="1" fill="url(#steel)"/>')
        t.append(f'<ellipse cx="{cx}" cy="{cy+31}" rx="4.4" ry="2.6" fill="#14100C"/>')
        return ''.join(t)
    return floor(100, 182, 74, 7) + shell(80, 82) + shell(116, 138)

@drawing('oil-coolers')
def oil_coolers():
    o = [floor(100, 178, 74, 7)]
    o.append('<rect x="40" y="62" width="130" height="84" rx="6" fill="#050606" transform="translate(4 5)"/>')
    # braided hose stubs and fittings (left side)
    for yy in (84, 124):
        o.append(f'<rect x="12" y="{yy-9}" width="38" height="18" rx="4" fill="#0B0C0D"/>')
        o.append(f'<rect x="12" y="{yy-7}" width="38" height="14" rx="3" fill="#C3C7CB" stroke-dasharray="1.6 1.6" stroke="#0B0C0D" stroke-width="14" opacity="0"/>')
        o.append(f'<rect x="14" y="{yy-6}" width="30" height="12" rx="3" fill="url(#steelD)"/>')
        o.append(f'<path d="M16 {yy-6}v12M20 {yy-6}v12M24 {yy-6}v12M28 {yy-6}v12M32 {yy-6}v12M36 {yy-6}v12M40 {yy-6}v12" stroke="#C3C7CB" stroke-width=".9" opacity=".7"/>')
        o.append(f'<rect x="42" y="{yy-11}" width="12" height="22" rx="3" fill="url(#red)"/><rect x="42" y="{yy-11}" width="12" height="3" rx="1" fill="#FFFFFF" opacity=".4"/>')
    # core with end plates
    o.append('<rect x="52" y="58" width="108" height="92" rx="5" fill="#2B2E32"/>')
    rows = ''.join(f'M52 {60+k*3.4:.1f} H160' for k in range(27))
    o.append(f'<path d="{rows}" stroke="#C4C8CC" stroke-width="1.8" opacity=".9"/>')
    o.append('<rect x="52" y="58" width="108" height="92" rx="5" fill="url(#sheen)"/>')
    o.append('<rect x="48" y="54" width="116" height="7" rx="3" fill="url(#steel)"/><rect x="48" y="147" width="116" height="7" rx="3" fill="url(#steelD)"/>')
    o.append('<rect x="48" y="54" width="7" height="100" rx="3" fill="url(#cylAl)"/><rect x="157" y="54" width="7" height="100" rx="3" fill="url(#cylAl)"/>')
    # mounting brackets
    o.append('<path d="M164 70 h18 v10 h-18 Z M164 130 h18 v10 h-18 Z" fill="url(#steelD)"/><circle cx="176" cy="75" r="2.4" fill="#0E0F10"/><circle cx="176" cy="135" r="2.4" fill="#0E0F10"/>')
    return ''.join(o)


# =====================================================================================
# Cables (one coiled-cable base, different end fittings)
# =====================================================================================
_LOOP = 'M38 130 C38 100 20 62 68 46 C116 30 172 56 158 106 C148 142 92 150 84 114 C80 92 106 80 122 96'
_LOOP_A0, _LOOP_A1 = 90, 49          # outward direction (degrees) at the start and the end of _LOOP

def _sheath(path, w=9, col='#2B2E32'):
    return (f'<path d="{path}" fill="none" stroke="#050606" stroke-width="{w+2}" stroke-linecap="round" transform="translate(2.5 3.5)"/>'
            f'<path d="{path}" fill="none" stroke="#08090A" stroke-width="{w+1}" stroke-linecap="round"/>'
            f'<path d="{path}" fill="none" stroke="{col}" stroke-width="{w-2.5}" stroke-linecap="round" transform="translate(-.8 -.9)"/>'
            f'<path d="{path}" fill="none" stroke="#08090A" stroke-width="{w-2}" stroke-dasharray="1 2.6" opacity=".55"/>'
            f'<path d="{path}" fill="none" stroke="#9AA0A6" stroke-width="1.2" stroke-linecap="round" opacity=".45" transform="translate(-2.2 -2.4)"/>')

def _wire(L, w=2.2):
    return f'<rect x="0" y="{-w/2}" width="{L}" height="{w}" fill="url(#steel)"/>'

def _ferrule(x, L=12, h=13):
    return (f'<rect x="{x}" y="{-h/2}" width="{L}" height="{h}" rx="2" fill="url(#steel)"/>'
            f'<rect x="{x}" y="{-h/2}" width="{L}" height="2.4" fill="#FFFFFF" opacity=".5"/>'
            f'<rect x="{x+2}" y="{-h/2}" width="1.4" height="{h}" fill="#2A2D31" opacity=".6"/>')

def _nipple(x, L=10, h=9, fill='gold'):
    return (f'<rect x="{x}" y="{-h/2}" width="{L}" height="{h}" rx="2.4" fill="url(#{fill})"/>'
            f'<rect x="{x}" y="{-h/2}" width="{L}" height="1.8" rx="1" fill="#FFFFFF" opacity=".5"/>')

def _nut(x, L=7, h=16):
    return (f'<rect x="{x}" y="{-h/2}" width="{L}" height="{h}" rx="1.4" fill="url(#steel)" stroke="#2E3236" stroke-width=".7"/>'
            f'<rect x="{x}" y="{-h/2+4}" width="{L}" height=".9" fill="#2E3236" opacity=".7"/><rect x="{x}" y="{h/2-4.5}" width="{L}" height=".9" fill="#2E3236" opacity=".7"/>')

def _threaded(x, L=26, h=9):
    return (f'<rect x="{x}" y="{-h/2}" width="{L}" height="{h}" fill="url(#steelD)"/>'
            + ''.join(f'<path d="M{x+k*2.8+1} {-h/2}l1.6 {h}" stroke="#D5D8DB" stroke-width=".9" opacity=".8"/>' for k in range(int(L/2.8))))

def _end_adjuster():
    return _ferrule(0, 10, 13) + _threaded(10, 24) + _nut(15) + _nut(25) + _wire(8).replace('<rect x="0"', '<rect x="34"') + _nipple(40, 10, 9)

def _end_barrel():
    return _wire(30) + _ferrule(0, 11, 13) + _nipple(26, 10, 10)

def _end_tpull():
    # T-handle pull, oxide red grip
    return (_ferrule(0, 11, 13) + _wire(26) + '<rect x="24" y="-14" width="10" height="28" rx="4" fill="url(#cylR)" transform="rotate(0)"/>'
            .replace('url(#cylR)', 'url(#red)') + '<rect x="25" y="-14" width="3" height="28" rx="1.4" fill="#FFFFFF" opacity=".35"/>'
            + '<rect x="34" y="-3" width="6" height="6" fill="#3A3D42"/>')

def _end_hook():
    return (_ferrule(0, 11, 13) + _wire(18)
            + '<path d="M18 0 L30 0 C40 0 40 -13 30 -13 C25 -13 24 -8 27 -6" fill="none" stroke="#111214" stroke-width="5.6" stroke-linecap="round"/>'
            + '<path d="M18 0 L30 0 C40 0 40 -13 30 -13 C25 -13 24 -8 27 -6" fill="none" stroke="#C3C7CB" stroke-width="3.4" stroke-linecap="round"/>')

def _end_ball():
    # plastic ball socket on a threaded rod, rubber boot behind
    boot = ''.join(f'<rect x="{1+k*4}" y="{-8+k*.3}" width="3.2" height="{16-k*.6}" rx="1.4" fill="url(#rubber)"/>' for k in range(5))
    return (boot + _ferrule(20, 8, 12) + _threaded(28, 14, 6)
            + '<circle cx="52" cy="0" r="11" fill="url(#plastic)"/><circle cx="52" cy="0" r="11" fill="none" stroke="#6E7278" stroke-width=".9" opacity=".7"/>'
            + '<rect x="42" y="-4" width="12" height="8" fill="#17181B"/><circle cx="55" cy="0" r="7.4" fill="url(#steelL)" stroke="#3E4247" stroke-width=".8"/><circle cx="55" cy="0" r="2.4" fill="#0E0F10"/>')

def _end_lever():
    # push-in clip and a small pull lever, for the fuel lid release
    return (_ferrule(0, 9, 11) + _wire(14)
            + '<path d="M14 0 L34 -9 L40 -2 L22 6 Z" fill="url(#plastic)" stroke="#6E7278" stroke-width=".8"/>'
            + '<circle cx="36" cy="-5" r="2.2" fill="url(#steelL)"/>'
            + '<rect x="42" y="-8" width="16" height="16" rx="3" fill="url(#plastic)"/><path d="M45 -4h10M45 0h10M45 4h10" stroke="#8A8F95" stroke-width=".9" opacity=".7"/>')

def _end_knurled():
    # speedometer cable: knurled steel nut and the square drive tip
    kn = ''.join(f'<rect x="{3+k*2}" y="-9" width=".9" height="18" fill="#2E3236" opacity=".7"/>' for k in range(5))
    return (_ferrule(0, 3, 9) + '<rect x="2" y="-9" width="14" height="18" rx="2" fill="url(#steel)"/>' + kn
            + '<rect x="16" y="-5" width="8" height="10" fill="url(#steelD)"/>'
            + '<rect x="24" y="-2.8" width="12" height="5.6" fill="url(#steel)"/><rect x="24" y="-2.8" width="12" height="1.4" fill="#FFFFFF" opacity=".6"/>')

def _end_plain():
    return _wire(24) + _ferrule(0, 10, 12) + _nipple(20, 8, 8, 'steelD')

def _place(end, x, y, ang):
    return f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)})">{end}</g>'

def _cable_art(end_a, end_b, w=9, extra='', path=_LOOP, a0=_LOOP_A0, a1=_LOOP_A1, p0=(38, 130), p1=(122, 96)):
    return (floor(100, 182, 70, 7) + _sheath(path, w) + extra
            + _place(end_a, p0[0], p0[1], a0) + _place(end_b, p1[0], p1[1], a1))

@drawing('cables')
def cables():
    return _cable_art(_end_adjuster(), _end_barrel(), 9)

@drawing('accelerator-cables')
def accelerator_cables():
    # throttle end: adjuster; pedal end: wire with a barrel nipple
    return _cable_art(_end_adjuster(), _end_barrel(), 8)

@drawing('bonnet-boot-cables')
def bonnet_boot_cables():
    return _cable_art(_end_tpull(), _end_hook(), 9)

@drawing('fuel-lid-cables')
def fuel_lid_cables():
    short = 'M30 108 C30 74 50 52 92 52 C130 52 148 74 148 100'
    return _cable_art(_end_lever(), _end_hook(), 8, path=short, a0=90, a1=90, p0=(30, 108), p1=(148, 100))

@drawing('gear-shift-cables')
def gear_shift_cables():
    pa = 'M40 122 C40 90 28 56 68 44 C108 32 156 54 148 92 C142 118 112 124 102 106'
    pb = 'M70 132 C70 102 60 76 90 66 C118 58 140 76 132 98'
    out = floor(100, 182, 70, 7)
    out += _sheath(pa, 11) + _place(_end_ball(), 40, 122, 90) + _place(_end_ball(), 102, 106, 62)
    out += _sheath(pb, 11) + _place(_end_ball(), 70, 132, 90) + _place(_end_ball(), 132, 98, 110)
    return out

@drawing('speedometer-cables')
def speedometer_cables():
    return _cable_art(_end_knurled(), _end_knurled(), 6)

@drawing('other-cables')
def other_cables():
    clips = ''.join(f'<rect x="{x-6}" y="{y-3}" width="12" height="6" rx="2" fill="#E9EBED" opacity=".0"/>' for x, y in ())
    ties = (f'<g transform="translate(66 46) rotate(-18)"><rect x="-3" y="-8" width="6" height="16" rx="2" fill="url(#steelL)" stroke="#6E7278" stroke-width=".6"/></g>'
            f'<g transform="translate(158 106) rotate(-12)"><rect x="-3" y="-8" width="6" height="16" rx="2" fill="url(#steelL)" stroke="#6E7278" stroke-width=".6"/></g>')
    return _cable_art(_end_plain(), _end_plain(), 8, extra=ties)

# =====================================================================================
# Body parts
# =====================================================================================
def _paint_gloss(path, tx=0, ty=0):
    return f'<path d="{path}" fill="url(#sheen)"/>'

@drawing('bumpers-grilles')
def bumpers_grilles():
    shell = 'M10 108 C10 84 24 70 46 66 L154 66 C176 70 190 84 190 108 L190 138 C190 150 182 156 170 156 L30 156 C18 156 10 150 10 138 Z'
    o = [floor(100, 178, 84, 7)]
    o.append(f'<path d="{shell}" fill="#050606" transform="translate(3 5)"/>')
    o.append(f'<path d="{shell}" fill="url(#paintS)"/>')
    # upper grille: dark opening, chrome surround, horizontal slats
    o.append('<rect x="56" y="76" width="88" height="34" rx="8" fill="url(#cylC)" opacity="1"/>')
    o.append('<rect x="60" y="80" width="80" height="26" rx="6" fill="#08090A"/>')
    o.append(''.join(f'<rect x="62" y="{82+k*6}" width="76" height="3" rx="1.4" fill="url(#steel)"/>' for k in range(4)))
    o.append('<path d="M60 80 H140" stroke="#FFFFFF" stroke-width="1" opacity=".5"/>')
    # lower intake with mesh
    o.append('<path d="M58 122 L142 122 L152 148 L48 148 Z" fill="#08090A"/>')
    o.append('<path d="M58 122 L142 122 L152 148 L48 148 Z" fill="none" stroke="#5C6066" stroke-width="1.4"/>')
    mesh = ''.join(f'M{52+k*8} 122 L{44+k*9} 148' for k in range(0, 12)) + ''.join(f'M54 {y} H146' for y in (130, 138))
    o.append(f'<path d="{mesh}" stroke="#4A4E53" stroke-width="1"/>')
    # fog lamp recesses and side intake slots
    for cx in (28, 172):
        o.append(f'<circle cx="{cx}" cy="124" r="12" fill="#0A0B0C"/><circle cx="{cx}" cy="124" r="10" fill="url(#reflector)"/><circle cx="{cx}" cy="124" r="12" fill="none" stroke="#C3C7CB" stroke-width="1.6"/>')
    # badge and the crease line, and a lower lip
    o.append('<ellipse cx="100" cy="72" rx="7" ry="3.6" fill="url(#steel)" stroke="#3E4247" stroke-width=".7"/>')
    o.append(f'<path d="M24 94 C44 86 60 84 70 84" stroke="#FFFFFF" stroke-width="1.6" opacity=".7" fill="none"/>')
    o.append('<path d="M18 150 L182 150 L176 158 C172 160 28 160 24 158 Z" fill="#17181B"/>')
    o.append(f'<path d="{shell}" fill="url(#sheen)"/>')
    return ''.join(o)

@drawing('body-parts')
def body_parts():
    # a car door in oxide-red paint with its window, handle and mirror
    door = 'M26 84 C26 70 36 62 50 60 L134 54 C150 54 166 66 172 82 L178 98 L178 160 C178 166 174 170 168 170 L36 170 C30 170 26 166 26 160 Z'
    o = [floor(100, 184, 78, 7)]
    o.append(f'<path d="{door}" fill="#050606" transform="translate(4 5)"/>')
    o.append(f'<path d="{door}" fill="url(#paintR)"/>')
    # window opening with tinted glass and a black frame
    win = 'M42 84 C42 76 46 72 54 71 L132 66 C142 66 152 74 156 88 L42 92 Z'
    o.append(f'<path d="{win}" fill="#08090A"/>')
    o.append('<path d="M46 86 L50 76 L130 71 C138 71 146 78 150 88 Z" fill="url(#glassT)"/>')
    o.append('<path d="M60 86 L74 74 L84 73 L70 87 Z M88 86 L102 72 L108 72 L94 86 Z" fill="#FFFFFF" opacity=".28"/>')
    # character line, panel gaps and the handle
    o.append('<path d="M30 118 L176 108" stroke="#FFFFFF" stroke-width="1.6" opacity=".45" fill="none"/>')
    o.append('<path d="M30 121 L176 111" stroke="#000" stroke-width="1.6" opacity=".4" fill="none"/>')
    o.append('<path d="M176 98 V164" stroke="#1A0705" stroke-width="2.4"/>')
    o.append('<path d="M28 160 H176" stroke="#1A0705" stroke-width="1.2" opacity=".6"/>')
    o.append('<rect x="108" y="100" width="34" height="8" rx="4" fill="#0A0B0C"/><rect x="110" y="99" width="30" height="7" rx="3.5" fill="url(#steel)"/>')
    o.append('<circle cx="146" cy="104" r="3" fill="url(#steelD)"/>')
    # mirror
    o.append('<path d="M34 78 L22 74 Q16 74 16 82 L16 92 Q16 100 24 98 L36 92 Z" fill="url(#paintR)" stroke="#1A0705" stroke-width=".8"/>')
    o.append('<path d="M16 80 Q15 88 20 94" stroke="#FFFFFF" stroke-width="1.2" opacity=".5" fill="none"/>')
    o.append(f'<path d="{door}" fill="url(#sheen)"/>')
    return ''.join(o)

@drawing('body-panels')
def body_panels():
    # front fender in muted deep-blue paint, with the wheel arch and side-marker opening
    fender = 'M16 152 L16 112 C16 84 36 66 64 60 L128 48 C154 44 178 58 184 84 L184 150 C184 154 180 156 176 156 L112 156 C108 128 80 112 60 126 C50 134 48 144 48 156 L22 156 C18 156 16 154 16 152 Z'
    o = [floor(100, 182, 78, 7)]
    o.append(f'<path d="{fender}" fill="#050606" transform="translate(4 5)"/>')
    o.append(f'<path d="{fender}" fill="url(#paintB)"/>')
    # wheel arch lip (rolled edge)
    o.append('<path d="M48 156 C48 144 50 134 60 126 C80 112 108 128 112 156" fill="none" stroke="#0E1625" stroke-width="5"/>')
    o.append('<path d="M52 152 C52 142 54 136 62 130 C80 118 104 130 108 152" fill="none" stroke="#9FB4D2" stroke-width="1.2" opacity=".6"/>')
    # character line and a highlight along the top
    o.append('<path d="M20 110 C40 98 70 92 100 90 L180 96" stroke="#FFFFFF" stroke-width="1.6" opacity=".4" fill="none"/>')
    o.append('<path d="M20 114 C40 102 70 96 100 94 L180 100" stroke="#000" stroke-width="1.6" opacity=".4" fill="none"/>')
    o.append('<path d="M34 86 C48 72 72 66 100 62 L132 56" stroke="#FFFFFF" stroke-width="3" opacity=".35" fill="none" stroke-linecap="round"/>')
    # side marker / indicator opening
    o.append('<rect x="62" y="104" width="24" height="9" rx="4.5" fill="#08090A"/><rect x="64" y="106" width="20" height="5" rx="2.5" fill="url(#lensAmber)"/>')
    # panel gap where the fender meets the door
    o.append('<path d="M172 82 V152" stroke="#0A1020" stroke-width="2.2"/><path d="M174 82 V152" stroke="#FFFFFF" stroke-width=".8" opacity=".35"/>')
    o.append(''.join(f'<circle cx="182" cy="{y}" r="0" />' for y in ()))
    o.append(f'<path d="{fender}" fill="url(#sheen)"/>')
    return ''.join(o)

@drawing('windshields-glass')
def windshields_glass():
    shape = 'M30 56 C60 46 140 46 170 56 L190 144 C190 150 186 152 180 152 C150 142 50 142 20 152 C14 152 10 150 10 144 Z'
    o = [floor(100, 178, 84, 7)]
    o.append(f'<path d="{shape}" fill="#050606" transform="translate(3 6)" opacity=".6"/>')
    # black ceramic frit border, then the glass
    o.append(f'<path d="{shape}" fill="#0B0C0E"/>')
    inner = 'M40 66 C66 58 134 58 160 66 L178 138 C150 130 50 130 22 138 Z'
    o.append(f'<path d="{inner}" fill="url(#glassT)"/>')
    o.append(f'<path d="{inner}" fill="url(#sky)" opacity=".28"/>')
    # frit dot fade at the top edge
    dots = ''.join(f'<circle cx="{44+i*8+(j%2)*4}" cy="{61+j*3}" r="{1.4-j*.25:.2f}" fill="#0B0C0E"/>' for j in range(4) for i in range(15))
    o.append(dots)
    # tinted band at the top of the glass
    o.append('<path d="M42 70 C68 62 132 62 158 70 L162 82 C136 74 64 74 38 82 Z" fill="#2F6B5C" opacity=".5"/>')
    # reflections
    o.append('<path d="M52 128 L84 66 L98 66 L66 128 Z" fill="#FFFFFF" opacity=".32"/>')
    o.append('<path d="M106 130 L128 66 L136 66 L118 130 Z" fill="#FFFFFF" opacity=".2"/>')
    # rear-view mirror mount, sensor patch and sticker
    o.append('<rect x="94" y="62" width="14" height="10" rx="3" fill="#050607"/><rect x="96" y="72" width="10" height="6" rx="2" fill="#17181B"/>')
    o.append('<rect x="146" y="112" width="14" height="9" fill="#EDEDEB" opacity=".75"/><path d="M148 116h10" stroke="#0B0C0E" stroke-width="1.2"/>')
    o.append(f'<path d="{shape}" fill="none" stroke="#C9D2D6" stroke-width="1.2" opacity=".55"/>')
    return ''.join(o)

@drawing('window-regulators')
def window_regulators():
    o = [floor(100, 182, 74, 7)]
    # top and bottom channels
    o.append('<rect x="22" y="30" width="152" height="12" rx="3" fill="#050606" transform="translate(3 4)"/>')
    o.append('<rect x="22" y="30" width="152" height="12" rx="3" fill="url(#steel)"/>')
    o.append('<rect x="30" y="34" width="136" height="4" fill="#202226"/>')
    o.append('<rect x="22" y="152" width="152" height="12" rx="3" fill="#050606" transform="translate(3 4)"/>')
    o.append('<rect x="22" y="152" width="152" height="12" rx="3" fill="url(#steel)"/>')
    o.append('<rect x="30" y="156" width="136" height="4" fill="#202226"/>')
    # scissor arms crossing at the pivot
    for (x0, y0, x1, y1) in ((40, 152, 160, 42), (160, 152, 40, 42)):
        o.append(f'<path d="M{x0} {y0} L{x1} {y1}" stroke="#050606" stroke-width="13" stroke-linecap="round" transform="translate(2.5 3.5)"/>')
        o.append(f'<path d="M{x0} {y0} L{x1} {y1}" stroke="#2E3236" stroke-width="12" stroke-linecap="round"/>')
        o.append(f'<path d="M{x0} {y0} L{x1} {y1}" stroke="url(#steelD)" stroke-width="9" stroke-linecap="round"/>')
        o.append(f'<path d="M{x0} {y0} L{x1} {y1}" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity=".4" transform="translate(-2 -2.4)"/>')
        o.append(f'<path d="M{x0} {y0} L{x1} {y1}" stroke="#0E0F10" stroke-width="3" stroke-linecap="round" opacity=".7" stroke-dasharray="14 8"/>')
    for (x, y) in ((40, 152), (160, 152), (40, 42), (160, 42)):
        o.append(f'<circle cx="{x}" cy="{y}" r="7" fill="url(#steel)"/><circle cx="{x}" cy="{y}" r="2.6" fill="#0E0F10"/>')
    o.append('<circle cx="100" cy="97" r="9.5" fill="url(#cylC)"/><circle cx="100" cy="97" r="3.6" fill="#0E0F10"/>')
    # motor with a worm drive housing on the lower left, and a toothed sector gear
    o.append('<rect x="36" y="104" width="52" height="30" rx="8" fill="#050606" transform="translate(3 4)"/>')
    o.append('<rect x="36" y="104" width="52" height="30" rx="8" fill="url(#plastic)"/>')
    o.append('<rect x="40" y="108" width="44" height="3" rx="1.5" fill="#8A8F95" opacity=".5"/>')
    o.append('<rect x="20" y="108" width="20" height="22" rx="5" fill="url(#steelD)"/><rect x="20" y="108" width="20" height="3" fill="#FFFFFF" opacity=".4"/>')
    o.append('<circle cx="62" cy="119" r="7" fill="url(#cylC)"/><circle cx="62" cy="119" r="2.4" fill="#0E0F10"/>')
    o.append('<path d="M92 112 h12 v6 h-12 Z" fill="#B8541A" opacity="0"/>')
    o.append('<path d="M84 126 H100" stroke="#D4F542" stroke-width="3" stroke-linecap="round"/>')
    return ''.join(o)

@drawing('door-locks-handles')
def door_locks_handles():
    o = [floor(100, 182, 74, 7)]
    # exterior pull handle on its base plate, with the key cylinder at one end
    o.append('<rect x="22" y="38" width="140" height="42" rx="12" fill="#050606" transform="translate(3 5)"/>')
    o.append('<rect x="22" y="38" width="140" height="42" rx="12" fill="url(#paintS)"/>')
    o.append('<rect x="34" y="52" width="104" height="16" rx="8" fill="#08090A"/>')
    o.append('<rect x="36" y="45" width="100" height="16" rx="8" fill="#050606" transform="translate(2 3)"/>')
    o.append('<rect x="36" y="45" width="100" height="16" rx="8" fill="url(#steel)"/>')
    o.append('<rect x="42" y="47" width="88" height="3" rx="1.5" fill="#FFFFFF" opacity=".7"/>')
    o.append('<circle cx="148" cy="60" r="11" fill="#0A0B0C"/><circle cx="148" cy="60" r="9" fill="url(#cylC)"/>'
             '<rect x="145.5" y="53" width="5" height="14" rx="2.4" fill="#0A0B0C"/><circle cx="148" cy="60" r="11" fill="none" stroke="#3E4247" stroke-width=".9"/>')
    # lock actuator below: black housing, gear, connector and the link rod with a clip
    o.append('<rect x="52" y="100" width="76" height="56" rx="8" fill="#050606" transform="translate(3 5)"/>')
    o.append('<rect x="52" y="100" width="76" height="56" rx="8" fill="url(#plastic)"/>')
    o.append('<rect x="56" y="103" width="68" height="3" rx="1.5" fill="#8A8F95" opacity=".5"/>')
    o.append('<circle cx="90" cy="130" r="17" fill="#0A0B0C"/><circle cx="90" cy="130" r="14" fill="url(#steelD)"/>')
    o.append(''.join(f'<rect x="88" y="113" width="4" height="7" fill="url(#steel)" transform="rotate({k*30} 90 130)"/>' for k in range(12)))
    o.append('<circle cx="90" cy="130" r="7" fill="url(#steelL)"/><circle cx="90" cy="130" r="2.4" fill="#0E0F10"/>')
    o.append('<rect x="128" y="116" width="26" height="22" rx="4" fill="url(#plastic)"/><rect x="132" y="121" width="18" height="12" rx="2" fill="#050607"/>'
             '<rect x="136" y="125" width="2.4" height="5" fill="#C79B3C"/><rect x="142" y="125" width="2.4" height="5" fill="#C79B3C"/>')
    o.append('<rect x="22" y="110" width="30" height="5" rx="2.4" fill="url(#steel)"/><rect x="22" y="110" width="30" height="1.4" fill="#FFFFFF" opacity=".6"/>')
    o.append('<path d="M22 112 C14 112 14 130 24 132" fill="none" stroke="#C3C7CB" stroke-width="3.4" stroke-linecap="round"/>')
    o.append('<circle cx="62" cy="108" r="2.6" fill="#16181A"/><circle cx="118" cy="148" r="2.6" fill="#16181A"/>')
    return ''.join(o)
