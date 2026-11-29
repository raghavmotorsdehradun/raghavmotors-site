# Mobil (ExxonMobil India)
- Official site: https://www.mobil.co.in . Car range index: https://www.mobil.co.in/en-in/our-products/car-products ; individual pages `/en-in/our-products/oil-lubricants/<slug>`.
- robots.txt: disallows `/api`, `/xomfl`, `/sitecore`, `/campaignpages`; product pages allowed. Sitemap index -> `.../sitemap-en-in-pages-0.gz` (gzip, lists every product page; used by the extractor).
- Content per page: H1 name, short description, Features and Benefits, Applications, "Specifications and Approvals" (API / ACEA / OEM approvals) and a typical-properties table (viscosity, flash point, etc.; not stored). PDS/SDS open via a modal.
- Images: `https://www.mobil.co.in/-/media/project/wep/mobil/mobil-in/...` (thumbnail .jpg, `og:image` 1200x630 banner). The og:image is a banner, the `*-thumbnail.jpg` is the pack render; both stored, the shop should use the pack render.
- Range found (car): Mobil 1 (0W-20, 5W-30, 0W-40, 5W-50, ESP x2 0W-20, ESP X3 0W-40, ESP Formula 5W-30, FS X2 5W-40), Mobil Super 3000 (XE 5W-30, X2 5W-40, Formula F 5W-20 / D1 5W-30 / G 5W-30), Mobil Super All-in-One Protection (0W-20, 5W-40, SUV Pro 5W-30, X1 Formula FE 5W-30), Friction Fighter 5W-30, Mobil Super 1000 (10W-30, 10W-40, 15W-50, 20W-50, X2 15W-40/20W-50, TM 15W-40, Diesel 15W-40), Mobil Super Diesel TM CI-4+ 15W-40, Mobil Special 20W-50. Motorcycle, 2T, Delvac (truck) and industrial pages were excluded.
- Limits: no pack sizes or part numbers on the Indian pages; oil_type often absent.
- Records: 28 in `mobil.jsonl` (28 with image). Extractor: `extractors/web_groupb_mobil.py`.
- Full range later: the "Find the right oil" product selector and "Recommended for your car" OEM pages (`/en-in/motorist/car/recommended-for-your-car/product-oem-<make>`) give car-make to oil fitment (Honda, Toyota, Ford, VW seen) and could be added.

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.
