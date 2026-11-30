# R3 parts data gathering (30 Nov 2026): result, 0 records

No r3-<brand>.jsonl files were written, because no official India passenger-car application catalogue was publicly reachable for any listed brand. Nothing was invented. All fetches used a generic UA, at most 1 request/second per host, files cached in `cache/r3-parts/`. No prices captured.

## Per brand
- Monroe (Tenneco): monroe.com sitemap lists regional sites DE, EU, ZA, GB, US, ES, FR, IT, NL, PL, PT etc., no India site (`/en-in` is 404). Web search found only a Monroe RideSense electronic-damper flyer (not India) and retailer/aggregator sites (not allowed). 0 records.
- Mahle filters: India is served by MAHLE Anand Filter Systems. The only brand catalogue is the TecAlliance web catalogue (`web.tecalliance.net/mahle-catalog`, `catalog.mahle-aftermarket.com` fails upstream). It is a JS app calling a keyed JSON API (`webservice.tecalliance.services`). I did not call that API with the embedded key: undocumented, licensed TecDoc data, not a published catalogue. No India PDF found. 0 records.
- LuK (Schaeffler India): schaeffler.co.in returns 403 to the generic client (bot protection, not bypassed); REPXPERT needs login. Search finds only retailer pages. 0 records.
- Valeo clutch: valeoservice.in/en-in/catalogs re-checked. Passenger car clutch catalogues (cld.bz/T9xKWqo, PC Clutch foldable leaflet) are deleted; only Heavy Duty and Agriculture clutch catalogues exist (out of scope: trucks/tractors). The car "Clutch Kit Finder" sits under paths robots.txt disallows. 0 records.
- Exedy India: exedy.com/en/ returned no content to the generic client; no Exedy India domain resolves (exedyindia.com no response); no public list found. 0 records.
- JK Fenner: jkfenner.com is a Next.js corporate site (OE page only), no catalogue or sitemap pages for aftermarket belts. fennerindia.com did not respond in the earlier run. 0 records.
- Continental / ContiTech: India page has no catalogue; ContiTech aftermarket APAC catalogue search is an API-backed app (not called, same reasoning as Mahle). 0 records.
- Optibelt applications: web.optibelt.com has no car application list (old Zuordnungskatalog PDFs redirect to the home page; the Optibelt Zuordnungsliste NKW is trucks only); tools.optibelt.com/produktfinder is industrial belts only. No belt-to-car rows. 0 records.
- TRW / Lemforder: aftermarket.zf.com catalogue is a JS app ("search by vehicle"), no India application PDF. 0 records.
- Rane: ranegroup.com/media/downloads offers only a corporate brochure and company history PDFs; aftermarket product pages carry no part lists. 0 records.
- Talbros: the only PDF on talbros.com is an image-only corporate brochure ("Move the Auto World"), no part numbers. 0 records.
- Sona: only corporate presentations (OE business). 0 records.
- Koito / India Japan Lighting, Shiva, Fox, Carwell, Gabriel (Anand group GIL catalogue exists but Gabriel already has data): no catalogue found for Koito/Shiva/Fox/Carwell. 0 records.

## Unrelated documents seen (not used)
Messe Frankfurt exhibitor PDFs surfaced by search belong to other makers (Luman, Macas clutches and friction materials, RTS, Comline, Sidem, Autopumps gaskets) and were not used: wrong brands.

## What would work
Ask each brand's India distributor for the PDF application list; or, with the project lead's OK, drive the TecAlliance (Mahle) and ContiTech catalogue APIs from a browser session for Indian vehicle makes.
