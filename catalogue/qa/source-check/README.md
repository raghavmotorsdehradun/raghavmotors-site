# Source check: records vs the shop's own PDFs

Scope: 4,247 records from 22 JSONL files whose `source_ref` is a PDF in `inputs/shop/` (r5-lumax skipped, its PDF is not there). Outputs: `findings.jsonl` (48 problems: 13 high, 2 medium, 33 low), `missing.jsonl` (51 printed items with no record), scripts in `scripts/`. No prices are written anywhere.

Method key: T = text layer (pdftotext / PyMuPDF words and tables), OCR = rapidocr on 200 dpi renders (image-only PDFs), V = viewed page image by eye.

| Source (records) | How checked | Result |
|---|---|---|
| amaron_battery (69) | full, T. PN, section/warranty group, terminal, JIS/DIN vs PN; coverage by PN regex | 0 hard problems; 6 low (warranty 9 vs 12 inferred from "G-9/12" header). Coverage 69/69. |
| sf_battery (70) | full, T. Ah, warranty, PN per row; coverage | 0 problems. Coverage 70/70. |
| amaron_lubes (184) | full, T. PN, grade (viscosity/API/JASO), pack per row | 0 problems; coverage 152 printed rows all present. |
| motul (249) | full, T. Row match product + pack + page | 0 hard problems (all 249 rows match); 14 low (grease kg vs header "L"; chain kit 0.3 vs "1 pc"). |
| liquimoly car list (125), 2W list (31), special tec (11) | full, OCR. Item ID, name, pack, viscosity | 0 problems (4 names with "|" vs OCR "I" only). Coverage: all 4W items present; 2W list extra rows are the same IDs as the car list. |
| liquimoly oil brochure (128), additives brochure (70), gaps (4) | full, T. PN, pack, name, specs per column block | 0 hard problems; 4 low (English names are translations of German print). Part numbers broken across lines in the additives brochure are correct. |
| zip-catalogue (969), zip-pricelist (836), zip-cabin (194) | PN full (T); fitment text full (every fragment searched in all 3 ZIP PDFs); cell-level check for part (grid layout too ragged to automate, so fitment-per-cell was not fully verified; about 40 hand-adjudicated) | 3 wrong PNs (ZG-2022 should be ZP-2022, ZG-2075 should be ZP-2075, ZA-9352 should be ZD-9352 fuel strainer, a truck item); 8 records with text of a neighbouring cell leaked into fitment (word "CabinFilter": ZC-6077, ZC-6081, ZC-6326, ZC-6352; ZO-1046 got Polo/Vento); 4 OCR typos (1-20, CAMPASS, INOUSTRIAL, BS-VIEO). Combined PNs printed as ZC-6002-6003, ZC-6303/6306 etc. are matched by the record's single PN (not counted as errors). Specs (dimensions, kit contents) otherwise matched. |
| r5-bosch-brakes (503) | full PN/short key/description via PyMuPDF tables (find_tables, 724 rows); fitment tokens vs all cited pages; V on pages 8, 12, 17 | Specs OK. Fitment: every token exists on the cited pages (many records merge several pages, e.g. "#p12,p14"). 4 low fitment issues (Winger omitted, heading text kept). 29 four-wheeler table rows have no record anywhere (mostly p17: Winger, Supro, Scorpio S2 Mhawk, Baleno, Etios, Hyundai Ascent) → `missing.jsonl`. |
| r5-bosch-horns (17) | full, T + V | 0 problems (voltage, current, diameter, set/single, vehicle icons all match). |
| r5-bosch-filters (65) | PN full; cabin leaflet (28) read visually (all 36 leaflet entries / 28 distinct PNs); imported + standard lists by text | 1 medium: 1 987 432 369 misses Porsche Macan. Coverage: every printed PN has a record somewhere (stage: Phase 1&2 and Standard lists). |
| r5-bosch-wipers (49) | full, V (transcribed all 49 rows by eye) | 0 problems (the "set = driver + passenger" wording is an interpretation). |
| r5-bosch-plugs (28), r5-ngk (24), r5-champion (15) | full via tables (34 rows) | 1 medium: Bosch 0 242 236 810 misses the Hyundai row (Santro, i10, Accent CNG). NGK/Champion fitment match; all chart codes covered. |
| r5-kk-lighting (313) | full OCR (200 dpi). PN on page: 313/313; name words: 311/313 | 2 low (OCR could not confirm a word). Coverage: 125 further KK PNs are in the OCR but not recorded; 19 of them are on car/utility pages (Zen, Maruti 1000, Tavera, TUV-300, Bolero, vans) → `missing.jsonl` (low confidence, OCR). The rest are Tata heavy, Piaggio, Eicher/Canter, DCM (excluded: not 4W). |
| r5-castrol price list (57) | full: name + pack sizes by column position (PyMuPDF, rotated page) | 0 problems on packs (p2-p4). Viscosity/API/ACEA specs come from castrol.com, not these PDFs, so not checked here. 3 printed items without records (TRANSMAX MANUAL 90, AXLE 140, RADICOOL HEAVY DUTY; 4W relevance unconfirmed). |
| r5-castrol-recommendations: RECCO chart (375), booklet p37/38 (175) | model and product found in the source text for 422/550 (rest are multi-product cells or OCR gaps); V of Audi, Ford, Honda, Mahindra rows (sump, fuel, product) | 0 problems found in the sample (about 80 rows). Not fully verified: remaining makes. |

Notable patterns
- Most "errors" an automatic check shows are not errors: records merge several pages/sources (Bosch "#p12,p14"; ZIP price list + catalogue + cabin catalogue), so a cell check against one page gives false alarms. Judge against all cited pages.
- Text from neighbouring grid cells leaks into fitment in ZIP cabin filter records (header word "CabinFilter" is the tell). Search other ZIP records for the same pattern if the extractor is rerun.
- Extractor-added names are translations (Liqui Moly gaps) and unit choices (Motul grease kg) not printed in the source.

Not checked / limits
- ZIP: per-cell fitment (extra cars printed in a cell but missing from a record) was not verified for all 2,000 records; only spot-checked by hand.
- RECCO chart: about 80 of 375 rows viewed; booklet p37/38 only by text match.
- KK list: OCR only, no visual review of pages; fitment per item not available (names only).
- 2W/3W/truck records were PN-checked like the rest but are not part of the coverage list.
- Liqui Moly Two-Wheeler OCR: all rows read; Special Tec fully matched.
