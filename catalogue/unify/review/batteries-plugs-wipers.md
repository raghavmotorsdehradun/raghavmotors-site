# Review: batteries, spark plugs, wipers (605 products)

145 lines written in batteries-plugs-wipers.jsonl: 37 drops, 7 merges, 27 Uno Minda (warranty + terminal), 11 SF Sonic terminal fixes, 1 Exide title, 4+12+1 NGK titles, 9 Bosch CNG/LPG titles+electrode, 10+8 Bosch wiper titles, 18 wiper lengths.

## Amaron
- "Other Parts" (20 rows, all titled "Amaron Battery"): inverter / home-UPS batteries (dealer list groups "HUPS Sine/Square Wave", "Short/Jumbo/Tall Tubular"). Not car parts: dropped.
- 17 APZ rows titled "Amaron Car Battery" with nothing but a warranty (APZ-..-NT1200/1500/1800MF, PZ3WMF, PZ300RMF, PZ600L/RMF, NT/PZ 4000..18000): no size, no cars, 9/12-month group on the small ones. Dropped, medium confidence. The APZ rows with a JIS/DIN size (38B20, 40B20, DIN45...) are kept.
- Owner's example: Amaron Black appears twice per model with two code styles (BL0040LMF and BL400L, BL0070 and BL700, BL0080 and BL800), identical dimensions and cars. Moglix lists AAM-BL-0BL800RMF as the product. So the six BL00xx rows are merged into the BL4/7/800 rows. L vs R (terminal side) is a genuine difference and stays split. The remaining L/R pairs are made visible by the automatic terminal spec; confirm the Black titles show Left/Right.
- Amaron Go 565106590 and Flo 565106590: same code, size and 16 cars; merged into Flo.
- Not done (other team): Amaron capacity and terminal.

## Exide (no capacity/terminal written)
- DRIVE80L vs DRIVE80LF, XP800 vs XP800F, RIDE700L/LF etc: Exide's own page (exidecare.com/brand/exide-xpress) shows XP800 and XP800F with identical capacity, size, layout. The "F" is not explained anywhere I could reach, so I did NOT merge (different part codes). Open question for the shop or Exide.
- exide-ml38b20r (Mileage ML38B20R): terminal shows "Left" but the code is R and the car list matches the right-hand variant. Wrong, for the capacity/terminal team to fix (I did not write terminal).
- exide-ajdmwater5l is battery water, not a battery: retitled.
- Many Exide rows (Dare, Drive, Eezy, Epiq, Mileage, Ride, Xpress) have no capacity/size/terminal; the maker chart on exidecare.com has them (capacity, dimensions, left/right layout).

## SF Sonic (Exide) terminals
Terminal showed raw "R/l", "Rf/lf", "Lbh/rbh": set to "Left or right" (8 rows); 3 rows with no terminal but an L suffix set to "Left". Meaning of F and BH not documented by any source I reached.

## Uno Minda Energie (27 rows, no capacity, no fitment shown)
- Maker pages (unomindakart.com) do NOT state capacity, dimensions or terminal. Capacity left blank: I did not infer Ah from the model number.
- The real difference between ER-3800L, ERB-3800L, ERK-3800L, ERY-3800L is warranty: ER 55 (30+25), ERB 44 (24+20), ERK 21 free, ERY 24 free; ER-5500LS 66 (36+30); ERK-5500L/8000 12 free; ERK-9500L and ERY-8000 18 free. Added as warranty. Terminal from the L/R suffix (medium confidence; maker does not define it). BH and S meaning not stated by the maker.
- Opportunity: each Uno Minda page lists the cars (e.g. ER-3800L: Alto, Zen, Ciaz, Baleno, Swift, Dzire, WagonR, BR-V, City...). The 27 products currently have no car links; I did not enter them (needs mapping to cars.yaml and the (P)/(D)/(CNG) notes).

## Spark plugs
- Titles with a chart column heading instead of a product range: NGK "G-Power / Platinum" (4 rows, now G-Power), NGK "Iridium / Double Platinum" (12 I-prefix codes now Iridium, PFR6Q now Platinum). NGK "Conventional" is also a chart heading, left as is.
- Bosch gas plugs ("Iridium/Nickel CNG/LPG") were hidden under generic Premium/Standard titles and had electrode "Iridium Cng/lpg Gas": fixed (9 rows).
- Not verified: NGK Laser Iridium electrode "Double Precious Metal (Ir + Pt)" on single-iridium codes like IKR9J8 and ILZKR7D8 looks wrong. Champion Copper Plus is OK. Car links not sampled (time); the Hector LKR8HI-8 link looked plausible.
- If the build re-adds the plug code tag after a title change, nothing else is needed.

## Wipers
- Source: Bosch India wiper catalogue (boschaftermarket.com, 2020), part number to length table.
- 3397006942-952 are "AEROTWIN (SINGLE)" in the maker catalogue, not "Aerotwin Plus": retitled. 3397011642-652 are ECO singles but titled Classic: retitled.
- Lengths added: 3 Eco sets (catalogue) + 15 Aerotwin sets (Bosch AP e-catalogue; checked each). The OE-style "car blade size" in the fitment text is NOT reliable for the Bosch blade (e.g. 3397007698 says 22/18, maker says 21/23), so do not derive lengths from it.
- Still no length (maker page could not be fetched, robots error): about 40 Aerotwin sets (3397007073, 7423, 7524, 7556, 7558, 7587, 7639, 7855, 7861, 9016, 9052, 9054, 9087, 9826, 9844, 9894, 014xxx, 118926/947/949/955), 3 Aerotwin Plus singles (006832-006840, 006941, 006953, 013061-013182) and all 14 Classic sets (3 397 005 00x, 010 02x). Classic and Aerotwin Plus are not in the India catalogue. Blaupunkt (2 rows, no part number/size) and Valeo/Uno Minda are fine.

## Questions for the shop
1. Does it stock any Amaron "APZ" (Powerzone-type) batteries for cars? Otherwise the 17 dropped rows stay dropped.
2. What does the F on Exide (XP800F, DRIVE80LF, RIDE700LF) mean, and are both versions sold?
