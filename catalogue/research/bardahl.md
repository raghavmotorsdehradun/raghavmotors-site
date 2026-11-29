# Bardahl
- Official site found: https://bardahl.com (Bardahl Manufacturing Corporation, US). No India-specific official site was reachable (bardahl.in did not resolve). robots.txt is the standard Joomla file (only admin/cache dirs disallowed).
- Pages: `/consumer-products/<category>/<product>`; each shows name, `#<code>`, tagline, problem/solution text, directions. Images at `/images/products/<code>-PIC-*.jpg`.
- Records: 23 in `bardahl.jsonl` (additives and treatments: engine oil additives, fuel additives, diesel additives, ATF/transmission treatments; motor oils and gear oils were left out). Codes are Bardahl US item numbers. Power steering and cooling system product links were not picked up by the extractor (links absent from the category HTML), so those are missing.
- Limits: these are the US/global range. Which of them the shop stocks, and the Indian pack codes, must be confirmed. Pack sizes are not given as text.
- Extractor: `extractors/web_groupb_bardahl.py`.

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.
