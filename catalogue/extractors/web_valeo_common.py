"""Shared helpers for the Valeo India flipbook extractors (no prices are present in these catalogues)."""
import json, re, pathlib
from web_valeo_svgtext import items, rows
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "research" / "valeo.jsonl"
BOOK_URL = {
 "brake2025": "https://valeoservice.cld.bz/955908-VS-India-2025-Brake-Pad-Catalogue",
 "brake_eu2026": "https://valeoservice.cld.bz/European-Brake-Pad-Catalogue-2-cdr",
 "hyd2025": "https://valeoservice.cld.bz/955903-Hydralics-Catalogue-VS-India",
 "hyd2026": "https://valeoservice.cld.bz/955960-Hydraulics-Catalogue-VS-India-2026-cdr",
 "wiper_mc2025": "https://valeoservice.cld.bz/955941-Multi-Connection-Wiper-Catalogue-VS-India-2025-1-cdr",
 "horn_relay2026": "https://valeoservice.cld.bz/955947-Horn-Relay-Leaflet-2026-VS-India-2026-RGB",
 "horn_trumpet2025": "https://valeoservice.cld.bz/955943-Electronic-Trumpet-Horn-VS-India-2025-1-cdr",
 "lighting_ttm2026": "https://valeoservice.cld.bz/955944-TTM-Lighting-Leaflet-VS-India-2026-12-04-2026-cdr",
}
def src(key, page): return f"{BOOK_URL[key]}/{page}/"
def make_rows(key, page, tol=2.5):
    its = items(key, page)
    return rows([(x, y, t, x2) for x, y, t, x2 in its], tol) if its else []
def words(row, lo, hi):
    """tokens of a row whose left x is in [lo,hi)"""
    return [t for x, _, t, _x2 in row if lo <= x < hi]
def to_year(s):
    s = s.strip()
    if re.fullmatch(r'(19|20)\d\d', s): return int(s)
    return None
def write(recs, mode="a"):
    with open(OUT, mode) as f:
        for r in recs: f.write(json.dumps(r, ensure_ascii=False) + "\n")
def rec(**kw):
    base = dict(source="valeo-india-flipbooks", source_type="web", brand="Valeo", alt_part_numbers=[], specs={}, fitment=[],
                fitment_raw=[], fits_all_cars=False, vehicle_segment="car", description_raw=None, image_urls=[], image_files=[],
                confidence="high", notes=None)
    base.update(kw); return base
