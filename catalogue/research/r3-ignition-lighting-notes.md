# Round 3: ignition and lighting application data (2026-11-30)
Cache: cache/r3-ign/. Extractors: extractors/r3_ngk.py, r3_champion.py, r3_bosch.py (+ r3_bosch_sparkplugs/wipers/filters.py), r3_hella.py, r3_bulb_applications.py. No prices captured anywhere (MRP columns dropped).

## NGK (research/r3-ngk.jsonl, 64 records, all with fitment)
- ngkntk.in HTML pages show a maintenance notice, but the WordPress REST API (`/wp-json/wp/v2/media?per_page=100`) lists every uploaded PDF. Used the 2026/06 charts: 4W-ApplicationChart-ConventionalPlugs / G-Power / IridiumPlugs (.pdf under /wp-content/uploads/2026/06/), plus launch notices (2025/04 New-Product-Launch-details-4WSP-IC.pdf for ILZKR7D8 Fronx; others only used to label Laser Iridium: DILZKAR7C11H, IKER7A8EGS, DILKAR6A11, IKR9J8, ILZKR6Q11, ILKR9Q7G, IZFR6P7, ILZKR7D8, LKR8HI-8).
- Tables parsed with pdfplumber; make for merged cells fixed by model name. Tata Ace, Mahindra CNG pick-up, Maruti Super Carry omitted (commercial). 4 codes from the 2020 charts (BPR6EGP, BPR6EIX, BPR6EIX-11, LTR5GP) were dropped from the 2026 charts, so they are only in research/ngk.jsonl.
- Not done: ignition coil / glow plug charts (not requested), product photos (site down).

## Champion (research/r3-champion.jsonl, 17 records)
- https://www.championautoparts.com/content/dam/marketing/apac/champion-india/Ingition.pdf (found via /en-in/Products/ignition/spark-plugs.html). Image-only; no OCR installed, so pages 3-5 were read visually at 220 dpi. Adds RN9YCC, RN11YCC, series and structured fitment. Bus, genset and 2W rows omitted. fmecat.in part finder returned 503. Chart covers old models only.

## Bosch (research/r3-bosch.jsonl, 546 records)
- Spark plugs (150: 137 plugs + 13 sets): spark_plug_catalogue.pdf Passenger Cars section (p30-44) with OE cross-references (alt_part_numbers). Includes imported luxury makes as printed.
- Wiper blades (147): wiper_blade_catalogue_06-05-2025.pdf, Classic / Clear Advantage / Aerotwin Plus / Aerotwin per vehicle with driver / passenger / set; sizes from the p37 reference (not printed for Aerotwin Plus). Truck, bus, 3W brands and commercial model names skipped.
- Filters (233: 84 air, 54 oil, 50 fuel, 45 cabin): pc_filters.pdf, grid parsed by coordinates; OE numbers as alt_part_numbers; Force Motors and ICML sections skipped.
- Horns (16): horns_retailer_poster.pdf (tone Hz, series). Moto Horns (2W) not written. Poster says 140 mm for H50 904, older sheet 125 mm (noted).
- Not done: brake pads (catalogue_bosch_breaking_systems.pdf 2024, 89 pp, has prices; existing research/bosch.jsonl has 2022 pads), bulbs brochure (image heavy, no per-car chart seen), Aerotwin Plus sizes.

## Hella (research/r3-hella.jsonl, 19 records)
- BI_Disc_Horns_2026.pdf (Hella US sheet, global, not India specific) pages 2, 3, 6 which the first pass skipped. hella.com/in has no catalogue. European brochure (32 pp) not parsed. S98 and some page-6 pairings are medium confidence. S70M motorcycle horns skipped.

## Bulb applications (research/r3-bulb-applications.jsonl, 446 rows, 106 make/model pairs)
- Only Lumax's "Bulb Application Chart" (4WBulbCataloge.pdf, 144 Indian-market rows, columns H/L bulb, high beam, low beam, fog). Models are abbreviated in print (e.g. SWFT, CRTA OM): `model` is my expansion, `model_as_printed` is the original, `model_expansion_confidence` medium where less certain. 9005 / 9006 / 9012 mapped to HB3 / HB4 / HIR2 (original in bulb_type_as_printed). "H/L bulb" rows are emitted as both low and high beam. Fog values of rows 1-14 are missing in the PDF text layer and were read from the page image. Years only where printed in the model label. Parking, indicator, tail, reverse positions are NOT in this chart.
- Failed / not available: Philips India and Osram per-vehicle finders (JS tools, only global PDFs found), Uno Minda catalogue (not attempted), Lumax 4W-bulb.pdf (image only duplicate).
