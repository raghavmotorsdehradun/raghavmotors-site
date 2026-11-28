"""Generate the SAMPLE product drawings in public/sample/ (neutral studio-style SVGs on the
#EDEDEB stage). Stand-ins until the shop's own square photos exist. Run: python3 scripts/sample-art.py"""
import math
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public/sample"
OUT.mkdir(parents=True, exist_ok=True)

def wrap(body, shadow=(200, 318, 120, 9)):
    sx, sy, rx, ry = shadow
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="1200" height="1200">
<defs>
<linearGradient id="sweep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2F2F0"/><stop offset=".62" stop-color="#EDEDEB"/><stop offset="1" stop-color="#E4E4E1"/></linearGradient>
<radialGradient id="shadow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9CBCD"/><stop offset=".55" stop-color="#8E9194"/><stop offset="1" stop-color="#5E6164"/></linearGradient>
<linearGradient id="dark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A4D51"/><stop offset="1" stop-color="#23252A"/></linearGradient>
<linearGradient id="light" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F7F7F5"/><stop offset=".5" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCDDDB"/></linearGradient>
</defs>
<rect width="400" height="400" fill="url(#sweep)"/>
<ellipse cx="{sx}" cy="{sy}" rx="{rx}" ry="{ry}" fill="url(#shadow)"/>
{body}
<text x="16" y="24" font-family="ui-monospace, Menlo, monospace" font-size="9" letter-spacing=".6" fill="#8A8A87">SAMPLE DRAWING</text>
</svg>
'''

def pads(dx=0, dy=0, s=1.0):
    return f'''<g transform="translate({85+dx} {105+dy}) scale({1.0*s})">
<path d="M14 40 Q20 16 60 14 L100 14 Q108 14 108 24 L108 112 Q108 124 96 124 L40 124 Q14 120 12 92 Z" fill="#2E3033"/>
<path d="M22 46 Q28 28 60 26 L96 26 L96 112 L44 112 Q24 108 22 88 Z" fill="#5A5D61"/>
<path d="M122 24 Q122 14 130 14 L170 14 Q210 16 216 40 L218 92 Q216 120 190 124 L134 124 Q122 124 122 112 Z" fill="#2E3033"/>
<path d="M134 26 L170 26 Q202 28 208 46 L208 88 Q206 108 186 112 L134 112 Z" fill="#5A5D61"/>
<rect x="57" y="30" width="3" height="78" fill="#3C3E41"/><rect x="170" y="30" width="3" height="78" fill="#3C3E41"/>
<path d="M30 40 Q34 32 56 30" stroke="#FFFFFF" stroke-opacity=".18" stroke-width="3" fill="none"/>
</g>'''

art = {}
art["brake-pads"] = wrap(pads(0, 30, 1.0) )
art["brake-pads-side"] = wrap('''<g transform="translate(70 150)">
<rect x="0" y="40" width="260" height="22" fill="url(#metal)"/>
<rect x="10" y="10" width="240" height="30" fill="#3A3C40"/>
<rect x="10" y="10" width="240" height="6" fill="#55585C"/>
<rect x="124" y="10" width="4" height="30" fill="#2A2C2F"/>
<rect x="0" y="62" width="260" height="4" fill="#4E5154"/>
<path d="M-6 44 h12 v14 h-12z M254 44 h12 v14 h-12z" fill="#6E7175"/>
</g>''', (200, 236, 150, 8))
art["brake-pads-pack"] = wrap('''<g transform="translate(110 70)">
<path d="M0 30 L120 0 L190 30 L70 60 Z" fill="#FFFFFF"/>
<path d="M0 30 L70 60 L70 250 L0 220 Z" fill="#E1E2E0"/>
<path d="M70 60 L190 30 L190 220 L70 250 Z" fill="#F4F4F2"/>
<rect x="88" y="110" width="82" height="10" fill="#0A0A0A" transform="skewY(-14)"/>
<rect x="88" y="140" width="56" height="6" fill="#9A9C9E" transform="skewY(-14)"/>
<rect x="88" y="158" width="70" height="6" fill="#9A9C9E" transform="skewY(-14)"/>
</g>''', (200, 322, 110, 9))

def disc():
    holes = []
    for i in range(12):
        for k in range(3):
            a = math.radians(i * 30 + k * 9)
            r = 128 + k * 20
            holes.append(f'<circle cx="{200 + r*math.cos(a):.1f}" cy="{200 + r*math.sin(a):.1f}" r="5.2" fill="#2A2B2D"/>')
    lugs = []
    for j in range(5):
        b = math.radians(j * 72 - 90)
        lugs.append(f'<circle cx="{200 + 62*math.cos(b):.1f}" cy="{200 + 62*math.sin(b):.1f}" r="10" fill="#1A1B1D"/>')
    return f'''<g transform="translate(60 52) scale(.7)">
<circle cx="200" cy="200" r="196" fill="#5A5C5F"/>
<circle cx="200" cy="200" r="191" fill="url(#metal)"/>
<circle cx="200" cy="200" r="178" fill="none" stroke="#B4B6B8" stroke-width=".8"/>
<circle cx="200" cy="200" r="150" fill="none" stroke="#B9BBBD" stroke-width=".6" opacity=".7"/>
{''.join(holes)}
<circle cx="200" cy="200" r="112" fill="#46484B"/>
<circle cx="200" cy="200" r="106" fill="url(#dark)"/>
{''.join(lugs)}
<circle cx="200" cy="200" r="34" fill="#2A2B2E"/><circle cx="200" cy="200" r="27" fill="#141517"/>
<path d="M70 120 A150 150 0 0 1 200 50" fill="none" stroke="#FFFFFF" stroke-width="3" opacity=".45"/>
</g>'''
art["brake-disc"] = wrap(disc(), (200, 334, 130, 10))

art["brake-shoes"] = wrap('''<g transform="translate(200 200)">
<path d="M-120 20 A125 125 0 0 1 -20 -118 L-14 -100 A105 105 0 0 0 -100 20 Z" fill="#2F3134"/>
<path d="M-106 16 A110 110 0 0 1 -22 -104 L-18 -94 A100 100 0 0 0 -96 16 Z" fill="#5C5F63"/>
<path d="M120 20 A125 125 0 0 0 20 -118 L14 -100 A105 105 0 0 1 100 20 Z" fill="#2F3134"/>
<path d="M106 16 A110 110 0 0 0 22 -104 L18 -94 A100 100 0 0 1 96 16 Z" fill="#5C5F63"/>
<rect x="-104" y="18" width="34" height="10" fill="url(#metal)"/><rect x="70" y="18" width="34" height="10" fill="url(#metal)"/>
<path d="M-70 40 q70 30 140 0" stroke="#8E9194" stroke-width="4" fill="none"/>
</g>''', (200, 270, 130, 8))

art["fluid-bottle"] = wrap('''<g transform="translate(140 60)">
<rect x="44" y="0" width="32" height="26" fill="#2B2D30"/>
<rect x="40" y="22" width="40" height="10" fill="#3A3C40"/>
<path d="M20 32 h80 q20 0 20 20 v196 q0 12 -12 12 h-96 q-12 0 -12 -12 v-196 q0 -20 20 -20z" fill="url(#light)"/>
<rect x="8" y="110" width="112" height="90" fill="#0A0A0A"/>
<rect x="20" y="126" width="54" height="10" fill="#FFFFFF"/>
<rect x="20" y="146" width="80" height="5" fill="#9A9C9E"/>
<rect x="20" y="158" width="64" height="5" fill="#9A9C9E"/>
<rect x="18" y="40" width="10" height="200" fill="#FFFFFF" opacity=".6"/>
</g>''', (200, 326, 80, 8))

art["oil-filter"] = wrap('''<g transform="translate(130 70)">
<rect x="0" y="0" width="140" height="24" rx="6" fill="#2B2D30"/>
<rect x="10" y="22" width="120" height="208" rx="6" fill="#C7C9CB"/>
<rect x="10" y="22" width="120" height="208" rx="6" fill="url(#metal)" opacity=".35"/>
<g fill="#A9ACAF"><rect x="10" y="62" width="120" height="3"/><rect x="10" y="102" width="120" height="3"/><rect x="10" y="142" width="120" height="3"/><rect x="10" y="182" width="120" height="3"/></g>
<rect x="30" y="30" width="18" height="194" fill="#FFFFFF" opacity=".35"/>
<rect x="18" y="226" width="104" height="14" fill="#8C8F93"/>
</g>''', (200, 318, 90, 9))

def pleats():
    return ''.join(f'<rect x="{34 + i*14}" y="24" width="7" height="150" fill="#D6C9A8"/>' for i in range(16))
art["air-filter"] = wrap(f'''<g transform="translate(60 100) skewX(-6)">
<rect x="0" y="0" width="290" height="200" fill="#2B2D30"/>
<rect x="18" y="16" width="254" height="168" fill="#EDE3C9"/>
{pleats()}
<rect x="0" y="0" width="290" height="8" fill="#45484C"/>
</g>''', (205, 312, 150, 9))

art["grille"] = wrap('''<g transform="translate(40 130)">
<path d="M10 40 Q160 0 310 40 L300 110 Q160 140 20 110 Z" fill="#1F2124"/>
<path d="M30 52 Q160 18 290 52 L284 98 Q160 124 36 98 Z" fill="#33363A"/>
<g stroke="#4A4D51" stroke-width="3"><path d="M40 64 Q160 34 280 64"/><path d="M38 78 Q160 50 282 78"/><path d="M38 92 Q160 66 282 92"/></g>
<ellipse cx="-8" cy="80" rx="34" ry="30" fill="#2B2D30"/><ellipse cx="-8" cy="80" rx="20" ry="18" fill="#45484C"/>
<ellipse cx="328" cy="80" rx="34" ry="30" fill="#2B2D30"/><ellipse cx="328" cy="80" rx="20" ry="18" fill="#45484C"/>
</g>''', (200, 290, 170, 9))

art["spark-plug"] = wrap('''<g transform="translate(170 40)">
<rect x="22" y="0" width="16" height="22" rx="3" fill="#8C8F93"/>
<rect x="14" y="22" width="32" height="96" rx="9" fill="#F2F2F0" stroke="#C9CBCD"/>
<g fill="#D9DADB"><rect x="14" y="40" width="32" height="3"/><rect x="14" y="58" width="32" height="3"/><rect x="14" y="76" width="32" height="3"/><rect x="14" y="94" width="32" height="3"/></g>
<polygon points="4,124 56,124 56,154 4,154" fill="#9EA1A5"/>
<rect x="4" y="124" width="52" height="6" fill="#B8BBBE"/>
<rect x="12" y="154" width="36" height="66" fill="#B6B9BC"/>
<g stroke="#8F9296" stroke-width="2.4"><path d="M12 162h36M12 172h36M12 182h36M12 192h36M12 202h36M12 212h36"/></g>
<rect x="26" y="220" width="8" height="18" fill="#6E7175"/><rect x="26" y="236" width="20" height="6" fill="#6E7175"/>
</g>''', (200, 290, 50, 6))

art["bulb"] = wrap('''<g transform="translate(150 50)">
<ellipse cx="50" cy="70" rx="44" ry="62" fill="url(#light)" stroke="#C3C5C7" stroke-width="2"/>
<path d="M34 64 q16 -20 32 0" fill="none" stroke="#8F9296" stroke-width="3"/>
<path d="M38 80 q12 -12 24 0" fill="none" stroke="#8F9296" stroke-width="2"/>
<rect x="28" y="128" width="44" height="20" fill="#C2C4C6"/>
<rect x="10" y="148" width="80" height="12" fill="#8C8F93"/>
<rect x="30" y="160" width="40" height="34" fill="#2B2D30"/>
<rect x="36" y="194" width="6" height="18" fill="#8C8F93"/><rect x="58" y="194" width="6" height="18" fill="#8C8F93"/><rect x="47" y="194" width="6" height="22" fill="#8C8F93"/>
</g>''', (200, 290, 70, 7))

art["wiper"] = wrap('''<g transform="translate(200 200) rotate(-18)">
<rect x="-170" y="-6" width="340" height="12" fill="#1E2023"/>
<rect x="-170" y="6" width="340" height="5" fill="#45484C"/>
<path d="M-150 -6 Q0 -22 150 -6" fill="#2B2D30"/>
<rect x="-24" y="-20" width="48" height="16" fill="#3A3C40"/>
<rect x="-10" y="-30" width="20" height="12" fill="#8C8F93"/>
</g>''', (200, 262, 170, 7))

art["shock"] = wrap('''<g transform="translate(200 40)">
<circle cx="0" cy="16" r="14" fill="none" stroke="#45484C" stroke-width="7"/>
<rect x="-6" y="30" width="12" height="96" fill="url(#metal)"/>
<rect x="-26" y="120" width="52" height="160" fill="url(#dark)"/>
<rect x="-26" y="120" width="52" height="8" fill="#5A5D61"/>
<rect x="-18" y="132" width="8" height="140" fill="#FFFFFF" opacity=".12"/>
<circle cx="0" cy="296" r="14" fill="none" stroke="#45484C" stroke-width="7"/>
</g>''', (200, 330, 50, 6))

art["clutch-plate"] = wrap('''<g transform="translate(200 196)">
<circle r="126" fill="#5A4A3A"/><circle r="120" fill="#7A6650"/>
<g fill="#5A4A3A">''' + ''.join(f'<rect x="-4" y="-122" width="8" height="34" transform="rotate({i*22.5})"/>' for i in range(16)) + '''</g>
<circle r="76" fill="url(#metal)"/>
''' + ''.join(f'<rect x="-9" y="-62" width="18" height="30" rx="2" fill="#3A3C40" transform="rotate({i*60})"/>' for i in range(6)) + '''
<circle r="26" fill="#2B2D30"/><circle r="14" fill="#141517"/>
</g>''', (200, 336, 120, 9))

art["coil"] = wrap('''<g transform="translate(160 40)">
<rect x="0" y="0" width="80" height="54" fill="url(#dark)"/>
<rect x="56" y="12" width="40" height="26" fill="#3A3C40"/>
<rect x="18" y="54" width="44" height="30" fill="#2B2D30"/>
<rect x="26" y="84" width="28" height="170" fill="#1E2023"/>
<g fill="#3A3C40"><rect x="22" y="110" width="36" height="8"/><rect x="22" y="150" width="36" height="8"/><rect x="22" y="190" width="36" height="8"/></g>
<rect x="32" y="254" width="16" height="22" fill="#8C8F93"/>
</g>''', (200, 322, 60, 7))

art["horn"] = wrap('''<g transform="translate(120 120)"><circle cx="0" cy="0" r="0"/></g>
<g transform="translate(140 196)">
<circle r="66" fill="url(#dark)"/><circle r="54" fill="#3A3C40"/><circle r="20" fill="#1E2023"/>
<path d="M-30 -30 A42 42 0 0 1 20 -42" stroke="#FFFFFF" stroke-opacity=".18" stroke-width="4" fill="none"/>
<rect x="-6" y="62" width="12" height="40" fill="url(#metal)"/>
</g>
<g transform="translate(262 196)">
<circle r="66" fill="url(#dark)"/><circle r="54" fill="#3A3C40"/><circle r="20" fill="#1E2023"/>
<path d="M-30 -30 A42 42 0 0 1 20 -42" stroke="#FFFFFF" stroke-opacity=".18" stroke-width="4" fill="none"/>
<rect x="-6" y="62" width="12" height="40" fill="url(#metal)"/>
</g>''', (200, 306, 150, 8))

art["cabin-filter"] = wrap(f'''<g transform="translate(80 120) skewX(-6)">
<rect x="0" y="0" width="250" height="160" fill="#E9E9E6" stroke="#C9CBCD" stroke-width="2"/>
{''.join(f'<rect x="{14 + i*14}" y="12" width="7" height="136" fill="#3A3C40"/>' for i in range(16))}
<rect x="0" y="0" width="250" height="6" fill="#B9BBBD"/>
</g>''', (200, 296, 140, 8))

art["headlamp"] = wrap('''<g transform="translate(56 120)">
<path d="M0 60 Q10 6 120 0 L290 10 Q300 12 296 30 L270 130 Q264 146 246 146 L40 150 Q4 148 0 110 Z" fill="#2B2D30"/>
<path d="M14 64 Q22 18 120 14 L278 22 L256 124 Q252 134 240 134 L44 136 Q16 134 14 108 Z" fill="url(#light)" opacity=".92"/>
<circle cx="90" cy="76" r="44" fill="#D8DADB"/><circle cx="90" cy="76" r="30" fill="#F4F4F2" stroke="#B9BBBD"/><circle cx="90" cy="76" r="9" fill="#9A9C9E"/>
<circle cx="200" cy="76" r="34" fill="#D8DADB"/><circle cx="200" cy="76" r="22" fill="#F4F4F2" stroke="#B9BBBD"/>
<path d="M150 120 L250 116" stroke="#E0A040" stroke-width="6"/>
</g>''', (200, 284, 150, 8))

art["fog-lamp"] = wrap('''<g transform="translate(130 200)">
<circle r="56" fill="#2B2D30"/><circle r="46" fill="url(#light)"/><circle r="18" fill="#C9CBCD"/>
<path d="M-28 -26 A40 40 0 0 1 14 -40" stroke="#FFFFFF" stroke-width="4" fill="none"/>
</g><g transform="translate(270 200)">
<circle r="56" fill="#2B2D30"/><circle r="46" fill="url(#light)"/><circle r="18" fill="#C9CBCD"/>
<path d="M-28 -26 A40 40 0 0 1 14 -40" stroke="#FFFFFF" stroke-width="4" fill="none"/>
</g>''', (200, 276, 150, 8))

art["link"] = wrap('''<g transform="translate(200 200) rotate(-24)">
<rect x="-110" y="-8" width="220" height="16" fill="url(#metal)"/>
<circle cx="-116" cy="0" r="24" fill="#2B2D30"/><circle cx="-116" cy="0" r="10" fill="#8C8F93"/>
<circle cx="116" cy="0" r="24" fill="#2B2D30"/><circle cx="116" cy="0" r="10" fill="#8C8F93"/>
<rect x="-122" y="-46" width="12" height="26" fill="#8C8F93"/><rect x="110" y="20" width="12" height="26" fill="#8C8F93"/>
</g>''', (200, 280, 140, 7))

art["battery"] = wrap('''<g transform="translate(90 110)">
<path d="M0 40 L60 0 L280 0 L220 40 Z" fill="#3A3C40"/>
<rect x="0" y="40" width="220" height="150" fill="#1E2023"/>
<path d="M220 40 L280 0 L280 150 L220 190 Z" fill="#2B2D30"/>
<rect x="60" y="8" width="22" height="14" fill="#B84A3A" transform="skewX(-40)"/>
<rect x="196" y="8" width="22" height="14" fill="#8C8F93" transform="skewX(-40)"/>
<rect x="20" y="70" width="110" height="12" fill="#FFFFFF"/>
<rect x="20" y="94" width="70" height="6" fill="#6E7175"/><rect x="20" y="108" width="90" height="6" fill="#6E7175"/>
</g>''', (200, 306, 140, 9))

art["floor-mat"] = wrap('''<g transform="translate(200 196) rotate(-8)">
<path d="M-120 -120 L110 -120 Q130 -120 130 -100 L120 110 Q118 130 98 130 L-100 130 Q-124 130 -126 106 Z" fill="#1E2023"/>
<path d="M-104 -104 L96 -104 L104 -90 L96 100 L-86 112 L-108 96 Z" fill="#2B2D30"/>
<g stroke="#3A3C40" stroke-width="6">''' + ''.join(f'<path d="M-96 {-80 + i*22} L96 {-80 + i*22}"/>' for i in range(8)) + '''</g>
<rect x="20" y="40" width="60" height="50" fill="#3A3C40"/>
</g>''', (200, 330, 140, 8))

art["seat-cover"] = wrap('''<g transform="translate(130 50)">
<rect x="34" y="0" width="92" height="30" fill="#3A3C40"/>
<path d="M20 30 L140 30 Q150 30 150 40 L146 170 L14 170 L10 40 Q10 30 20 30 Z" fill="#4A4D51"/>
<g stroke="#5E6164" stroke-width="3"><path d="M50 40 V166"/><path d="M110 40 V166"/></g>
<path d="M0 170 L160 170 Q170 170 170 182 L164 236 Q162 246 150 246 L10 246 Q-2 246 -4 236 L-10 182 Q-10 170 0 170 Z" fill="#3A3C40"/>
<path d="M44 176 V240 M116 176 V240" stroke="#55585C" stroke-width="3"/>
</g>''', (200, 306, 110, 8))

art["body-cover"] = wrap('''<g transform="translate(40 150)">
<path d="M10 100 Q14 70 50 64 L100 30 Q150 6 210 10 Q262 14 290 56 L314 66 Q326 72 324 96 L322 112 L8 112 Z" fill="#B9BBBD"/>
<path d="M60 64 L104 36 Q150 16 206 20 Q250 24 272 58 Z" fill="#D2D4D5"/>
<g stroke="#9EA1A4" stroke-width="2" fill="none"><path d="M40 80 Q160 60 300 80"/><path d="M120 22 Q130 60 126 110"/><path d="M220 16 Q226 60 222 110"/></g>
<circle cx="76" cy="112" r="26" fill="#6E7175"/><circle cx="256" cy="112" r="26" fill="#6E7175"/>
</g>''', (200, 290, 160, 8))

art["scraper"] = wrap('''<g transform="translate(200 200) rotate(-30)">
<rect x="-24" y="-130" width="48" height="140" rx="8" fill="#2B2D30"/>
<path d="M-70 10 L70 10 L60 90 L-60 90 Z" fill="#C9CBCD"/>
<rect x="-62" y="84" width="124" height="8" fill="#9EA1A4"/>
<rect x="-14" y="-118" width="6" height="110" fill="#FFFFFF" opacity=".15"/>
</g>''', (200, 300, 100, 8))

art["part"] = wrap('''<g transform="translate(200 196)">
<rect x="-80" y="-80" width="160" height="160" fill="none" stroke="#B5B5B3" stroke-width="2" stroke-dasharray="6 6"/>
<circle r="30" fill="none" stroke="#B5B5B3" stroke-width="2"/>
</g>''', (200, 300, 90, 6))

NEEDED = {"brake-pads", "brake-pads-side", "brake-pads-pack", "brake-disc", "oil-filter", "air-filter", "cabin-filter",
          "headlamp", "bulb", "fog-lamp", "shock", "link", "battery", "spark-plug", "floor-mat", "seat-cover",
          "body-cover", "scraper", "part"}
art = {k: v for k, v in art.items() if k in NEEDED}
for f in OUT.glob("*.svg"):
    if f.stem not in NEEDED:
        f.unlink()

for name, svg in art.items():
    (OUT / f"{name}.svg").write_text(svg)
print(len(art), "drawings")
