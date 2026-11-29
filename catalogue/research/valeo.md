# Valeo (clutch plates / kits)
- Official: https://www.valeoservice.com/en-com (Valeo Service, global). robots.txt: crawl-delay 1, disallows `/search/*`, `/vehicles`, `/line_of...`, several AI bots. The product/vehicle finder (`/vehicles`, `/search`) is disallowed, so it was not scraped.
- India: Valeo clutches for India are made by Valeo Friction Materials India (an Anand Group JV listed on anandgroupindia.com), but I did not find an India-specific official catalogue page. `https://www.valeoservice.com/en-com/catalogs` lists PDF catalogues (wipers shown first; clutch catalogues are by region and mostly European).
- Records: 0. Search results for Valeo clutch kit part numbers point only at retailer sites, which are not allowed as a source.
- To pull: ask Valeo India for the passenger car clutch application catalogue (PDF), or the shop's supplier price list (codes already held). Valeo clutch kit codes have the form 826xxx / 828xxx etc. (not verified).

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.
