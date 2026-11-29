"""Fetch Valeo India FlippingBook flipbooks as text (page URL /<n>/ returns server-rendered text).
Caches HTML under catalogue/cache/valeo/<slug>/<n>.html. <=1 req/s. No prices are present in these catalogues."""
import re, sys, time, pathlib, requests
ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE = ROOT / "cache" / "valeo"
UA = {"User-Agent": "Mozilla/5.0 (compatible; catalogue-bot)"}
BOOKS = {
 "brake2025": "955908-VS-India-2025-Brake-Pad-Catalogue",
 "brake_eu2026": "European-Brake-Pad-Catalogue-2-cdr",
 "hyd2025": "955903-Hydralics-Catalogue-VS-India",
 "hyd2026": "955960-Hydraulics-Catalogue-VS-India-2026-cdr",
 "wiper2022": "Wiper-Catalogue-Final-Q-cdr",
 "wiper_mc2025": "955941-Multi-Connection-Wiper-Catalogue-VS-India-2025-1-cdr",
 "horn_relay2026": "955947-Horn-Relay-Leaflet-2026-VS-India-2026-RGB",
 "horn_trumpet2025": "955943-Electronic-Trumpet-Horn-VS-India-2025-1-cdr",
 "fog2022": "Fog-Lamp-2-cdr",
 "clutch_leaflet2022": "PC-Clutch-Leaflet-A4-Foldable-cdr",
 "hyd_leaflet2020": "Valeo-Transmission-Systems-Hydraulic-Leaflets-VSI-Jan-2019",
 "lighting_leaflet2019": "Lighting-Leaflets",
 "clutch_2017_952099": "Valeo-Transmission-Clutch-2017-2018-Catalogue-952099",
 "horn2024": "955897-VS-India-Horn-Leaflet-cdr",
 "brake_leaflet2023": "Brake-Pad-Leaflet-03-01-2023-cdr",
 "hyd_leaflet2023": "Hydraulic-Leaflets-1-cdr",
 "wiper_leaflet2023": "Wiper-Leaflet-A4-Foldable-Q-29-09-2023-cdr",
 "wiper_asean2023": "Asean-Wiper-Catalogue-Q-29-09-2023-cdr",
 "silencio2023": "SUV-Silencio-Leaflet-30-12-2022-cdr",
 "lighting_ttm2026": "955944-TTM-Lighting-Leaflet-VS-India-2026-12-04-2026-cdr",
}
BASE = "https://valeoservice.cld.bz/"
def get(url, path):
    if path.exists() and path.stat().st_size > 0: return path.read_text()
    time.sleep(1.05)
    r = requests.get(url, headers=UA, timeout=40)
    if r.status_code != 200: return None
    path.write_text(r.text); return r.text
def fetch_book(key):
    d = CACHE / key; d.mkdir(parents=True, exist_ok=True)
    slug = BOOKS[key]
    h = get(BASE + slug + "/1/", d / "1.html")
    if not h: print(key, "NOT FOUND"); return 0
    m = re.search(r'href="[^"]*/(\d+)"[^>]*>\s*Last page', h)
    n = int(m.group(1)) if m else 1
    for p in range(2, n + 1): get(f"{BASE}{slug}/{p}/", d / f"{p}.html")
    print(key, n, "pages"); return n
if __name__ == "__main__":
    for k in (sys.argv[1:] or BOOKS): fetch_book(k)
