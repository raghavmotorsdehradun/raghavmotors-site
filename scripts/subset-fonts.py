"""Build the self-hosted brand font into public/fonts (type round 4, 1 Dec 2026: "Pit Lane").
Run: python3 scripts/subset-fonts.py   (needs: pip install fonttools brotli; network for the download)
Saira (Omnibus-Type, SIL OFL) variable font, fontsource 5.3.0 copy of the Google Fonts build,
limited to weight 400-700 and width 75-100%, subset to Latin text glyphs, plus a separate tiny
rupee-only face (U+20B9, from latin-ext) for the one allowed price on /jump-start.
Headings use the condensed end of the width axis in capitals; body and UI use width 100%."""
import urllib.request
from io import BytesIO
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parent.parent
out = root / "public/fonts"
BASE = "https://cdn.jsdelivr.net/npm/@fontsource-variable/saira@5.3.0/files/"
SRC = {
    "latin": BASE + "saira-latin-standard-normal.woff2",
    "ext": BASE + "saira-latin-ext-standard-normal.woff2",
}
LATIN = list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + [
    0x2009, 0x200B, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026,
    0x2032, 0x2033, 0x20AC, 0x2122, 0x2191, 0x2193, 0x2212]

def build(url: str, dst: str, unicodes: list[int]) -> None:
    font = TTFont(BytesIO(urllib.request.urlopen(url).read()), lazy=False)
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["ccmp", "liga", "locl", "kern", "tnum", "pnum", "frac"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=unicodes)
    sub.subset(font)  # subset first: instancing first trips a gvar KeyError on this build
    font = instantiateVariableFont(font, {"wght": (400, 700), "wdth": (75, 100)})
    font.flavor = "woff2"
    font.save(out / dst)
    print(dst, (out / dst).stat().st_size, "bytes")

build(SRC["latin"], "saira-var.woff2", LATIN)
build(SRC["ext"], "saira-rupee.woff2", [0x20B9])
