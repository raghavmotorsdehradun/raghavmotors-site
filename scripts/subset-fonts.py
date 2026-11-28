"""Subset the self-hosted fonts from the @fontsource packages into public/fonts.
Run: python3 scripts/subset-fonts.py   (needs: pip install fonttools brotli)
Glyphs: printable ASCII, Latin-1 letters used in names, typographic quotes,
dashes, middle dot, ellipsis, multiplication sign, degree, and a separate tiny
rupee-only face (U+20B9, from latin-ext) for the one allowed price, "Starts at ₹600" on /jump-start."""
from pathlib import Path
from fontTools import subset

root = Path(__file__).resolve().parent.parent
src = root / "node_modules/@fontsource"
out = root / "public/fonts"
out.mkdir(parents=True, exist_ok=True)
text_ranges = "U+0020-007E,U+00A0,U+00B7,U+00D7,U+00E9,U+00B0,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2026,U+2022"
jobs = [
    ("schibsted-grotesk", 400), ("schibsted-grotesk", 500), ("schibsted-grotesk", 600),
    ("jetbrains-mono", 500),
]
for fam, w in jobs:
    f = src / fam / "files" / f"{fam}-latin-{w}-normal.woff2"
    dst = out / f"{fam}-{w}.woff2"
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["kern", "liga", "calt", "tnum", "case"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    font = subset.load_font(str(f), opts)
    s = subset.Subsetter(opts)
    s.populate(unicodes=subset.parse_unicodes(text_ranges))
    s.subset(font)
    subset.save_font(font, str(dst), opts)
    print(dst.name, dst.stat().st_size)

# Rupee sign only (unicode-range U+20B9 in tokens.css), so the main files stay small.
for w in (400, 500, 600):
    f = src / "schibsted-grotesk" / "files" / f"schibsted-grotesk-latin-ext-{w}-normal.woff2"
    dst = out / f"schibsted-grotesk-rupee-{w}.woff2"
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["kern"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = False
    font = subset.load_font(str(f), opts)
    s = subset.Subsetter(opts)
    s.populate(unicodes=[0x20B9])
    s.subset(font)
    subset.save_font(font, str(dst), opts)
    print(dst.name, dst.stat().st_size)
