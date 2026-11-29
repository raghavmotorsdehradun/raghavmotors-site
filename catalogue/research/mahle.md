# Mahle (filters)
- Official: https://www.mahle-aftermarket.com . India is served by the Asia-Pacific site: https://www.mahle-aftermarket.com/ap/en/products/filters/ ( `/in/en/` returns 404). robots.txt: `Disallow: /search`, `/survey/`; the sitemap per region is `https://www.mahle-aftermarket.com/ap/en/system/sitemapxml_ap_1.xml` (140 URLs, no product pages).
- Catalogue: the "MAHLE online catalog" is a TecAlliance web catalogue (`https://web.tecalliance.net/mahle-catalog/en/home` and `https://catalog.mahle-aftermarket.com/`), a JS app not scraped. Media centre PDFs (flyers) only: `https://www.mahle-aftermarket.com/ap/en/media-center/filter/` (air filters, CareMetix cabin filters, ...).
- Indian note: Mahle filters in India are made by MAHLE ANAND Filter Systems (Anand Group); the Anand site lists it but has no catalogue.
- Records: 0. Need: the Mahle Anand filter catalogue (Maruti, Hyundai, etc. oil/air/fuel/cabin filter numbers) from the brand.

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.
