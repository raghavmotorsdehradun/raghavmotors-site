# r5 brakes, plugs, wipers, horns, clutch (agent brakes-plugs, 2026-12-06)
No prices captured anywhere (MRP columns skipped). Extractors: `extractors/r5_*.py` (shared `r5_common.py`). All lines validated as RawRecord.

| File | Records | Source | New vs existing |
|---|---|---|---|
| r5-bosch-brakes.jsonl | 503 | shop PDF `bosch_automotive_india_brakes_catalogue.pdf` (19 pp, Apr 2022) | all new PNs: 108 discs, 69 wheel cylinders/kits, 23 liner kits, 6 brake fluid (DOT 3/4, fits all), 33 starred pad kits + 4 shoe kits missed earlier (ceramic, coated red), ~190 master cylinder/clutch cylinder/booster/reservoir parts (one record per PN, applications merged). Segments: 397 car, 68 lcv, 38 cv (Ace, 407 etc. are marked lcv/cv) |
| r5-bosch-horns.jsonl | 17 | shop PDF horn sheet | same 17 PNs as bosch.jsonl; adds series name per PN (Fanfare EC9C, Europa, FC4 Disc, Impact, Mini, Off-Roaders, Sharptone, Symphony, Scarlet) read from the rendered page, vehicle types from icons. Conflict: r3-bosch.jsonl calls F 002 H50 961/964 "Impact"; the sheet has Impact = F 002 H10 187/188 |
| r5-bosch-plugs.jsonl | 28 | shop PDF "Updated_PC Spark Plug Application Chart" (2 pp, 9 makes) | 27 already in r3-bosch (adds Indian-car fitment, OE numbers, pack size); 1 new PN (F 002 G40 510 = WR8DC) |
| r5-bosch-wipers.jsonl | 49 | shop PDF "Wiper Blades.pdf" (image only, p2 table read by eye) | all 49 PNs already exist; adds inch/mm sizes, range, set side lengths, fills 6 PNs with "?" size in bosch.jsonl. Note: this PDF calls 3 397 011 6xx "Eco"; r3 called them "Classic" |
| r5-bosch-clutch.jsonl | 21 | official Bosch India Clutch Components catalogue v1.0 July 2026 (https://www.boschaftermarket.com/xrm/media/images/country_specific/in/parts_11/clutch_components/pdf_77/bosch_clutch_components_catalogue.pdf, linked from ap.boschaftermarket.com/in/en/parts/clutch-components/) + shop photos of leaflet/table | all new: clutch sets 0 986 150 000..021 (no 015), OE numbers, disc diameters, full model lists; years (SOP-EOP) from the photographed table where legible (glare hid some rows, catalogue fills those models without years) |
| r5-tvs-girling.jsonl | 149 | partscatalogue.brakesindia.com, VAN and PICKUP segments (round 2 did CAR + MUV/SUV only), 57 model lookups | 92 new PNs, 57 existing PNs with extra fitment. Mostly goods vehicles (Ace, Bolero pickup, Intra); useful ones are Maruti Omni/Eeco/Versa, Tata Winger/Xenon. segment lcv |
| r5-ngk.jsonl | 24 | NGK column of the Bosch chart (equivalents per car) | 6 new codes (BP5EY probably a chart typo for BPR5EY, ILZKR-6F11 = existing ILZKR6F11 spelt differently, LZKR7B-DE, IZFR6P8, PLFER7A8EG, ILKER7A8EGS), 18 add fitment to known codes |
| r5-champion.jsonl | 15 | Champion column of the Bosch chart | 9 new codes (RA8YC, RER8WYPB4, RER8MC, RC89WYP4, REA8MX, RC8DMC, RES9YCC4, RC12LYC5, REC10YC4) = newer Indian cars the 2020s Champion PDF lacks |
No r5-valeo.jsonl (nothing found).

## Method notes
- Brakes: PDF text layer, row parser (part number line, short key, description, application lines; price line dropped). Names contain Bosch abbreviations (TMC = tandem master cylinder, CMC/CSC = clutch master/slave cylinder, FLWI = fluid level warning indicator, LSPV = load sensing pressure valve): harness/cleaning should expand them. Heading text (vehicle group) is prefixed to the application for actuation parts.
- Plug chart: pdfplumber tables. When a row lists several Bosch plugs they are alternatives (petrol vs CNG, pack size); type formulas assigned only when counts match, else listed in notes.
- Clutch photo table was skewed with a glare spot; the official catalogue replaced guesses.

## Failed / not possible
- Valeo: valeoservice.in/en-in/catalogs (5 pages, paging ignored) lists only HD clutch, hydraulics, horn/relay, brake pad, wiper, lighting leaflets (2025/26). No passenger-car clutch catalogue. Not parsed this round (existing valeo.jsonl already covers brake pads, hydraulics, wipers, horns; leaflets are image links I did not fetch).
- NGK: ngkntk.in HTML product pages still show the "Emergency Maintenance Notice"; sitemap lists only the same 2020 chart PDFs (already extracted). No Laser Iridium page or chart anywhere on the site.
- Champion: championautoparts.com/en-in works; its "Ingition.pdf" and Catalogue.pdf carry the same 4W chart already transcribed (15 plugs). fmecat.in finder is behind an Anubis proof-of-work wall (not bypassed). 
- boschaftermarket: /in/en/parts/clutch-systems/ is 404 (right page is clutch-components).
- Photos: the "Bosch clutch" photos are `...7.59.43 PM.jpeg` (leaflet) and `... (1).jpeg` (table). The `4.12.05 PM` photo is Motojet cover, not Bosch.

## Open questions
1. Is "Laser Iridium" the shop's name for NGK Iridium IX (existing chart) or the separate Laser Iridium line? Needs a shop photo/list.
2. Wiper range naming: Bosch PDF says Eco, existing r3 says Classic for 3 397 011 6xx; which to show?
3. Bosch horn "Impact" PN conflict (see above).
4. Sheets such as the TVS Girling goods-vehicle rows are kept with segment lcv for the harness to drop.
