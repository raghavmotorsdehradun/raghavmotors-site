# Galio (Galio India)
Research date 2026-11-29. Output: `research/galio.jsonl` (562 records). Extractor: `extractors/web_groupa_galio.py`.

## Official site
https://galioindia.com/ (Shopify). Its robots.txt says public products, collections, pages and policies are crawlable and points agents to https://galioindia.com/agents.md (UCP interface) and says agent requests should identify via the integration's mechanisms; I used the plain public `/products.json?limit=250&page=N` (4 pages at most) with a generic user agent at 1 req/s and never read price fields (stripped before caching). Review agents.md before any heavier crawling.
Old marketing sites (galio.in, galiocarmats.com) do not resolve.

## Coverage
Product types in JSON: car body covers (254), car mats GFX/GFX Pro/Life Long/Elegance etc (237 incl. 28 scooter mats tagged 2w), universal items (61), lifestyle (6). `vendor` field is the car make (e.g. MARUTI SUZUKI) and the title carries model/year (e.g. "GFX Pro Mats for Maruti Suzuki Dzire (2024 Onwards)"). SKU (e.g. GLCM-015) is used as part_number. Photos: 3 per product from the store CDN (these are Galio's own).
Rain / door visors: only 1 title matched "visor" in the store feed (search showed Galio visors such as GMD-110 in third-party retailer listings, which were NOT used). Visors may live outside /products.json; check collections `door-visors` on galioindia.com.

## Later
Parse make/model/year from titles into fitment; crawl collections for visors; parse body_html for material and pieces.
