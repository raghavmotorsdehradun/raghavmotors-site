# Philips (automotive lighting, India; Lumileds licence)
Research date 2026-11-29. Output: `research/philips.jsonl` (76 records: 53 halogen, 23 LED; 31 flagged `philips_status: DELETED` = discontinued, keep out of the shop catalogue unless the shop stocks them). Extractor: `extractors/web_groupa_philips.py` (cache cache/groupa/philips/).

## Official sites
- https://www.philips.co.in/ . Product pages `https://www.philips.co.in/c-p/<CTN>/<slug>` (e.g. /c-p/12342CVSM/crystalvision-headlight-bulb). Category pages (JS-paged, only ~12 products visible each): /c-m-au/car-lights/headlight-bulbs/halogen , /led , /car-lights/all . The sitemap (https://www.philips.co.in/prx/sitemap-B2C-en_IN-sfdc-sitemap.xml) does NOT list the car-light products.
- robots.txt: disallows /crsc/, /content/, healthcare paths; no restriction on /c-p/ or /prx/.
- Lumileds also operates the licence; https://www.lumileds.com has nothing India-specific.

## Product API (used)
Public JSON used by the pages themselves: `https://www.philips.co.in/prx/product/B2C/en_IN/CONSUMER/products/<CTN>.summary | .specification | .assets` . Gives title, range, type (H4/H7...), base, wattage, voltage, lumens, colour temperature, life hours, ECE approval, EAN, product status, and image URLs `https://images.philips.com/is/image/philipsconsumer/<id>` (official). Leaflet PDFs at www.documents.philips.com/assets/... (listed in `notes`). No fitment data and no prices in the API.

## Finding CTNs
There is no list endpoint I could use. CTNs were probed from code patterns (family code 12258=H1, 12342=H4, 12972=H7, 12360=H8, 12362=H11, 9005=HB3, 9006=HB4, + suffix such as CVB1/CVSM/XVB1/WHVB1/RVS2/XVPS2; LED 11342/11972/11005/11362/11366 + ULX2/UEX2/XUX2). A code is kept only when the API answered. Vision-line codes with PRB1/PRC1 suffix returned nothing in this catalogue. Not found / not probed: signal bulbs (W5W, P21W: probed 35 codes, none matched), H15, H16, fog/HIR, 24 V lines, racing/RacingVision (only 12342RGTB1 seen), most Ultinon Rally lines.
To extend: find more CTNs from the "Related products"/"All series" links on product pages (the `c-p` pages have them), then run the same extractor with the extra CTNs.

## Quality
High confidence (structured official data). Packs are 1 or 2 pieces (`specs.pack`). Product `name_raw` is the site title + CTN.

## Round 2 update
Items Philips marks DELETED (discontinued) are now excluded: 45 records remain (was 76).
