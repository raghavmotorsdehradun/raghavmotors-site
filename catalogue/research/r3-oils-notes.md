# R3 oils: official-site data for passenger-car lubricants (30 Nov 2026)

All data fetched from each brand's own official site or the public API behind its own selector, with a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, responses cached under `cache/r3-oils/`. No prices captured. No retailer/marketplace sources. Extractors: `extractors/r3_oils_<brand>.py` (shared helper `r3_oils_common.py`; recommendations: `r3_oils_shell_lubematch.py`, `r3_oils_motul_advisor.py`, `r3_oils_mobil_oem.py`, `r3_oils_reco_build.py`).

## Counts

| File | Records | Distinct product names | Records with specs.pack_size | With image | With part_number (brand SKU) |
|---|---|---|---|---|---|
| research/r3-castrol.jsonl | 25 | 25 | 14 | 25 | 0 |
| research/r3-shell.jsonl | 32 | 32 | 10 | 11 | 0 |
| research/r3-mobil.jsonl | 33 | 33 | 2 | 10 | 0 |
| research/r3-servo.jsonl | 38 | 38 | 0 | 0 | 0 |
| research/r3-motul.jsonl | 23 | 22 | 23 | 23 | 23 |
| research/r3-delphi.jsonl | 10 | 10 | 1 | 10 | 0 |
| **total** | **161** | | | | |

Recommendations: research/r3-oil-recommendations.jsonl = 2078 rows ({'Shell': 1004, 'Motul': 1052, 'Mobil': 22}).

Product types per file: castrol: {'engine oil': 25}; shell: {'engine oil': 24, 'gear oil': 7, 'atf': 1}; mobil: {'engine oil': 27, 'atf': 2, 'gear oil': 4}; servo: {'engine oil': 26, 'gear oil': 1, 'coolant': 6, 'brake fluid': 5}; motul: {'atf': 2, 'engine oil': 16, 'other fluid': 1, 'gear oil': 1, 'coolant': 2, 'brake fluid': 1}; delphi: {'engine oil': 2, 'coolant': 2, 'atf': 1, 'brake fluid': 5}

## What was fetched, from where

**Castrol** (`r3-castrol.jsonl`, extractor `r3_oils_castrol.py`)
- Range pages (consent cookie `r_ind=true` needed): `https://www.castrol.com/en_in/india/home/products/our-brands/automotive/{magnatec,edge,gtx}.html`: grades, API/ACEA/ILSAC, OEM approvals text, type, description, application text (fuel). Fuel-saving claims that quote a rupee amount were deliberately dropped.
- Castrol India product finder API (the call behind `https://www.castrol.com/en_in/india/home/product-finder.html`): `https://www.castrol.com/castrol-global-oil-selector-maps/api/oil-selector-experience-api/api/v1/products/all` with headers `countryCode: IND`, `languageCode: ENG` gave 39 products (14 car, 5 Edge, 2 GTX, 1 Magnatec, rest bikes). Six car products not on the range pages were added (GTX 5W-30, GTX Diesel 15W-40 CI4+ and CF-4, Edge Euro Car 0W-20 M, Edge 0W-20 EC, Edge 5W-30 LL).
- Official statements about cars: Magnatec 5W-30 T "Approved by TATA MOTORS for Gasoline/Diesel versions of BOLT & ZEST"; GTX Diesel 15W-40 "Tata approved" (both in oem_approvals and fitment_raw).
- Pack sizes: NOT printed anywhere on the Indian site (every product has an empty `productVolumeIds`). `specs.pack_size` is set only where the packshot file name shows one size (3 L / 3.5 L / 5 L); this is not the full range of sizes.
- Failed: `thelubricantoracle.castrol.com` is an industrial/marine tool behind a login (403 without a browser UA, JS app with account forms); not used. The India car vehicle finder is switched off (`vehicleSearchEnabled: false` for IND; `/makes`, `/models`, `/vehicleSearch` return the error page), so no Castrol oil-to-car data.

**Shell** (`r3-shell.jsonl`, `r3_oils_shell.py`, `r3_oils_reco_build.py`)
- `https://www.shell.in/fuels-oils-and-coolants/helix-for-cars.model.json`: 11 Helix cards (title, spec line, tag, packshot). Pack size (4 L / 5 L) only from the packshot file name; 1 card (HX6) has none. The "Buy on Amazon/Flipkart" links were ignored.
- 21 more products (Helix Eco, Extra, SUV, FuelSave, Ultra ECT, HX8 SP/X, HX5 and Spirax gear oils / ATF) appear only in Shell's own LubeMatch recommendations. They are written as low-confidence records with name, viscosity and Shell's own product text, no pack/spec/image (`web-shell-lubematch-in-r3`).
- Shell consumer coolant page (`/fuels-oils-and-coolants/shell-coolant.html`) is heavy-duty equipment coolant (Extra, Longlife Plus/HD); not written.

**Mobil** (`r3-mobil.jsonl`, `r3_oils_mobil.py`)
- Product pages from the official sitemap (`https://www.mobil.co.in/en-IN/-/media/files/wep/sitemapxml/mobil-in/sitemap-en-in-pages-0.gz`), page `https://www.mobil.co.in/en-in/our-products/oil-lubricants/<slug>`: 27 car engine oils, 2 ATF (ATF 220, Dexron-VI), 4 gear oils (Mobilube GX-A 80W, FE Plus NG 75W-85, LS 85W-90, GX 80W-90). Truck/diesel-fleet pages (Delvac, Mobil Super Diesel TM, Diesel Special, Mobilube HD) and bike pages skipped.
- No pack sizes or part numbers on the Indian pages (two pages carry a size only in the image folder name). Only 10 pages have a pack image.
- `https://www.mobil.co.in/en-in/motorist/car/recommended-for-your-car/product-oem-<make>` (15 makes) give make-level product lists: 22 rows in the recommendations file. Mobil Super 1000 TM 15W-40 states "recommended ... Tata Motors Passenger Cars and Multi Utility Vehicles" (in fitment_raw).
- Not done: the Mobil product selector (`/en-in/product-selector`) is a JS app on `/api`, which robots.txt disallows.

**Servo** (`r3-servo.jsonl`, `r3_oils_servo.py`)
- Product data sheet PDFs linked from `https://iocl.com/automotive-lubricating-oils` (Passenger Car Motor Oils + Hyundai Servo gear oil) and `https://iocl.com/automotive-speciality-oils` (Radiator Coolants, Brake Fluids; the Force Motors brake fluids were left out as commercial). Column-aware PDF parsing; one record per SAE grade where a sheet lists several grades. Fitment statements captured in fitment_raw: Maruti Genuine Oil (Maruti Udyog "for all petrol vehicles ... Maruti 800/ Van / Gypsy/ Esteem/ Wagon R / Zen / Alto / Swift"), Hyundai Servo oils/coolant/brake oil/gear oil (approved by Hyundai Motor India), Lancer oil/coolant/brake oil.
- No pack sizes, part numbers or photos exist on iocl.com. Several sheets date from 2007 to 2013 (API SF/SG/SJ). Servo Greenmile sheet is an image PDF (no text; low confidence, no specs). The consumer lines seen in the market (Servo Futura, Prime, Pride Plus) are not on the site except Futura Synth 5W-50.

**Motul** (`r3-motul.jsonl`, `r3_oils_motul.py`)
- `https://www.motul.com/en-IN/products/<id>` (100 product ids from `https://www.motul.com/sitemaps/en-IN/sitemap.xml`, data in the page's `__NEXT_DATA__`): one record per variant with a printed pack size and Motul's SKU as `part_number` (9 car oils, CVT/DCT fluids, gear, coolants, DOT 4, LHM+; 23 records / 22 names). The India pages leave API/ACEA/approvals fields empty, so those specs come only from description text. Variants with a SKU but no pack size (4100 Power, 4000 Motion Plus, X-Tec Plus extra SKUs) were skipped. CNG Expert oils are marked vehicle_segment "unknown" (written for CNG fleets). Moto, scooter, truck, agri, workshop and car-care items skipped.

**Delphi** (`r3-delphi.jsonl`, `r3_oils_delphi.py`)
- `https://www.delphiautoparts.com/apac/products-and-technologies/engine-oils` and `/coolant`, `/brake-fluid`, `/transmission-oil` (APAC site; no India page). Prestige Plus (full synthetic), Prestige (semi synthetic), OAT coolant (4 L pack printed), HOAT coolant, transmission oil (ATF), brake fluid DOT 3 / 4 / 4 LV / 5.1 / LHM+. No viscosity/API/part numbers. The brake-fluid page lists sizes (250 ml, 500 ml, 1 L, 5 L, 20 L) for the range as a whole, so they are kept in `specs.pack_sizes_listed_for_range`, not expanded to per-size records (the page does not say which type comes in which size).

## Oil-to-car recommendations (`r3-oil-recommendations.jsonl`)
- **Shell LubeMatch India**: the selector at `https://www.shell.in/fuels-oils-and-coolants/lubematch.html` is an iframe React app. It calls `https://d126xd59kaz5rr.cloudfront.net/api/proxy/oats/shell-lmc-in/{browse,search,equipment/<id>}` with no login (the feed id was guessed from the app's `shell-lmc-gb` constant; the key in the bundle was not needed for this feed). Equipment listing (all makes) cached; equipment detail fetched newest model years first for 20 Indian-market makes (years 2013 on, 4272 entries queued, about 1800 fetched before I stopped to respect time). Rows carry component (Engine, manual/automatic transmission, differentials, power steering), fill capacity, tier (Premium/Standard/Alternative), Shell product, viscosity and change interval where given. Rows are merged across contiguous model years. Coverage is therefore partial: model years about 2021 to 2027 for most makes, older years mostly missing. Re-running `python3 -I extractors/r3_oils_shell_lubematch.py fetch 2013` then `r3_oils_reco_build.py` continues from cache.
- **Motul Oil Advisor**: public API `https://gateway-apim.motul.com/oil-advisor/{vehicle-brands,vehicle-models,vehicle-types,recommendations}`. Under the India locale (`locale=en-IN&BU=IN`) the vehicle list works but recommendations come back empty; with `locale=en-GB&BU=GB` the same API returns capacity, engine code, viscosity and UK-range products. Read for Tata, Mahindra, Suzuki, MG, Isuzu (365 vehicle variants); written compactly as 1052 rows (Normal usage, under 150 000 km, one row per variant and viscosity, first-listed product). Treat product names as UK range, and Suzuki entries as European-spec models.
- **Mobil**: 22 make-level rows (see above).
- **Castrol, Servo, Delphi**: none (Castrol India vehicle finder disabled; Servo and Delphi publish no selector).
- Not attempted: Liqui Moly oil guide (not in this brief's brand list).

## Rules followed
No prices anywhere (checked all output files for currency/price words; Castrol fuel-saving rupee claims removed). No retailer or marketplace data. No git, no harness runs, nothing installed. Existing files not edited (new `r3_*` files and `extractors/r3_oils_*.py` only; `cache/r3-oils/` holds the fetch cache).
