"""Build print SVGs (mm units) for Raghav Motors: trade card, hill-town card, battery sticker."""
import base64, re, sys, segno, pathlib
LOGO = pathlib.Path('/mnt/project-files/raghavmotors/design/logo/round3d/')
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
FONT = base64.b64encode(open(str(pathlib.Path(__file__).resolve().parents[3] / 'public/fonts/saira-var.woff2'),'rb').read()).decode()
BG, INK, QUIET, LIME = '#0B0B0C', '#F2F0EB', '#A9A7A1', '#D4F542'
WA = 'https://wa.me/919719191710'

def logo(name, x, y, w):
    s = (LOGO / name).read_text()
    vb = re.search(r'viewBox="([^"]+)"', s).group(1)
    vx, vy, vw, vh = map(float, vb.split())
    h = w * vh / vw
    inner = re.sub(r'^.*?<svg[^>]*>', '', s, flags=re.S).rsplit('</svg>', 1)[0]
    inner = re.sub(r'<title>.*?</title>', '', inner)
    inner = re.sub(r'<c2pa:[\w]+[^>]*?(/>|>.*?</c2pa:[\w]+>)', '', inner, flags=re.S)
    inner = re.sub(r'<metadata.*?</metadata>', '', inner, flags=re.S)
    return f'<svg x="{x}" y="{y}" width="{w}" height="{h:.2f}" viewBox="{vb}">{inner}</svg>', h

def qr(x, y, size, data=WA):
    q = segno.make(data, error='m', micro=False)
    m = q.matrix; n = len(m); quiet = 2; cell = size / (n + 2 * quiet)
    d = ''.join(f'M{x+(c+quiet)*cell:.3f} {y+(r+quiet)*cell:.3f}h{cell:.3f}v{cell:.3f}h-{cell:.3f}z'
                for r, row in enumerate(m) for c, v in enumerate(row) if v)
    return f'<rect x="{x}" y="{y}" width="{size}" height="{size}" rx="1" fill="{INK}"/><path d="{d}" fill="{BG}"/>'

def doc(w, h, body, title):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}mm" height="{h}mm" viewBox="0 0 {w} {h}">
<title>{title}</title>
<style>@font-face{{font-family:Saira;src:url(data:font/woff2;base64,{FONT}) format("woff2");font-weight:100 900;font-stretch:50% 125%}}
text{{font-family:Saira,Arial,sans-serif}} .h{{font-weight:700;font-stretch:87.5%}} .m{{font-weight:500}}</style>
<rect width="{w}" height="{h}" fill="{BG}"/>
{body}
</svg>'''

def t(x, y, s, size, fill=INK, cls='m', anchor='start', ls=0):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" class="{cls}" text-anchor="{anchor}" letter-spacing="{ls}">{s}</text>'

# ---- Trade card, 90 x 55 mm, front and back ----
lg, lh = logo('lockup-horizontal-dark.svg', 6, 6, 46)
front = lg + ''.join([
    t(6, 27, 'FOR WORKSHOPS, GARAGES AND FLEETS', 2.6, LIME, 'h', ls=0.25),
    t(6, 35, 'Send your list on WhatsApp.', 4.6, INK, 'h'),
    t(6, 40.6, 'Collect from the shop or we deliver.', 3.4, INK),
    f'<line x1="6" y1="45" x2="84" y2="45" stroke="{LIME}" stroke-opacity="0.4" stroke-width="0.25"/>',
    t(6, 50, 'Genuine parts and many brands, budget to premium', 2.5, QUIET),
])
open(OUT/'trade-card-front.svg','w').write(doc(90, 55, front, 'Raghav Motors trade card, front'))
back = qr(6, 8, 30) + ''.join([
    t(42, 12, 'WHATSAPP AND CALL', 2.4, LIME, 'h', ls=0.25),
    t(42, 18.5, '9719191710', 5.4, INK, 'h'),
    t(42, 25, 'CALLS', 2.4, LIME, 'h', ls=0.25),
    t(42, 30, '7536013474', 3.6, INK, 'h'),
    t(42, 34.6, '9368646889', 3.6, INK, 'h'),
    t(6, 44, '87 Rajpur Road, Dilaram Bazaar, opp. Pantaloons, Dehradun', 2.5, INK),
    t(6, 48, 'Open 10 AM to 8 PM, all 7 days · Parts 24x7 on call or WhatsApp', 2.5, QUIET),
    t(84, 52, 'raghavmotors.in', 2.6, LIME, 'h', 'end'),
])
open(OUT/'trade-card-back.svg','w').write(doc(90, 55, back, 'Raghav Motors trade card, back'))

# ---- Hill-town card, A6 portrait 105 x 148 mm ----
lg, lh = logo('lockup-horizontal-dark.svg', 10, 10, 70)
hill = lg + ''.join([
    t(10, 40, 'CAR TROUBLE IN THE HILLS?', 4.2, LIME, 'h', ls=0.3),
    t(10, 52, 'Send us the part', 9, INK, 'h'),
    t(10, 62, 'on WhatsApp.', 9, INK, 'h'),
    t(10, 72, 'We send it up.', 9, LIME, 'h'),
    t(10, 82, 'Parts sent to Mussoorie, Doiwala, Haridwar,', 3.6, INK),
    t(10, 87, 'Uttarkashi, Pauri Garhwal. Other places on request.', 3.6, INK),
    qr(10, 95, 40),
    t(56, 103, 'SCAN FOR WHATSAPP', 3, LIME, 'h', ls=0.25),
    t(56, 112, '9719191710', 7.2, INK, 'h'),
    t(56, 119, 'Calls: 7536013474', 3.4, INK),
    t(56, 124, '9368646889', 3.4, INK),
    t(56, 131, 'Jump start 24x7', 3.6, LIME, 'h'),
    t(56, 135.4, 'in Dehradun', 3.6, INK),
    f'<line x1="10" y1="140" x2="95" y2="140" stroke="{LIME}" stroke-opacity="0.4" stroke-width="0.3"/>',
    t(10, 144.5, 'Third-generation family shop · 87 Rajpur Road, Dehradun · raghavmotors.in', 2.5, QUIET),
])
open(OUT/'hill-town-card-a6.svg','w').write(doc(105, 148, hill, 'Raghav Motors hill-town card, A6'))

# ---- Battery sticker, 50 x 30 mm ----
lg, lh = logo('lockup-horizontal-dark.svg', 3, 3, 27)
sticker = lg + qr(31, 3, 16) + ''.join([
    t(3, 15, 'Battery trouble?', 3.4, INK, 'h'),
    t(3, 21.4, '9719191710', 5.0, LIME, 'h'),
    t(3, 26.4, 'Jump start 24x7', 2.6, INK, 'h'),
    t(39, 23, 'WhatsApp', 2.3, QUIET, 'm', 'middle'),
    t(39, 26.4, 'or call', 2.3, QUIET, 'm', 'middle'),
])
open(OUT/'battery-sticker-50x30.svg','w').write(doc(50, 30, sticker, 'Raghav Motors battery sticker, 50 x 30 mm'))
print('ok')
