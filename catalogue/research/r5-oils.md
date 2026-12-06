# r5 oils, fluids, additives, car care (agent "oils", 2026-12-06)

All records validated with `harness/models.RawRecord` (castrol 61, waxpol 70, bardahl-gaps 23, liquimoly-gaps 4). No prices written anywhere (price columns of the Castrol PDFs were used only to see which pack-size column a row sits in, then discarded). English text only; no "counter"/"sourced" wording. Nothing in raw/, unify/, harness/, src/, public/ was touched.

## Outputs
| File | Rows | What |
|---|---|---|
| research/r5-castrol.jsonl | 61 | Castrol India car products: 28 car engine oils (names + pack sizes from the shop's price-list PDFs, specs/images matched from earlier castrol.com data), 3 Radicool coolants, 2 ATF, 2 manual gear oils (TRANSMAX), 2 brake fluids, 16 Auto Care items (4-wheeler and 2/4-wheeler), 4 booklet-only (Manual GL-4 80W-90, Axle GL-5 85W-140, Formula Gel Grease, Premium Longlife Grease) |
| research/r5-castrol-recommendations.jsonl | 550 | oil-to-car rows in the SAME fields as r3-oil-recommendations.jsonl (brand, make, model, variant, fuel, year_from/to, component, fill_capacity, tier, recommended_product, viscosity, change_interval, source_ref) plus products_all, emission_standard, chart_colour_key, source_chart, notes. One row per (model, recommended product). 375 rows from the RECCO chart (current models), 175 from the booklet "Passenger Cars" chart (older models, pp. 69-72) |
| research/r5-waxpol.jsonl | 70 | Waxpol car care, fluids, greases, engine specialities from the official site waxpol.com (names, pack sizes, description, image URL per product) |
| research/r5-bardahl-gaps.jsonl | 23 | Bardahl auto-care and maintenance articles (India product numbers, pack, image) that r4 left out |
| research/r5-liquimoly-gaps.jsonl | 4 | 4 Liqui Moly car-care articles missing from raw/liquimoly-additives-brochure.jsonl |
| extractors/r5_castrol.py, r5_waxpol.py, r5_bardahl_gaps.py, r5_liquimoly_gaps.py | | re-runnable (python3 -I extractors/<file>, from catalogue/) |

## Castrol
- Price pages (List and MRP are the same products; MRP page lacks the 210 L / 50 L drum columns): car oils p4, coolants/ATF/gear p2, brake fluid p3 (printed under the motorcycle page), auto care p5. Pack sizes mapped from the column under the header; drums 20 L and above dropped (workshop packs). Truck, tractor, bike, scooter, industrial lines not written.
- The price list prints "MAGNATEC 5W-30"; booklet and chart call it "MAGNATEC Stop-Start 5W-30". Treated as one product (noted on the record). MGO / MGDO are written as printed (no source says what they stand for).
- Booklet pages 3-8 (GTX 20W-50, GTX Diesel, Magnatec 10W-40, Stop-Start 5W-30, Edge 5W-40) add application text, claims and the booklet's own "Available in" size list in specs (these differ a little from the newer price list, e.g. Edge 5W-40 booklet 1/4/5 L vs price list 1/3.5/4 L: price list is the newer file, both are kept).
- RECCO chart (RECCO CHART_72x48_Reignite.pdf) has no text layer (text outlined). I read it from 72 dpi renders in 8 crops and typed the table into CHART in extractors/r5_castrol.py. Risks: (a) typed by eye, a wrong digit in a sump value is possible, spot check recommended; (b) a few Renault petrol rows print MAGNATEC DIESEL 15W-40 as the oil (kept as printed, flagged in notes); (c) bare "0W-20 / 0W-16" at the end of a list was read as MAGNATEC grades (flagged in notes); (d) chart colour key (black = before BS-VI, green = BS-VI, red = both) kept only where a whole make block has one colour, otherwise null; Hyundai has explicit BS-IV / BS-VI headings (emission_standard). Sump blank in the chart for some rows: fill_capacity null.
- Booklet old-model chart: parsed from word positions (not by eye). Blank oil cells (Swift Dzire Petrol (Old), Gypsy) give rows with recommended_product null. Includes Mahindra pickups / Maxitruck (lcv) as printed. Tata truck/bus pages (73-76) and the tractor wet-brake list skipped.
- Car makes/models in the chart that may not exist in unify/cars.yaml (Hector Plus, Kiger, Triber, Magnite, Kicks, Urban Cruiser, Glanza, Alcazar etc.) are written as printed; the build matches aliases.

## Waxpol
- waxpol.com is an older static site (no robots.txt; the host returns a loader page for unknown paths). Pages listing products: polishes-n-cleaners, lubricants, sponges, home-hardware (WRX only). Detail pages parsed for description, "Packing" line, image. The leaflet (waxpol-product-leaflet-2025-QR.pdf, image only, 2 pages) was read by eye and agrees with the site; items only in the leaflet (e.g. Dry Graphite Lubricant, Chain Lube, Ecosaver Premium 6-Piece Kit, All Purpose & Dashboard Polish with foam applicator) are NOT written, because the site gives no page or image for them (the Ecosaver 6-piece kit page was not found; "Car & Household Kit 16 pcs" was).
- Listing mistakes on the site: "All purpose & dashboard polish" links to the windshield-cleaner page and "Tyre Polish Quick Shine" to the Ecosaver Glaze page: both dropped to avoid wrong text and photos. Image is a small icon-size file on some pages, check size before the pipeline.
- Left out as not car related: floor/furniture/shoe/metal/silver polish, disinfectants, scooter polish, tractor/backhoe/hydraulic/gun oil, 2T/4T bike oils, chain lube, e-rickshaw gear oil. Kept with vehicle_segment unknown: XDH Plus 15W-40 CH-4, XDH 20W-40 CF, CNG 20W-50 (the site says "all diesel engines"/"CNG engines" with no car statement). SNX 5W-30 SN is car.
- Specs: pack_sizes is the whole line's pack list as printed (not per-size records). Some packs (205 L, 20 kg) are workshop sizes.

## Completeness checks of earlier extractions (nothing re-written)
- Motul July'26: 249 raw rows = 249 rows parsed independently from the text layer, same names per page. Complete.
- Amaron Hi-Life: 184 part numbers in the PDF = 184 in raw. Complete.
- Liqui Moly car price list: 125 rows (p2 25, p3 30 checked by eye against the page images; p4-p6 counts consistent); pages 1, 7, 8 are cover/terms. Special Tec T list: 11 of 11 rows. Oil brochure: 128 of 128 article numbers. Additives brochure: 70 held, 4 articles missing (1542, 1545, 1555, 1600: tar remover, car wash and wax, car wash shampoo, silicone and wax remover, only German names printed) now in r5-liquimoly-gaps.jsonl. The brochure is a 28-page image-heavy file; articles printed in other formats than "VPE, Art.-Nr." were compared against raw by article number only for those four lines, so a missed item with a different layout is possible.
- Shell: helix-for-cars.model.json lists 11 Helix cards, all held (r3-shell also holds 21 LubeMatch products). Mobil: official sitemap has 690 oil-lubricant pages; every car page is held, others are industrial/truck/bike. Delphi oils: only the APAC pages exist (r3 holds all 10). No new records for Shell, Mobil, Delphi.
- Bardahl: r4 covered motor oils, additives, coolants; Auto Care, Mechanical Maintenance and Accessories sections were still out: 23 records written (chain lube/chain cleaner skipped).

## Failed / not done
- Castrol India car finder still disabled (r3), so the chart PDF is the only Castrol oil-to-car source.
- Shell LubeMatch coverage was partial in r3 (not re-run).
- Waxpol leaflet items without a site page (see above). Waxpol packs not per-size.
- Liqui Moly/Special Tec/Oil Brochure not re-verified beyond the checks listed.

## Open questions for the shop / lead
1. Castrol MAGNATEC 5W-30 vs "Stop-Start": confirm they are the same pack the shop stocks.
2. Waxpol XDH / CNG / Auto Max oils: car or truck? (set unknown / not written for Auto Max, which the site lists only under light commercial and 3-wheelers).
3. Does the shop want Castrol Auto Care and Bardahl care items on the site (written, easy to drop)?
4. Booklet chart rows for Mahindra pickups and Maxitruck are lcv; drop if the site is cars and SUVs only.
