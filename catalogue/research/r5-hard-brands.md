# r5 hard brands (2026-12-06)

Result: 12 usable records in total (Auto Koi photo enrichment). All other brands: 0 records, because no official
catalogue with part numbers and Indian car fitments is publicly reachable. Nothing was bypassed. The Mac browser pane
could be opened, but fennerindia.com and aftermarket.continental-industry.com access requests were denied or
unanswered ("nobody answered"), so browser route (b) produced nothing. Everything else used curl/WebSearch only,
generic UA, cached in cache/r5hb/. Extractor: extractors/r5_hard_brands.py (only Auto Koi).

| Brand | Records | What was tried / found |
|---|---|---|
| Rane | 0 | ranegroup.com/aftermarket-products/ and /products/ load (200) but are marketing pages (product group names only, no part numbers or vehicles). /media/downloads/ has only the corporate brochure and history PDF. |
| TRW | 0 | aftermarket.zf.com/in/ portal loads; /in/catalog is a JS app (login/search). robots.txt now allows most paths but the catalogue has no static data. Only official PDF found: TRW "Linkage & Suspension new to range" (4 pages, European cars BMW/VW/Skoda, not India range): not used. Press: TRW India brake pads about 106 part numbers, 90% India coverage (autocarpro.in), no list published. |
| Lemforder | 0 | Same ZF catalogue app; nothing static. |
| Monroe | 0 | monroe.com (global/NA) loads; no India application data. Tenneco India has only press articles. |
| Talbros | 0 | talbros.com now returns 200 (Wix site) but is an OEM corporate site; the Passenger Vehicles page has one paragraph, no aftermarket catalogue or parts. |
| Sona | 0 | sonacomstar.com is OEM (drivetrain); sonablw.com redirects to it. No aftermarket catalogue. |
| LuK | 0 | schaeffler.co.in, schaeffler.com/en/aftermarket and repxpert.co.in all return 403 to a generic client. Not bypassed. |
| Exedy | 0 | exedy.com/en/ loads but is the corporate group site (links to exedy-aftermarket.com); exedy-aftermarket.com returns 406 "IP reported as malicious" (WAF). Not bypassed. No Exedy India site found. |
| Fenner | 0 | fennerindia.com: connection fails through the proxy; browser access request was denied. fenner.com is global industrial. No official India automotive PDF found. |
| Continental | 0 | aftermarket.continental-industry.com APAC document centre JSON (linked from the download-center page) lists only EMEA brochures and a few APAC non-belt sheets (timing chain kit, engine mount). The product catalogue is a JS app on a private API: not called. No India car belt application list. |
| Optibelt | 0 new | Downloaded the current official Compact Catalogue Automotive Technology 2025 (44 pp, web.optibelt.com mediacenter): ZRK page says "Sections and dimensions on request", no table. Car Power vehicle-allocation catalogue is not in the mediacenter list; tools.optibelt.com/produktfinder is an industrial finder only. The 327 ZRK belts therefore still have no teeth/width/fitment. |
| Auto Koi | 12 (photo only) | Existing research/auto-koi.jsonl has 1367 records (93 with photos). The site's public WP media library (190 items) has 116 code-named photos; 104 match catalogue codes, 12 of those were not yet linked. Written to research/r5-auto-koi.jsonl as enrichment (same part_number, image_urls only). The remaining ~1250 codes have no web photo; they would have to be cropped from the printed catalogue PDF. The 2025 PDF and 18 product pages exist online but carry no more data than already extracted. |

## What still needs the shop's own lists / the owner
- Rane, TRW, Monroe, Lemforder, Talbros, Sona, LuK, Exedy, Fenner, Continental: the shop's own price list pages or photos (codes + car names), or the dealer's application chart PDFs. (Price columns must be dropped.)
- Optibelt ZRK: Optibelt "Car Power" vehicle-allocation catalogue PDF (11 MB) downloaded in a normal browser, or the shop's Optibelt India 2026 catalogue (cover photo in the folder).
- LuK / Schaeffler and Fenner: if the owner can open repxpert.co.in and fennerindia.com in a normal browser and save the India application PDFs, they can be extracted.
