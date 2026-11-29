# Continental (ContiTech belts)
- Official aftermarket site: https://aftermarket.continental-industry.com/apac/en (ContiTech Aftermarket, Adobe Edge Delivery site). robots.txt allows everything (Linguee disallowed). Sitemap lists category pages only (`/apac/en/product-categories/passenger-vehicle-solutions/belts/{timing-belts,multi-v-belt,v-belts}`, kits, pulleys, water pumps).
- Catalogue search (`/apac/en/product-catalogue`) is a Preact app calling an AWS API Gateway (`meta name=api` = `https://nqo3db0gs8.execute-api.eu-central-1.amazonaws.com`). I did not call that undocumented API. So no article-level records.
- Official PDFs (document centre JSON: `https://da-sc.adobeaem.workers.dev/live/contitech-industry/contitech-aftermarket/documents/apac/en/document-center`): EMEA "Products & Services" catalogue and one-pagers for timing belts, timing belt kits, multi-V belts, V-belts, kits with water pump, e.g. `https://assets.continental-industry.com/content/dam/Aftermarket/EMEA/Documents/EN/AAM_PTS_Bro_Products-Services_EMEA_EN.pdf`. These are European-range brochures, not an Indian vehicle application list.
- Also: https://www.continental-aftermarket.com redirects to a German page; `/in/en` is an error page.
- Records: 0 (nothing reliable for Indian cars could be extracted without the API or an Indian application list).
- To pull the full range: ask Continental/ContiTech India for the India passenger car belt application catalogue (Maruti, Hyundai etc. with part numbers), or use the vehicle search on the product-catalogue page from a browser and capture its JSON calls with permission.

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.
