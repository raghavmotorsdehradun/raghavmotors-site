# Exedy (clutch plates)
- Official: https://www.exedy.com (Japanese group site). `https://www.exedy.com/en/` returned HTTP 406 to the generic client and `/en/products/clutch/` returned 404, so nothing was pulled. No Exedy India catalogue page located (Exedy India: Exedy India Pvt Ltd).
- Records: 0. Need: Exedy India application catalogue PDF from the brand/dealer, or the shop's own price-list codes (already held).

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.
