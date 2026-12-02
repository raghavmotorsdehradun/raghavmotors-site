# Brakes family review (1,042 products)

Brands: TVS Girling 443, Gabriel 272, Bosch 130, Valeo 125, Uno Minda 72.
Output: `brakes.jsonl`, 339 corrected products (315 spec changes, 30 car-link fixes, 13 tags). No merges, no drops.

## Checked against maker sources
- Bosch India brakes catalogue (boschaftermarket.com PDF): pad kits pp. 12-13, shoe kits pp. 14-15. Full read of the application text.
- Gabriel (GIL All Products Catalogue Jun25, anandgroupindia.com PDF), brake pad section p. 77.
- Valeo: only the data already in the worksheet (catalogue flipbook note "numbers marked * are with shim"). No public Valeo India PDF found.
- TVS Girling / Brakes India: no public catalogue found. Only the raw descriptions were used.
- Uno Minda: its own site was under maintenance. Nothing could be checked.

## What was wrong and what was fixed

### Bosch (about 70 products)
- 99 pad kits had no position, although the raw name says "Pad Kit - Frt." or "Pad Kit - Rr." Added `position` to all 99.
- Look-alikes now told apart with `version`, using the catalogue's own application wording:
  Honda City (Type I/II/III, Type IV, Type V i-VTEC, Red pad), Innova (Red pad), Swift/Dzire (Red pad),
  Baleno (New model / Old model), Verna rear (Old model / Fluidic), Safari (2.2 / New model), Scorpio (Twin pot caliper).
- Front/rear pairs that looked identical (XUV500, Cruze, Pajero, Corolla, City) are now split by position.
- Wrong or missing car links:
  - PD417 is the Qualis, not Innova. PD985 is the Innova Crysta, not Innova.
  - PD829 and PD842 are Corolla Altis. PD841 and PD848 are the older Corolla.
  - PD406 is "all Santro after 2000" (it showed "2000-2000"). PD407 is "before 2000".
  - PD402 (Force Tempo Traveller), PD683 (Maxximo, Supro) and PD197 front (Jeeto) had no car at all.
- Shoe kits: Bosch prints the shoe type, so `type` is set to BI type or KBX type (SH668, 669, 671, 672, 674, 675).
  The Nano pair SH968 (front) and SH969 (rear) are split by position. Also set `version` for SH698 (incremental adjuster),
  SH821 (Type 1), SH196 (Type 2 and 3), SH670 (Type 3), SH676 (Old).
  Car links fixed: SH667 is the Qualis, SH675 is the Maruti 800, SH674 adds the Maruti 800, SH670 and SH676 are the Omni, SH822 is the Jeeto.

### Gabriel (about 190 products)
- "WT SHIM" in the Gabriel line means with shim, "WT SENSOR" means with sensor. Added `version` ("With shim", "With sensor", both).
  Several same-car pairs differ only by this, e.g. AM-BP363004F against AM-BP363285F, and AM-BP363059F against AM-BP363290F.
- Three products had no position (363081F, 363285F, 363290F). The catalogue wraps their name onto a second line, which the
  pipeline lost (that line holds "FR BRAKE PAD - WT SHIM"). Set to Front, backed by the "F" at the end of the item code.
- Car links:
  - 363221F (Ambassador) wrongly also linked the Ford Fiesta.
  - 363081F linked Mahindra Supro for "ACE SPR". That is Super Ace, as Bosch PD640 also lists. Manza added.
  - 363092F, 363093R, 363094F and 363095R say "COROLA ALTS", so they are Corolla Altis, not plain Corolla.
  - 363096F and 363096F-1 are Innova Crysta only.
  - 363105F lacked the Figo TDCi.
  - 363041F and -1 lacked the Brio.
  - 363001F lacked the Omni ("VAN NM").

### Valeo (6 products)
Three same-size pairs (207450 / 207556, 207469 / 207508, 207506 / 207557) are the with-shim and without-shim versions of one pad.
Added `version` "With shim" / "Without shim". Medium confidence: it relies on the catalogue note kept in the raw data, not on a Valeo PDF I could open.

### TVS Girling (about 75 products)
- "-LH" in the raw description (front and rear brake assemblies, front calipers, wheel cylinders, front hoses, drum brake, pawl kit)
  was dropped from the titles. Added `side: Left`. Counterparts exist, e.g. 29024791 (-LH) and 29024792 (-RH). Medium confidence.
- "(TVS TYPE BRAKE)" and "(NON TVS BRAKE / CALIPER)" were lost. Added short tags such as "Non-TVS type brake" and "TVS type brake"
  (13 Tiago, Honda City, Fabia, Indigo and Swift pad kits, shoes, boosters and calipers).

## Not fixed, could not verify
- Gabriel "-1" twins (about 13 pairs): 363003F / 363003F-1, 363004F, 363020F, 363021F, 363039F, 363041F, 363057F, 363064F, 363086F, 363096F,
  363097F, 363112F, 363226F, 363288F. Same cars, same pack size and same list price. The only difference in the catalogue is "W FR BP" in the
  description (a normal line says "BRAKE PAD FR"). Neither the GIL catalogue nor the web explains "W". I did not merge them and did not guess a meaning.
  They still look identical on the site. A shop check of the two boxes would settle it. Merge if the pads are the same.
- Uno Minda BR-1007 and BR-1009 (both Maruti Gypsy), BR-1206 and BR-1206S, BR-1207 and BR-1207S, BR-1407 and BR-1407S: no maker data found.
  The "S" suffix is probably a version, but that is not confirmed. Most Uno Minda pads have no position either, and the pipeline titles them "Car Brake Pad".
- TVS Girling: large groups share a title and the same car and differ only by part number: boosters (Indica 6, Esteem 3, Bolero 3, Sumo 3),
  discs (City 3, others 2), pad kits (City 5, Verna 4, Swift/Dzire 3, Fabia/Rapid 3), combo kits (City 3), clutch cylinders, hoses and others.
  The raw data holds nothing but a short description. Disc diameter, thickness, vented or solid, and the engine or year split are in
  the Brakes India catalogue, which I could not find online. Needs the shop's printed catalogue.
- TVS Girling: the items with "-LH" carry no part number in the pipeline (48 products). The number is only in the name. Needs a code fix, not data.
- TVS Girling: clutch master and slave cylinders and clutch hoses (about 30) sit under Brakes. Suggest moving them to a clutch category.
- Bosch PD4412, PD3606, PD3843, PD3846 and others have numeric prefixes. Looks like a catalogue quirk. Left as is.
- Gabriel 363048F reads "SK LAUR OLD FR / AU A4 RR": a Laura front pad and an A4 rear pad in one line. Left as Front, Laura only.
- Gabriel spare lines for Volvo, Mercedes and others have no car links because those makes are not in the car list. Normal.

## Questions for the shop
1. What is the difference between the Gabriel "-1" pad (for example AM-BP363003F-1) and the plain one? Is the part in the box different?
2. Do you stock Uno Minda BR-1007 and BR-1009 for the Gypsy? Which is front and which is rear?
3. Which Uno Minda pads end in "S"?
4. Can you share the printed Brakes India (TVS Girling) catalogue, so the disc and pad look-alikes can be told apart?
