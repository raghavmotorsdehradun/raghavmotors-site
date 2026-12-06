# R5 lane "bosch" notes (2026-12-06)

Files: imagepipe/sources-r5-bosch.jsonl (22 lines, 305 products), imagepipe/family-r5-bosch.yaml (3 families),
crops imagepipe/raw/bosch/r5_*.png (8 files). Nothing else in the repo touched. Source lines with `"kind": "type"` are
one official photo of the product type shared by a keyword group of products (not that exact part); `"exact"` is the
article's own photo.

## Covered (products)
| Brand / type | Products | Kind | Photo |
|---|---|---|---|
| Bosch horns (Europa 904, Europa 910, FC4 0986320191, Fanfare EC9C, Impact 187, Symphony 028) | 6 | exact (series photo of that article, single horn) | crops from bosch-vehicle-horns-india-catalogue.pdf at 300 dpi |
| Bosch wheel cylinders (name has Wheel Cylinder / W/C, no kits) | 39 | type | brakes catalogue PDF embedded image (524x446) |
| Bosch brake boosters (name has Booster, no master-cylinder combos) | 28 | type | ap.boschaftermarket.com brake_booster 1280x720 |
| Bosch tandem master cylinders "without Reservoir" | 11 | type | ap.boschaftermarket.com brake_master_cylinder 1280x720 |
| Bosch air filters | 110 | type | pc_air-filter 1280x720, whitened the grey reflection under the filters (the earlier reject reason) and cropped |
| Bosch Aerotwin wiper blades (not Plus, not Clear Advantage) | 10 | type | aerotwin_flat.jpg 3200x1800, shadow whitened and cropped, no size on pack |
| Bosch Iridium CNG/LPG spark plugs | 4 | type | bosch-iridium-spark-plug 1280x720 |
| Bosch brake discs (family) | 98 | family | brake-disc 1280x720 (plain, not vented) |
| Bosch clutch kits (family) | 21 | family | clutch_group 1280x720 (cover + disc) |
| Mahle cabin filters (family) | 40 | family | mahle-aftermarket.com innenraumfilter_textimage 800x630 |
| Valeo alternators | 38 | type | valeoservice.com keepeek 742450 (607x405) |
| Valeo AC compressors | 9 | type | keepeek 542897 (607x607) |
| Valeo concentric slave cylinders | 31 | type | keepeek 860035 (607x405) |
| Valeo cooling fans (with motor) | 2 | type | keepeek 909373 (607x405) |
| NGK glow plugs | 8 | type | ngk.com.au Glow-Plug.png (500x422) |
| NGK ignition coils | 5 | type | ngk.com.au Ignition-Coils.png (600x534) |
| Osram Night Breaker Unlimited H1/H3/H4/H7 | 4 | exact | official eCat photos (look.ams-osram.com) of 64150/64151/64193/64210NBU, bare bulb on white |
Total: 305 products via source lines (keys) + 159 via the 3 family entries (98 + 21 + 40) = 464 products.

## Not covered, and why
- Bosch brake pads (33), brake shoes (4), cabin filters (5): a Bosch family photo already exists in family.yaml but these products are still listed as missing; I did not duplicate it. Check why the family did not attach (likely product-key or crop issue).
- Bosch repair kits, reservoirs, caps, valves, level lamps, liner kits, clutch master/slave cylinders and kits (about 100): no official photo of these parts found (the catalogue PDFs only have small drawings or none).
- Bosch Clear Advantage (8): the only clean official photo shows "13 CA" size on the pack. Aerotwin Plus (9): no official photo clearly of the Plus; left out.
- Bosch Premium spark plugs (6), brake fluid (1: label shows DOT grade).
- Mahle air (90), oil (57), fuel (41): the only official MAHLE photos found are heavy-duty/truck filters (HD air element, HD oil cartridge, HD fuel cartridge), wrong type for the car filters, so not linked. The ANAND 2017 catalogue PDF has no product photos (logos only). MAHLE CareMetix box photos show the part number LAO 229, not usable.
- Valeo: condensers/evaporators (28; only 240x220 or unclear type), starters (34; only a 240x161 photo, below detail floor), horns (6; small or other brand), headlights (8; left/right side matters), blower (2), relay (1).
- Servo (37): iocl.com has no pack photos, servolubricants.com is not the maker's site. Amaron Hi-Life (15), Motul (17), Shell (15), Champion (9), Gabriel (16), Liqui Moly (19), other Osram (20), NGK spark plugs (4): nothing added. Details:
  - Gabriel: gabrielaftermarket.com/images/<part>_1.webp returns 404 for all 16 (the site shows no-image for them).
  - Liqui Moly: product search needs query strings, which liqui-moly.com robots.txt disallows (Disallow: /*?); product page slugs carry an unknown p-code. Not crawled.
  - Shell: helix page is rendered by script; the missing products were not found in the static HTML.
  - Osram: other families (Original Line, metal base, LEDriving) pages were not fetched in the time; the pattern works (family page -> ZMP product page -> look.ams-osram.com/transform/<uuid>/<name>, files named with article number).
  - Champion, NGK spark plugs: family photos already in family.yaml; not duplicated.

## Doubts for the visual review
- Horn crops come from the catalogue page: light grey gradient background and the crop is about 350-450 px (Symphony 345x363 is the smallest). A cut-out may be needed; the blue table header was cropped out.
- Brake disc family photo is a plain (non-vented) disc; many Bosch parts are vented. Type photo only.
- Wheel cylinder image is from a PDF page (alpha-composited on white); it is a single drum-brake wheel cylinder with BOSCH cast on it.
- Osram bulbs: bare bulb photos with a faint grey patch beside the H7 bulb; H4 is the cleanest.
- Mahle cabin: three filters in one picture (standard, carbon, blue), not one specific filter.
- Valeo keepeek PNGs have transparent backgrounds; compressor label has a barcode sticker, no readable part number.

## Web hosts used
www.boschaftermarket.com, ap.boschaftermarket.com, www.mahle-aftermarket.com, www.anandgroupindia.com (PDF only, no photos used), www.valeoservice.com, assets-valeo.keepeek.com, ngk.com.au, www.osram.com, look.ams-osram.com, gabrielaftermarket.com (404s), www.liqui-moly.com (robots check only), www.shell.in, www.servolubricants.com (looked, not used).
All requests used UA "RaghavMotors-catalogue/1.0", about 1 request per second. No site blocked the cloud except www.ngk.com (405, not used; ngk.com.au used instead).
