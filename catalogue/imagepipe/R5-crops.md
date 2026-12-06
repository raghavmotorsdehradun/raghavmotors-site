# R5 lane "crops" (PDF crops and maker-site photos)

Output: imagepipe/sources-r5-crops.jsonl (569 lines, one product each, all exact; no family file).
Crops: imagepipe/raw/kk-lighting/r5_*.png (97), imagepipe/raw/lumax/r5_*.png (424). Working files in cache/r5crops/ (gitignored).

## KK Lighting: 97 of 247 exact
- Source inputs/r5/kk-list.pdf pp 7-28. Photo = embedded image placed directly under the grey part-number pill; label read from the text layer or tesseract (strip OCR), paired label-to-photo geometrically (mutual nearest). Crops at 300 dpi of the image rectangle, label pill excluded.
- The embedded photos are only about 55-110 px native, so they are soft (rendering at 300 dpi only interpolates). Expect the pixel checks to flag many as low resolution.
- The other 150 products have no photo of their own in the PDF (table rows without a photo; the PDF prints photos for about one row in three). I did not reuse a neighbouring part's photo.
- Dropped on purpose: 5 labels whose OCR text differs from the product code by one character (KK-23-5009 vs 5008, LG-23-6048 vs 6049, KK-50-108 vs 408, KR-31001/31002 bar lights vs fog lamps KR-11001/11002). Zoomed labels confirmed they are different parts.
- Not paired (layout differs, label beside the photo): KK-29-2018(A), KK-42-211, KK-43-172, KK-56-309, KK-68-907, KK-93-850.
- The earlier "KR-11001/KR-11002" product codes (research OCR) may really be KR-31001/31002 bar lights on p28 for some rows: not checked.

## Lumax: 424 of 547 exact
- The earlier rejection came from the 2025 PDF (photos about 70-118 px native). The older 92-page LumaxPVLightingCatalog.pdf (https://www.lumaxworld.in/aftermarket/downloads/LumaxPVLightingCatalog.pdf, downloaded to cache/r5crops/LumaxPV.pdf) has one flat 2153x2997 px image per page (~250 dpi), so photos are 250-450 px native, much better.
- Method: tesseract on each page for the PART No. line, grid cell via table geometry, photo = largest ink band between the model banner line and the PART line (text lines excluded), 10 px padding. Matched by normalised code to the product key (418 exact; 6 matched with only 0/O or 1/I OCR confusions: 011hlaml, 011hlamml, 011siam, o11tllml, 011tlaml, 039rcudzt1l).
- 130 crops have native long side under 330 px (small lenses); crops of 330-420 px were upscaled 1.0-1.27x with Lanczos to reach 420 px. Others left at native size, so some will fail a 400 px check.
- Not covered (123): 50 bulbs and LED bulbs (the 4W bulb catalogues have only ~65x110 px photos and no per-wattage photo; no family photo is safe because labels show wattage), and 73 lamps whose code is not in this older catalogue (2025-only models, e.g. FFL fog lamps, XUV/Brezza/Amaze new parts) or whose OCR'd research code differs from the print. Only the 2025 PDF has them, at about 100 px.

## ZIP: 48 of 173 exact
- zipfilters.com category pages (air-filters, cabin-filters, oil-filters, fuel-filters) list every part number with a thumbnail; the full photo (1000x1000, white studio shot) lives in wp-content/uploads/imported_products/. Used the page's own photo for the same part number. 53 candidates reviewed visually; dropped 5 (ZA-4504, ZC-6355C, ZO-1468 have dimension arrows/labels drawn on; ZO-1138 shows a carton of 12; ZC-6911 has a big watermark and is a set of 2).
- 37 more candidates point to imported_products/1.JPG, which returns a 404 page: not used. Another ~46 have only the site logo placeholder.
- Not covered (125): 83 with no photo on the site and 37 broken (above). The catalogue PDFs' photos are 100-230 px native on grey plates, so I left them.
- Some photos show a filter with its O-rings or a 2-piece kit (ZD-3035, ZD-3036, ZD-3164, ZD-3533, ZA-4678, ZC-6573); these are the maker's pack shots for that part.
- ZA-4613 and ZO-1468 type shots have a thin grey border on the 1000 px image (ZA-4613 kept, border is on the canvas edge; cut-out should drop it).

## Hosts used
- www.lumaxworld.in (PDF downloads: LumaxPVLightingCatalog.pdf, 4W-bulb.pdf, 4WBulbCataloge.pdf)
- zipfilters.com (HTML category pages and wp-content/uploads/imported_products/*.JPG), UA "RaghavMotors-catalogue/1.0", 1 request/s.

## Checked visually
All 97 KK crops (4 contact sheets), about 70 Lumax crops (6 confusable + 48 random + 10 edge-case boxes), all 53 ZIP candidates. No prices appear in any crop (Lumax cells have MRP text only below the PART line; crops stop above it).
