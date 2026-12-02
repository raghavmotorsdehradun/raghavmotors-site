# Suspension & Steering review (Gabriel, Auto Koi)

Worksheet: 2,072 products. Output: suspension.jsonl, 465 lines.

## Sources
- Gabriel: the maker's own "GIL All Products Catalogue, June 2025" (Gabriel India / Anand Group PDF), downloaded and read in full. Every Gabriel single-part row in the worksheet matches a catalogue line word for word, so the site data is a faithful copy of it. gabrielindia.com itself was not reachable from this network.
- Auto Koi: the 2025 catalogue names already in the worksheet (autokoi.com reachable; no per-part pages checked). No second maker source was available for Auto Koi, so its fixes come only from decoding the catalogue wording.
- Not used: any retailer as proof.

## What was wrong
1. Look-alikes (title + specs + cars the same): 193 groups / 447 products before, 47 groups / 100 products after. The maker's text already says what differs (Type 1/2/3, Fluidic, Elite, K-Series, 2WD/4WD, BS4/BS6, FWD/AWD, 5/7-seater, petrol/diesel, 20 or 22 dia, CNG, EV, manual or power steering). It was dropped by the build. Fixed by a new `version` spec on 298 products (decoded, not guessed). Examples:
   - Auto Koi Track Control Arm, Honda City: Type 1, Type 3/4, Type 5.
   - Gabriel Front Strut Assembly, XUV500: FWD vs AWD. XUV700: 5-seater vs 7-seater.
   - Auto Koi Endeavour tie rod ends: Type 1/2, big/small.
2. Pack type: Gabriel part numbers ending P vs S are the same car and name, but S lines are sets (LH+RH, or priced at about twice the P line). 12 products get `pieces` = Single piece / Set. Medium confidence: the catalogue has no printed legend.
3. UNI lines (universal, one part for either side) sit beside separate LH/RH pairs for the same car (Alto, Santro, Alto K10). 7 products get `side` = Universal (either side). Medium confidence on the meaning of UNI.
4. Wrong titles (30): 
   - Two Gabriel "Ball Joint" rows (Polo/Vento) are control arms with / without ball joint.
   - "Upper Ball Joint" was an upper-and-lower set.
   - Three "Suspension Kit" rows are ball joint kits.
   - Two NON ABS struts were titled "with ABS".
   - Upper control arm lost "Upper".
   - Auto Koi rows lost their noun ("Auto Koi Assembly (lower)", "Upper B Assembly", "Lower Assembly", "Mounting Upper"), or carried a model name in the title ("Auto Koi Eon Track Control Arm...", "Auto Koi Mg ...").
5. Kit contents: 15 Gabriel kit lines now carry `contents` decoded from "2SET TRE + 2PC R-END + 2PC TCA" (tie rod ends, rack ends, track control arms). BSJ in the Tavera kit is read as ball joint (please confirm).
6. Empty car lists: 15 Auto Koi rows had no cars although the name says the model (Civic, Beat, City, Enjoy, Eon, MG Astor, Accent, Zest/Bolt, Punch, Venue, Safari). Fits added from the name.
7. Steering assemblies: 23 Auto Koi "Steering Assembly" rows get `type` = Manual steering (name says Manual Steering Assy).
8. Not car parts: 86 dropped. Mini trucks, pickups and vans: Tata Ace / Super Ace / Iris / Zip / Magic, Mahindra Jeeto, Supro, Maxximo, Bolero Pick-Up, Maxx pick-up, Xylo pick-up, Super Carry, Ashok Leyland Dost, Tata Yodha. Also one junk row ("Maruti Suzuki Mahindra & Mahindra"). Kept: parts shared with cars (Maxx pick-up / Marshal / Thar ball joints).

## Left alone (cannot be told apart from the maker data)
- About 25 "-1" pairs (e.g. AM-K07147 / AM-K07147-1, tie rod ends, rack ends, control arms, kits): same text, same car, same pack. The catalogue gives no reason. In about two thirds of pairs the list prices match, in the rest they differ, so I did not merge. They still look identical on the site.
- Also identical: Bolero Invader rear (S700192/S700196) and Bolero plain rear (S700636/SG14458), Max front (S400066/S700153), Nexon rear (G01A1288/G01A1289), KUV100 rear (damper vs assy), Armada rear, Premier Fiat rear, Indica 20 dia strut dampers (G01250/G01880/G0169), Auto Koi Logan bush kit (KRPF14097/14272), Aveo strut kit (KRPF14622/14623), torque rod mountings KRPF14567/14578/14582 and brackets KRPF14570-14573.
- Gabriel Ford strut dampers "FD FT / FD FTSPT / FD ESPET / FD ECO SPRT": model codes not decodable, no cars listed.
- Gabriel "MS CAR 89 / 98" and "HM ISZ 1800 N" rear shocks: no cars listed (probably Maruti 800 and Ambassador, not proven).

## Not verified
- No Auto Koi spec was checked against a second maker source; all of it is the catalogue name.
- The meaning of Gabriel abbreviations beyond the plain ones (DCOR read as Dicor, FL as Fluidic, UNI, S vs P) comes from context in the same catalogue.
- Auto Koi catalogue "make" column is wrong for the KRP* bush rows (e.g. Honda CR-V bush kit lists Renault). The car list was built from the model name and is right; the raw make field is not. The build should ignore it.
- Sample of cars.yaml model names: Hyundai Accent, Tata Punch/Zest/Bolt/Safari, Honda Civic/City, Chevrolet Beat/Enjoy, Hyundai Eon/Venue, MG Astor. Parses with review.load (1327 rows total).

## Questions for the shop
1. What is the difference between "AM-xxxxP" and "AM-xxxxP-1" (and S / S-1)? Is it a new or cheaper grade, or the same part recoded? If same, I can merge them.
2. Are Maxx / Marshal / Max / Savari / Jeep shocks and the Bolero pick-up lines wanted on the site? I dropped pick-up and mini-truck lines; Armada, Marshal, Commander, Max stay.
3. Is a Tata Winger, Force Traveller or Tata Magic a car for this site? Winger and Traveller stay; Magic / Iris / Zip are dropped.
4. Confirm: BSJ in the Tavera kit = ball joint; "R-END" = rack end.
