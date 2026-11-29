# Shell (India)
- Official site: https://www.shell.in . Helix car oils page: https://www.shell.in/fuels-oils-and-coolants/helix-for-cars.html (JS-rendered, but Adobe AEM exposes the full content as JSON at `.../helix-for-cars.model.json`, which is what the extractor reads). Older URL `/motorists/oils-lubricants/helix-for-cars/helix-fully-synthetic/shell-helix-hx8-synthetic-5-w-30.html` redirects to the new page.
- robots.txt: only a few contact/futures paths disallowed; the product page is allowed.
- Content: product cards with title, marketing text, a "Specifications:" line (API/ACEA/OEM approvals), tags (Helix Fully Synthetic / Semi Synthetic / Mineral) and one packshot.
- Images: `https://www.shell.in/fuels-oils-and-coolants/helix-for-cars/_jcr_content/root/main/filtered/<id>.shellimg.jpeg/<ts>/<name>.jpeg` (about 1900x1900 square packshots, names like `4l-helix-hx5-10w-30.jpeg` that include pack size).
- Range found: HX8 5W-30, Ultra 5W-40, Ultra AH 0W-30 (Hyundai), HX6 5W-30, HX7 10W-40, HX3 20W-50, HX5 Diesel CH-4 15W-40, HX5 SN 10W-30 / 15W-40, HX5 SN/CF A3/B3 10W-30 / 15W-40.
- Limits: no part numbers or per-pack SKUs; pack size only from image file name (4 L). The page's "buy" links point at Amazon/Flipkart; those were ignored.
- Records: 11 in `shell.jsonl` (11 with image). Extractor: `extractors/web_groupb_shell.py`.
- Full range later: same model.json pattern on sibling pages (`/fuels-oils-and-coolants/shell-engine-oils.html`) and the Lubricants FAQ; Shell's product data sheets are on `shell.in` / `shell.com` PDS pages (not fetched).

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.
