# Product data review, 2 Dec 2026

Every fix is a checked line in `<family>.jsonl` in this folder, with its source. Family reports: brakes.md, filters.md, belts.md, suspension.md, batteries-plugs-wipers.md, lighting-other.md.

## What changed
- Products sharing their name with another: about 5,500 before, about 4,550 now. Products identical on every count (name, details and cars): 4,696 before, 2,623 now. Batteries: none look alike any more.
- Each family was checked against the makers' own catalogues (Bosch India brakes and filters PDFs, Gabriel GIL catalogue Jun 2025, ZIP catalogue and price list, Lumax PV lighting PDF, Galio store, Uno Minda, Amaron, Exide). The detail that really differs is now in the name and specs: terminal side, front/rear, with shim or sensor, petrol/diesel, old/new model, Type 1/2/3, with or without wire, left/right, transmission, seats, battery model.
- Wrong data fixed: about 75 titles (control arms called "Ball Joint", fuel caps and reflectors called "Lamp", Bosch/NGK ranges), about 150 wrong or missing car links (EcoSport mats linked to Eeco, Qualis pads shown as Innova).
- Removed, not car parts the shop sells: inverter batteries, mini trucks and pickups (Ace, Jeeto, Super Carry, Dost, Bolero pickup), industrial hydraulic oils, bus and truck rows: about 180.
- Merged: 2 ZIP CNG filters listed twice. Nothing else was proven to be the same part.
- Old product links keep working: build.py writes the redirects.

## Still alike: needs the shop or a maker file
1. Optibelt timing belts (327): Optibelt publishes no teeth, width or car per ZRK number online; its Car Power reference catalogue PDF would settle it.
2. Gabriel "-1" part numbers (about 40 pairs, e.g. AM-BP363003F vs -1): same text, cars and pack.
3. Uno Minda suffixes (M, MA, AM, B, S, PU, PM) and Lumax "-A" lamps: no maker text explains them.
4. Galio car covers: one Galio code covers many cars; better as one product per car (pipeline change).
5. TVS Girling discs, boosters and pad kits: no public catalogue.
6. cars.yaml has Thar Roxx, Fortuner Legender, Hector Plus, Nexon EV and Curvv EV only as aliases of the base car.

## Lead's decisions (garv: "make your own decisions", 2 Dec 2026)
- Optibelt timing belts with no size and no car (327) are off the site: a bare number tells a customer nothing. Back on when the reference catalogue data arrives (lead-decisions.jsonl).
- Gabriel "-1" pairs with the same text, cars and pack (37) are shown once; the -1 number stays searchable on the kept product.
- Mini trucks and pickups stay off.
- Thar Roxx is its own model (2024-) in cars.yaml. Legender, Hector Plus, Nexon EV and Curvv EV stay aliases (same parts as the base car for most items).
- Galio covers stay one product per Galio code (one cover fits many cars; the car list shows them).
- Uno Minda and Lumax suffix pairs stay separate (not proven the same part).
