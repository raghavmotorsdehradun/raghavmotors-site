# R9 lane C (filters + batteries + oils): notes

Files: imagepipe/sources-r9-c.jsonl (15 lines, 15 products), imagepipe/family-r9-c.yaml (3 Mahle families). No local crops. Caches in cache/r9-c/.

## Coverage
| Brand | Exact | Family | None |
|---|---|---|---|
| Mahle (188) | 0 | 188 (Air 90, Oil 57, Fuel 41; doubtful, see below) | 0 |
| Sofima (186) | 0 | 0 | 186 |
| ZIP (172) | 0 | 0 | 172 |
| Exide (99) | 0 | 0 | 99 |
| Servo (37) | 0 | 0 | 37 |
| Amaron (22), Amaron Hi-Life (15) | 0 | 0 | 37 |
| Mobil (25) | 0 | 0 | 25 |
| Castrol (23) | 0 | 0 | 23 |
| Liqui Moly (19) | 11 | 0 | 8 (Wash Shampoo 1545, Rat-Ban 21640, Oil Treatment 2587, Petrol Stabiliser CNG/LPG 2817, Valve Clean 1014, Gasoline Engine System Cleaner 21492, Plastic Deep Treatment 23003, Gear Oil 20842: no page with that article number found; sitemap holds only ~970 consumer pages) |
| Shell (15) | 0 | 0 | 15 |
| Motul (14) | 4 (brake clean, electrical contact cleaner, rat repellent, engine flush 250 ml) | 0 | 10 |
| Bardahl (7), Waxpol (4), Delphi (2) | 0 | 0 | 13 |

## What was tried
- ZIP PDFs (Mar 2026 + cabin Jan 2026): embedded product photos are 60-150 px on grey plates; nothing at the 300 px floor. zipfilters.com re-crawled (4 category pages): every missing code either has no photo, the broken imported_products/1.JPG, a logo, or the same photo already rejected in cut-out review (ZA-4504, ZC-6355C, ZC-6911, ZO-1138, ZO-1468 unreviewed-new risks as in R5). Site category images are 98x63 line icons.
- Sofima: Booklet 2018 has 135 product photos (312-659 px) but only "new products" of 2018; none of our codes match (one near-hit S 3677 A vs our S 3677 A2, revision digit differs, not linked). Cabin/oil leaflets are marketing images. sofima-aftermarket.com category images carry a faint icon baked into the PNG; /WEBAPP/ catalogue is disallowed in robots.txt. Not used.
- Mahle: product-type photos only (mahle-aftermarket.com has no per-code images in the public pages; online catalogue is dynamic). European retailers not used (terms not cleared).
- Exide: exidecare.com images 300 px (same as rejected earlier), exideindustries.com smaller. Retailers' images 240 px (ysvara via Shopify). Nothing larger found.
- Servo: iocl.com has only product-data-sheet PDFs, no pack shots; servoshop.com is a parked domain.
- Amaron Hi-Life: no maker site found.
- Delphi: the only engine-oil pack (Prestige Plus 5W40 fully synthetic 5 L) shows grade and name; not a family photo for the two missing oils.

## Hosts and terms/robots
- www.liqui-moly.com (maker site): robots.txt allows /en/*.html product pages (Disallow only /*? query URLs, /catalog/ etc.); images from /media/catalog/product/. Own brand site, no terms check required by brief. 1 req/s, UA RaghavMotors-catalogue/1.0.
- www.motul.com + azupim01.motul.com (maker site and CDN): robots.txt disallows only /backoffice/. Sitemap en-IN lists 100 product pages (all crawled).
- www.mahle-aftermarket.com (maker): robots.txt disallows /search and /survey/ only.
- zipfilters.com (maker): robots.txt only blocks wp-admin/logs.
- sofima-aftermarket.com (maker): robots disallows /WEBAPP/ (not touched).
- www.exidecare.com (maker): robots Allow /. www.delphiautoparts.com, iocl.com: robots Allow /.
- www.mobil.co.in: returned 403 to the honest UA; per rules I did not retry with another UA. Note: earlier round got 319 px max there anyway.
- www.castrol.com/en_in: redirects to the geolocation landing page; no cookie trick used.
- shell.in: product pages are JavaScript-rendered, no image URLs in HTML; not scraped further.
- www.ysvara.com, www.batteryboss.in, cardekho: looked only (small images); nothing used.

## Doubts
- Mahle family photos: maker type shots, but they show heavy-duty looking elements (large round air filter, tall cartridge); passenger LX air filters are mostly panel type and OC oil filters are spin-on. Drop them if you want zero doubt.
- Liqui Moly images 1542, 1555, 1600 carry German labels and a light grey backdrop; sizes are modest (about 190-640 px long side, product itself 189-325 px wide: the narrow ones are 640 px tall, fine). 3139/21119 are sachets (that is the product). 20630 is a thin rod.
- Motul "Coolant 1 l" probably equals Auto Cool Longlife Premium 1 L (azupim01.motul.com/media/motulData/IM/bigweb/AutoCoolLonglifePremium-1L-Pack_png.png, 600x1080) but the shop's exact product is unknown, so not linked.
- Motul engine flush: image says "Engine Flush car and SUV 250 ml", matches the "SUV 250 ml" name.
