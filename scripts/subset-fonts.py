"""Build the self-hosted brand font into public/fonts (type round 6, 8 Dec 2026: Google Sans Flex).
Run: python3 scripts/subset-fonts.py   (needs: pip install fonttools brotli; network for the download)
Google Sans Flex (The Google Sans Flex Project Authors, SIL OFL 1.1, github.com/googlefonts/googlesans-flex),
fontsource 5.3.5 weight-axis-only build ("wght": no width, optical size, slant or roundness axes),
limited to weight 400-700, subset to Latin text glyphs, plus a separate tiny rupee-only face
(U+20B9, from the latin-ext file) for the one allowed price on /jump-start.
Headings are sentence case, weight 600, tight tracking (styles/type.css)."""
import urllib.request
from io import BytesIO
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parent.parent
out = root / "public/fonts"
BASE = "https://cdn.jsdelivr.net/npm/@fontsource-variable/google-sans-flex@5.3.5/files/"
SRC = {
    "latin": BASE + "google-sans-flex-latin-wght-normal.woff2",
    "ext": BASE + "google-sans-flex-latin-ext-wght-normal.woff2",
}
LATIN = list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + [
    0x2009, 0x200B, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026,
    0x20AC, 0x2122, 0x2212]

def build(url: str, dst: str, unicodes: list[int]) -> None:
    font = TTFont(BytesIO(urllib.request.urlopen(url).read()), lazy=False)
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["ccmp", "liga", "calt", "locl", "kern", "tnum", "pnum", "lnum", "frac"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=unicodes)
    sub.subset(font)
    font = instantiateVariableFont(font, {"wght": (400, 700)})
    font.flavor = "woff2"
    font.save(out / dst)
    print(dst, (out / dst).stat().st_size, "bytes")

build(SRC["latin"], "google-sans-flex-var.woff2", LATIN)
build(SRC["ext"], "google-sans-flex-rupee.woff2", [0x20B9])
