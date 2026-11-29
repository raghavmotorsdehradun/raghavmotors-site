# Uno Minda (Minda Industries)
Research date 2026-11-29. Output: `research/uno-minda.jsonl` (265 records). Extractor: `extractors/web_groupa_unominda.py` (cache in cache/groupa/unominda/).

## Official sites
- Corporate: https://www.unominda.com/ (no product catalogue; product pages are OEM / segment pages: /products/2-wheeler, /commercial-vehicle ...). Aftermarket division page: https://www.unominda.com/group-companies/minda-industries-limited-mil/after-market-division (links a heyzine flipbook https://heyzine.com/flip-book/ab4deb8a8e.html, not examined, and the shop).
- Official aftermarket catalogue / e-store: https://unomindakart.com/ ("Uno Minda Kart", operated by Uno Minda). Catalogue downloads (not fetched): https://unomindakart.com/catalog/folder/spare-parts , /automotive-battery , /car-accessories-and-alloy-wheels , /aftermarket-business-profile . A make/model finder exists: https://unomindakart.com/make-model?segment=cars (not crawled).
- robots.txt (unomindakart.com): allows all except /cgi-bin/, /invoice/, /adminzone/. unominda.com has no robots.txt (404).

## How it is served
Server-rendered listing pages `https://unomindakart.com/product-listing/<slug>?page=N` (about 180 category slugs; 2W/3W/CV mixed in). Each card has product URL, title like "Uno Minda HL-5592MA Head Light for Maruti Suzuki Eeco", and a photo `https://unomindakart.com/uploaded_files/productImages/<PN>/<file>.jpg`. Product detail pages add description/warranty text (not crawled). Cards also show price/MRP and an "In Stock" badge: these are ignored by the extractor (the stock badge is the store's own, not the shop's).

## Coverage in the JSONL
Slugs crawled: head-light (6 pp), tail-light, fog-light, horns (disc/trumpet/reverse), rear-view-mirror-assembly, halogen/LED/wedge bulbs, car-wipers, car-mats, car-brake-pad, car-battery, cabin/engine air filter, ignition-coil, indicators, synthetic/semi-synthetic oil, glass-visor, car-care. Segment per record is a keyword guess: car 177, 2w 52, unknown 36 (unknown includes universal horns/bulbs). Many slugs returned few or no cars (car-wipers, car-mats, car-battery yielded 0 records, probably because listing pages use other markup or are empty: not investigated). Brake pads (24) are Uno Minda "BR-xxxx". Fitment is only the title text after "for" (fitment_raw), no year ranges.

## To pull the full range
Crawl all pages of each car-relevant slug (head-light has 25 pages, but mostly 2W), then product detail pages for descriptions/warranty; use /make-model?segment=cars for a proper fitment list (needs form/JS inspection, not done).

## Round 2 update
Cause of the 0 records: the store hides out-of-stock products unless `?show_out_of_stock=1` is passed (wipers, mats, batteries showed "0 Products Found"); we want catalogue data, not their stock. Also, newer items have titles without a part number (wipers, mats) or an empty alt (batteries); the extractor now takes the title from the card heading and the part code from the product-image folder name (e.g. WPR-4024-MT, UNO-MATS-KUSHAQ). Batteries have a placeholder image (dropped). Now 828 records: 550 car, 141 2W, 137 unknown; includes 66 car mats, 13 wiper blades, 27 batteries (ERK/ER/... Energie), 72 brake pads, 72 air filters. Still only listing-card data; wiper fitment is not given (size only).
