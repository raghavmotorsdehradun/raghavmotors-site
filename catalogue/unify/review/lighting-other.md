# Review: Lighting, Accessories, Mirrors, Electricals, Clutch, Audio, Exhaust ("lighting-other")

Worksheet: 1,498 products. File: `lighting-other.jsonl` has 647 lines (522 with specs, 87 with fits, 44 titles, 16 drops, 2 tags, 0 merges). By brand: Lumax 460, Galio 108, Uno Minda 67, Amaron Hi-Life 10, Valeo 2. The file loads with `review.load()` and every key exists in the worksheet.

## Main findings

### 1. Galio car covers: 35 products are really 254 (size codes, not cars)
- Galio's own store (galioindia.com/products.json) reuses one SKU code for many cars: GFEB-019 is on 23 different cover products, GFEB-012 on 19, GFEB-018 on 19, GFEB-014 on 17. The worksheet keeps one product per code, so every "Galio GFX Car Cover" shows the same title and a car list taken from the first name.
- Also the store's current title for a code can differ from the worksheet's name (GFEB-005 is "Swift" in our data, "S-Presso" on the live page for the same code). The code is a size class, not a car.
- Fixed: car lists rebuilt from all of the maker's product names under each code (35 lines, confidence medium). Titles stay identical; the "Fits ..." tiles now differ and carry the right cars. Several lists were cut short (GFEB-020 had 2 of 5 cars, GFEB-033 had 5 of 13, GFEB-034 had 1 of 10).
- Open: the real fix is one product per Galio cover (title "Galio GFX Car Cover for <car>") with the code as part number. Needs a pipeline change (keys from the product page, not the SKU). Not done here.

### 2. Galio floor and trunk mats: transmission, seats and edition missing
- Pairs like GLLM-040-A / GLLM-040-M (Harrier) differ only by Automatic or Manual (pedal layout), which was invisible. Added `transmission` (53 products), `seats` (6/7 seater: Safari 2021, XUV 7XO, Hector Plus, XEV 9S), and `version` where the name carries it: Thar Roxx, Fortuner Legender, Nexon EV Max, Curvv EV, XL6 CNG, "With trunk mat" (XUV 7XO, XEV 9S, XUV500), Neo Drive.
- Wrong car links corrected from the maker's own names: GLLM-024 was linked to Maruti Eeco instead of Ford EcoSport; GLLM-055 to Alto instead of Alto 800; GLLM-084 to i10 instead of Grand i10; GLLM-111 to Etios instead of Etios Liva; GLLM-017/GFTM-007 to Innova instead of Innova Crysta; GLCM-004 was missing Victoris; GLCM-009 had the model years mixed up (Baleno 2023 instead of 2015, Glanza 2022); GLLM-067 and GLLM-047 had wrong year ranges.
- GALIO IP-008-D "Itter Aromatic Car Air Freshener" sat in floor mats with a Chevrolet link: retitled and car link removed. GFXU-052 "Rapid" side vent was linked to Skoda Rapid; Rapid is the product style name (universal), link removed.
- Thar Roxx, Fortuner Legender, Hector Plus, Nexon EV and Curvv EV are only aliases of Thar, Fortuner, Hector, Nexon and Curvv in `cars.yaml`, so the fits tile cannot tell them apart. I used `version` for now. Request to the lead: add Thar Roxx (2024-) as its own model and give Thar its 2010-2024 range, and the same for the others if the owner wants it. I could not edit `cars.yaml`.

### 3. Lumax lamps (catalogue PDF LumaxPVLightingCatalog.pdf)
- Tail lights, headlights, fog lamps and indicators carried no specs at all, so 131 tail lights share one title. Decoded from the maker's own part code and printed description: `version` (tail lights: With wire = RCA/TLA assembly, Without wire = RCU lamp unit, 147 products; headlights: Assembly = HLA, Unit = HLU, 168), `position` (Body side, Trunk side, Upper from the BS/TS/UP part suffix, only where every part number of the product agrees: 22), `technology` (LED 23, Projector 6), `side` for single-side products whose title did not show it (57; from LH/RH in the description or a matching L/R part pair), fog lamps `position` Front/Rear (45) and `pieces` Set of 2 for "-SET" codes (13).
- "With motor" headlights: the pipeline took the page label from the PDF layout. Three conflicts with the printed description (for example 146-HLA-QWML, whose description says W/O MOTOR while the page label said WITH MOTOR) were corrected to the description (levelling_motor changed), confidence medium.
- 40 Lumax titles: 28 items were titled "Lumax Lamp" although the part code says fuel tank cap, room lamp, roof lamp, front combination lamp, safety reflector, front turn signal, fog lamp or headlight. Lenses (SIL, BLL, TLL, RCL) were titled as the whole lamp; retitled "... Lens".
- Dropped: 073-PAS and 073-PAS-24V (bus/truck public-address system).
- Bulbs: the "-RL" Lumax bulbs belong to the "Rally Plus" range in the bulb catalogue (4WBulbCataloge.pdf), the plain codes to the standard halogen range; both share one title (H11, H3, H4, H7, H8). Added `range` Rally Plus or Standard. The two H4 100/90 W Rally Plus bulbs differ only in base (P43T vs P45T): tags "P43T base" and "P45T base".

### 4. Uno Minda
- Car mats: AT/MT pairs (Nexon, Safari, XUV300, Harrier, Hycross) now carry `transmission`; Facelift and EV editions got `version`; start years added where the listing says "from <month> <year> onwards" (Brezza 2016 vs 2022, Seltos 2019 vs 2023, Creta 2015 vs 2024, Safari 2021, Scorpio-N 2023). Fortuner/Crysta sets now list both cars from 2016.
- Dropped `uno-minda-lifetime` (the part number "Lifetime" is a product-line word and the row mixes several mat sets). `uno-minda-5d` merges two Baleno sets (BALENO15 and BALENO22) under one row: kept, fits Baleno 2015-, flagged for splitting.
- Lamps and mirrors: side added for 15 products whose title lacked it; three titles had a stray "Side" ("Fog Lamp Side without Wiring Kit"); three Tata truck/bus rows dropped (TL-6567M heavy commercial, HL-5542BM and IL-7089M for Tata 1312/1516).
- Part-number meaning (suffix M, MA, AM, B ...) is not documented, so TL-6531M vs TL-6531BM (Bolero) and FF-5039A vs FF-5039M (Dzire) stay look-alikes.

### 5. Valeo, Amaron, others
- Valeo CSC 1100431 and 1108331 have the same title and cars: one is without and one with release bearing (catalogue variant). `version` added.
- Valeo clutch master/slave/release cylinders (92): each has its own part number and car list, nothing wrong found; 42 alike on title only by design.
- Dropped 10 Amaron Hi-Life industrial hydraulic oils and greases (18-20 L pails): not car parts.

## Not verified
- Lumax catalogue mirrored pages are skipped by the earlier extractor (about 20 of 92 pages, per research/lumax.md), so some Lumax parts are missing; I did not re-extract.
- 44 Lumax L/R "variants" are not true pairs (for example `lumax-072rcayrsltsl` pairs a trunk-side left lamp with a body-side right lamp; `lumax-046rcus11rdl` pairs different sub-codes). This is a pipeline pairing bug; specs were only set where all part numbers agree.
- Tail lights that differ only by a trailing letter (Bolero DBL vs DBL-A, Alto NL vs NLA, Xylo): the PDF has no text telling them apart. They may be superseded versions; I did not merge.
- Bosch Europa FC4 horn F 002 H50 904-8F8: Bosch pages disagree (125 mm in one source, 140 mm in another); left as is.
- Hella horns (3x 280/380 Hz set, 2x 335 Hz 66 W, 2x 350/420 Hz, 2x 300/500 Hz sets): same specs, different part numbers, no differing data in the sources. Blaupunkt: only samples read, titles are fine (inflator, charger, wire gauges differ by length and are already in titles/specs); Jamaica 990 "OE FIT Thar" version has no car link.
- Uno Minda H4-5002H vs H4-5014H bulbs, FF-5063AM vs M, and the three WDG wedge bulbs: no spec text.
- Lumax headlight/tail light year ranges were not rechecked per model.

## Questions for the shop
1. Galio GFEB covers: does the shop stock them by car (one code covers many cars) or by size?
2. Uno Minda suffixes (M / MA / AM / B / S) on tail and fog lamps: can the owner tell what they mean (left or right, type, colour)? They decide most remaining look-alikes.
3. Lumax parts with "-A" ending (DBL-A, NLA): are they a newer version of the same lamp?
