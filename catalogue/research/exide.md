# Exide (batteries)
- Official consumer site: https://www.exidecare.com (corporate: exideindustries.com). robots.txt: Allow all. Sitemap lists a few vehicle pages only; the full finder is `https://www.exidecare.com/find-exide/batteries-for-car-suv-muv` (ASP.NET form).
- How the finder works (reproduced by the extractor, no JS needed): `GET /find-exide/getProductData.aspx?segment=CAR/SUV/MUV&ManufactureName=<MAKE>&fnName=populateModel` returns the model `<option>` list, then `~~~`, then `MODEL***fuelcode^...` (01 petrol, 02 diesel, 03 LPG, 04 electric). Then a POST of the page's hidden fields with `__EVENTTARGET=btnGetIt`, `DDLManufacture`, `DDLModel`, `DDLStartType` (+ `HiddenFieldModel`, `HiddenFieldStartType`) redirects to `/battery-for/car-suv-muv/<make-slug>/<model-slug>/<fuel>` (slugs: lower case, `.`->`46`, `/`->`47`, odd characters mangled), whose HTML lists the fitting batteries (series, code like `EY34B19L`, warranty months, packshot `https://www.exidecare.com/assets/ProductImages/<CODE>.jpg`, tagline). The page also prints MRP: NOT captured. Product detail pages `/find-exide/products/<series>/<code>` give dimensions, weight, capacity (Ah) and terminal layout (captured).
- Makes available: 40 incl. Maruti, Hyundai, Tata, M&M, Honda, Toyota, Kia, Renault, Nissan, Ford, VW, Skoda, MG, Jeep, GM.
- Run state: the crawl ran at about 3.5 s per vehicle; it was cut off by the time box. Coverage in `exide.jsonl`: see the report (records 25; cached vehicle lookups in `cache/groupb/exide_finder.json`, resumable: run `python extractors/web_groupb_exide.py` again to continue, `--build` to rebuild the JSONL from the cache).
- Model names are as Exide prints them (many duplicates differing in case/punctuation, e.g. "ALTO 800" / "ALTO-800-(Non - LPG/CNG)"); fitment `year_from/year_to` are not available.
- Extractor: `extractors/web_groupb_exide.py`.

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.

## Coverage at hand-off
Finder lookups completed: 149 vehicle/fuel combinations, all Maruti Suzuki (65 models) plus a few Hyundai; 25 battery codes. Hyundai, Tata, M&M, Honda, Toyota, Kia, Renault etc. still to crawl (resume command above).

## Round 2 update
Crawl completed for Maruti, Hyundai, Tata, Mahindra, Honda, Toyota, Kia, Renault, Nissan, Ford, VW, Skoda, MG, Jeep (480 vehicle/fuel lookups, 3 s between requests; Chevrolet/GM returned no models). 64 battery codes. Model names normalised (case/punctuation/"Non-LPG/CNG" variants merged to one display form; raw variants kept in fitment_raw).
