# Bosch (Bosch Limited, Automotive Aftermarket India)
Research date 2026-11-29. Output: `research/bosch.jsonl` (179 records: 99 brake pad kits, 31 brake shoe kits, 32 wiper blades, 17 horns). Extractor: `extractors/web_groupa_bosch.py`.

## Official sites
- India aftermarket: https://ap.boschaftermarket.com/in/en/ (e.g. /in/en/parts/wiper-blades/ , /parts/wiper-blades/bosch-clear-advantage-wiper-blades; reachable, not crawled). PDF host: https://www.boschaftermarket.com/xrm/media/images/country_specific/in/... (global site; robots.txt request returned the site's HTML, no rules seen).
- https://www.bosch.in is corporate; https://www.boschautoparts.com is the US site (not used).

## PDFs used (downloaded to inputs/web/groupa/bosch/)
- Brakes: `.../services_and_support_1/downloads_10/pdf_5/bosch_automotive_india_brakes_catalogue.pdf` (19 pp, Apr 2022): front/rear pad kits and shoe kits with part number (F 002 H23 639-8F8), short key (PD639), application text. MRP column ignored. 
- Wipers: `.../pdf_5/new_wiper_blade_catalogue_2023.pdf` (33 pp; Eco and Clear Advantage blades per model with size) and older `.../parts_11/pdf_8/bosch-wiper-blades-india-catalogue.pdf` (20 pp, not parsed).
- Horns: `.../parts_11/pdf_8/bosch-vehicle-horns-india-catalogue.pdf` (1 p, A3).
- Spark plugs / ignition: `.../pdf_5/bosch_gasoline_parts_and_sensors.pdf` (180 pp, 2023): luxury-car heavy, lists ignition parts per model, no Indian spark plug chart: not parsed. Bosch spark plug range for Indian cars (e.g. Super Plus, Platinum) is not in my set: look on ap.boschaftermarket.com/in/en/parts/ (ignition). Lubricants: not found.
- Other catalogue links seen: `2w_3w_new_catalogue_2023.pdf`, `271_bosch_uku_programme_booklet_13-4-20.pdf`.

## Quality
- Brake pads/shoes: high confidence (clean line structure). Application text printed per row, usually the car model name.
- Wipers: table cells are ragged, so only a part-to-size map consistent across rows was taken (e.g. Eco 3 397 011 644 = 16 in, Clear Advantage 3 397 016 576 = 16 in, set 3 397 010 057 = 24/16). 32 SKUs medium confidence. Per-model fitment is NOT extracted (stored in the PDF; hand/ML parsing needed).
- Horns: 17 SKUs with voltage/current/diameter; variant-name column ("Europa", "Impact Horns") is not aligned to rows, so it is only given as unpaired text.
- No images extracted (PDF only).

## Later
Parse the wiper vehicle table properly (pdfplumber word coordinates), crawl ap.boschaftermarket.com product pages for photos, and find Bosch India spark plug and lubricant catalogues.

## Round 2 update
Wiper fitment is now extracted from the older `bosch-wiper-blades-india-catalogue.pdf` (clean "Model from till part-numbers" rows, 290 rows): each wiper SKU's `fitment_raw` lists "Make Model from-till (driver/passenger side)", e.g. 3 397 011 650 -> Maruti Suzuki A-Star, Ertiga, Ritz, SX4... Make comes from the heading lines (carried down pages); part-number roles are decided by prefix (3 397 011 6xx Eco, 3 397 016 5xx Clear Advantage, others Eco sets). 38 wiper SKUs now (6 more than before), 185 records total. Wrapped model fragments (e.g. "[M20M]") are not appended to the model name. Sizes are only known where the 2023 catalogue map covered them.
