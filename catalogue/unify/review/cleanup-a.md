# Clean-up pass A (3 Dec 2026): Lighting, Accessories, Mirrors, Electricals, Audio, Care, More Parts, Batteries, Ignition, Wipers, Oils & Fluids, Clutch

Lines are at the end of `lighting-other.jsonl` and `batteries-plugs-wipers.jsonl`, under the comment "Clean-up pass A". Products on the site went 8,374 to 8,113 for the whole catalogue (this pass only touches the categories above). Look-alike groups 552 to 523.

## Counts
- Dropped 61 listings: Exide Autorider (4, source says lcv battery), Exide Eko (1, three-wheeler), Exide Xpress (4, LCV/HCV), Amaron Hi-Life UTTO tractor oil (3) and industrial gear oil SP320 (1), Motul CNG Expert (2, source says three-wheeler section), Lumax 073/074/075 truck beacons, bar lights, reverse/revolving lights, danger lamp (17), Bosch wipers / plugs and an NGK plug that fit only luxury imports with no car the site lists (29: BMW, Mercedes-Benz, Audi, Mini, Porsche, Jaguar, Land Rover, Aston Martin, Maybach, Volvo, Hummer, Renault Laguna).
- Merged 189 same-looking listings (lead's rule 3): 173 Uno Minda lamps/bulbs/indicators (same number, only trailing letters different were NOT merged), plus Hella horns (4), Bosch horns (3), TVS Girling wheel speed sensors (3), Galio Safari mats (3), Valeo release cylinder, Osram 6411/6461, Bardahl Special Duty 1532 (the US listing of the India LV01023011). The Hella 002952811/861 pair is flagged: the sheet calls them the silver and black horn without saying which is which.
- Side-paired 4 Lumax left/right pairs (048-HLA-ML/MR from LH/RH text; 047-HLA-BR-WML/WMR-DRL, 128-HLA-NWML/NWMR-A, 047-RCA-DBL-A/DBR-A from the matching part pair). Four more pairs were tried and removed because the build's order-pairing joined them to the wrong partner (see "Not settled").
- Tags/specs added 55: bulb type H1/H3/H4/H7/H11/H16 on Uno Minda bulbs whose title lacked it, Bosch plug type, Amaron Fresh model, Blaupunkt model/length, Motul pack sizes, Galio freshener weights and Pro-mat trims, Hella connector (Toyota/Honda), Lumax fog and headlight differences stated in the raw text.
- Re-categorised 35 keys: Lumax fog lamps and headlights filed under Indicators/Bulbs, a reflector under Fog Lamps, a fuel cap under Lamps, an air freshener under Floor Mats, hydraulic fluids under More Parts, speaker wires under Speakers.
- Fits added 1 (Lumax 029-HLU-RH, "800CC" = Maruti 800).

## Checked, nothing to fix
- No two live products share brand + primary part number (OE cross-reference numbers shared between Bosch/Valeo products are cross-references, not duplicates).
- Wrong subcategory by title: only the items above. Motorcycle/two-wheeler keywords found nothing live in these categories. Uno Minda Jeeto/Maxximo/Xenon/Dost lamps and Tata Ace/Winger lamps are already removed by the goods-vehicle filter. TL-6561AM/EM, TL-6562EM (Tata Sumo), TL-6721AML/6722AML (Bolero) and TL-67019ML (universal) have car text and stay.

## Left alone (open questions of the brief)
- Uno Minda letter-ending pairs (same number, different trailing letters) and Lumax "-A" pairs: not touched. Gabriel "-1" and Galio covers are outside this package.

## Not settled
- Blaupunkt Music Systems / Speakers / Other Accessories: the maker listing only gives model names (THA 285, TX 652, XLF 10A, TWB 1500, VA 1004, BP 3600 HD, DPVA 2.0, UM 110 ...) and the subcategory is a guess from the title; the site could not be reached to check. Several are probably amplifiers, subwoofers or speakers filed under Music Systems.
- Exide Drive 80Ah (DRIVE80L/LF/R/RF): exidecare enrichment says segment lcv, price list says car; kept.
- Amaron APZ-24-000PZ320L/R and other APZ "Car Battery" rows with no capacity or car: segment unknown, kept.
- Uno Minda H4 halogen bulbs: 13 numbers (H4-5001 ... 5030) are now one product, because the source gives only "H4 Halogen Bulb for Cars Universal"; they may differ in wattage.
- Lumax mis-pairing: the build pairs a left and a right by order when several lefts/rights share a title and cars, so 013-HLA-CS-YL/YR-BK, 013-HLU-CS-YL/YR-BK, 033-FCA-LB/RB and 047-RCU-DBL-A/DBR-A could not be side-paired safely. 38 left/right products in Lighting/Mirrors still join a part number of a different stem. Suggested code change: pair only when the part numbers differ by the L/R letter alone.
- Bosch Aerotwin wipers for Chevrolet 2.8 TD (3 397 014 154) and Maruti Classic (3 397 004913) kept (no linked car).
