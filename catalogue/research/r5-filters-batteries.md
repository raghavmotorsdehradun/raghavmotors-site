# r5 filters and batteries (agent filters-batteries)

Extractors: `extractors/r5_bosch_filters.py`, `extractors/r5_batteries.py`. Outputs: `research/r5-bosch-filters.jsonl` (65), `r5-batteries.jsonl` (0), `r5-zip-gaps.jsonl` (0), `r5-mahle.jsonl` (0). No Purolator file. No prices, MRP or coupon values were read into any file. All lines validate as RawRecord.

## Bosch filters (65 records, same part numbers as the existing Bosch research, merged by brand + part number)
- Sources, all in the shop folder: cabin leaflet 1078 (image-only; rendered at 170 dpi and hand-transcribed: 36 application cards, page 2), Standard Cabin Filters List 2025-03 (26 part numbers, hand-transcribed from the text layer), Imported Filters Phase 1&2 (programmatic parse of the text layer; per-make applications) and Phase 1 (adds the 13-character article numbers such as 1457429192HET as alt part numbers).
- 60 of the 65 already existed in r3/r4 Bosch data: these records add OE cross references, cabin media (activated carbon vs particulate), the shop leaflet's application wording, and fitments in the shop's own wording. 5 are new Bosch cabin numbers: F 002 H26 633 (Nexon), F 002 H26 635 (i20 2020+, Venue, Verna, Sonet, Carens), F 002 H26 646 (Creta 2nd gen, Alcazar, Elantra, Seltos), F 002 H26 647 (Kwid, Redi Go), F 002 H26 637 (XUV700).
- Part numbers are formatted like the existing data (`F 002 H24 941`, `1 987 432 424`).
- Leaflet quirks: the Skoda "Octavia old model / Superb old model" card (1 987 432 312) prints OE 6R0820367, which looks like a copy of the neighbouring card; not used (the VW card for the same number prints 1H0091800, which is used). The leaflet lists Porsche Macan (1 987 432 369) but the model is a luxury make and was not added as a fitment. Fitment `model` strings are as printed (engine text included); `fitment_raw` is the truth. In Phase 1&2 Audi engine-code lists such as "A3 16, 18, 18T, 18T Quattro" are only roughly split.
- Imported (European-model) articles carry `specs.imported_article = yes` and a note to check availability. Many fit luxury makes that the build drops.
- Not stored: MRP, eXtra coupon, any money value.

## Mahle and Purolator (0 new records)
- Existing r4-mahle.jsonl (238 PV rows from the 2017 MAHLE ANAND e-catalogue) is the only public India application list found.
- Checked: anandgroupindia.com (sitemap, MAHLE ANAND Filter Systems pages, aftermarket product pages for oil/air/fuel/cabin: marketing text only, no PDFs); mahle-aftermarket.com (/in/ returns 404; /ap/ and /eu/ media centres only have global flyers; the application data lives in the TecAlliance web catalogue, a licensed JS app, not used); purolatorindia.com and catalog.mahle-aftermarket.com failed to connect through the proxy (000). A web search found only retailer/parts-catalogue sites (7zap etc.), which are not usable sources.
- Purolator: the alt part numbers on the r4 Mahle records are the Purolator numbers (e.g. 2252ELI99). No separate Purolator-brand records were written, because the same product would appear twice on the site. See question 1.

## ZIP spot-check (0 gaps)
- Instead of 3 pages, every page of the three PDFs was scanned for ZIP part-number tokens (ZA/ZO/ZD/ZC/ZK/ZF-nnnn) and compared with raw/zip-*.jsonl. Cabin catalogue: 192 tokens, 0 missing. March catalogue: 960 tokens, 1 "missing": `ZO-3031` on p12, which is a typo for a diesel-filter number inside the ZK-8001 kit text (3W/LCV, ZD-3031 exists). Price list: 833 tokens, 1 "missing": `ZA-430` on p5, a line-break fragment of ZA-4301..4304 (all present). Fitment text was not re-compared row by row.

## Batteries (0 gap records)
- Re-ran the Amaron (amaron.com /passenger-vehicles finder, 636 vehicle/fuel lookups, 53 codes) and Exide (exidecare.com finder, 412 lookups, 64 codes) battery finders at 1.1 s per request (cache `cache/r5/`, not in git). The result is identical to round 2 (Amaron 1244 fitment lines, Exide 1508 vs 1510 before; the 2 differences are DRDIN50 and MLDIN50 with one line less). So no new car batteries and no missing fitments came out of the finders.
- Codes that exist in r4 but not in the finders (Amaron Pro 50B20, Fresh FR300/400/650, Black BL600, Exide AGMIDIN70/80/95, EY700L/LF, MT40B20L/R, MLDIN44LH/55/80): the makers publish no finder fitment for them, so they have capacity, terminal and warranty (r4) but no car list.
- Dealer-list codes (raw/amaron_battery.jsonl: APZ-60/50 ... DIN74, 40B20 etc.; raw/sf_battery.jsonl) have no capacity_ah on the Amaron list and no match to amaron.com item codes, so capacity and fitment were not guessed. 41 of 69 Amaron raw rows are non-car (inverter, home UPS, 2W, 3W, tall truck sizes); 18 are car.
- SF Sonic: sfsonic.com answers 301 only; no official page checked. In raw/sf_battery.jsonl the terminal spec is missing on a few car codes whose code carries it (e.g. 60S-DIN44R/LH, 60S-45LBH, 72S-55LS, 60S-DIN66, HX-*): a harness job if wanted. Not edited.

## Open questions
1. Purolator: should Purolator-brand products (shop has the printed Purolator / MAHLE book) be listed under brand "Purolator" with the Purolator number as part number? Needs the owner's decision; as it stands the Mahle records carry the Purolator number as alt number.
2. A newer MAHLE ANAND India application list would need the shop's printed book (photograph or scan the car filter pages) or the owner's login to the TecAlliance catalogue.
