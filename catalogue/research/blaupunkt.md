# Blaupunkt (India)
Research date 2026-11-29. Output: `research/blaupunkt.jsonl` (110 records). Extractor: `extractors/web_groupa_blaupunkt.py`.

## Official sites
- https://www.blaupunkt.com/en-in/ (WooCommerce catalogue; global brand, India store). Categories used: `/en-in/product-category/automotive-c_ind-2/incar-entertainment-c_ind` (35 results, 2 pages) and `/car-accessories-c_ind`. Other categories (TVs, speakers, soundbars) are non-car.
- robots.txt: `Disallow:` empty. No blocking seen.

## What is published
Listing cards give title and photo only (image in `data-lazy-src`, `https://www.blaupunkt.com/content/uploads/<yyyy>/<mm>/<file>.jpg`, apparently Blaupunkt's own product shots). Product pages have feature bullets, specs and manuals (e.g. dashcam DC 4050 WiFi manual) but no machine-readable SKU in page markup that I could find (no JSON-LD). Prices exist on the site: not read.

## Coverage and quality
Items: head units/media (e.g. "B910AU - San Andreas 970", "Jamaica 990"), amplifiers ("THA 500.1", "TW 1600.4"), coaxial/component speakers, wiring kits, LED headlight bulbs ("180 Watts LED 12X PRO HP 9005-9012", "LED 9X PRO 6000K H4-H19"), horns (e.g. S95 CH chrome horn), dashcams, chargers. part_number is only set where the title starts with a model code (about 1 in 5); product_type is a keyword guess from the title (medium confidence). Fits-all is set true (universal audio/accessories).

## Later
Crawl each product page for specs/feature bullets/manual PDFs; confirm with the shop that only the car-audio/LED/horn/dashcam lines are stocked.
