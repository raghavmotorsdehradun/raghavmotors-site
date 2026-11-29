# Lumax (Lumax Industries / Lumax Auto Technologies, DK Jain Group)
Research date 2026-11-29. Output: `research/lumax.jsonl` (593 records: 554 lamp assemblies + 39 bulb descriptions). Extractors: `extractors/web_groupa_lumax.py`, `extractors/web_groupa_lumax_bulbs.py` (run in that order; the second merges both).

## Official sites
- https://www.lumaxworld.in/ (group). Aftermarket division: https://www.lumaxworld.in/aftermarket/ ; catalogue page https://www.lumaxworld.in/aftermarket/product-catalogue.html ; product overview https://www.lumaxworld.in/aftermarket/products.html
- Brand e-store: https://lumaxestore.com/ (not examined) ; retail: http://retail.lumaxworldamd.in/ (not examined).
- robots.txt: `User-agent: * / Allow: /`. No bot blocking seen.

## What is published
Downloadable PDFs in https://www.lumaxworld.in/aftermarket/downloads/ . Relevant 4W ones: `LumaxPVLightingCatalog.pdf` (92 pp, text layer, headlamps/tail lamps/fog/indicator/lens/aux for MSIL, Mahindra, Toyota, Tata, Hyundai, Honda, GM, Mitsubishi, Nissan), `passenger -vehicle-lighting-catlouge-2025.pdf` (57 pp, image only), `4WBulbCataloge.pdf` and `4W-bulb.pdf` (bulbs, halogen Rally Plus / LED / HID / wedge; 4WBulb has a noisy text layer), `NPD-range-pv-lamps-leaflet-ctc.pdf` (1 p), `Horn-catalogue.pdf` + `Final4pageHornCatalogue.pdf` (image only), `4W-mirror-and-filter.pdf`, `4Welectricalcatalogue.pdf`, `4W-lubricants.pdf`, `lumax-catalogue-accsesories.pdf`, `lumax-catlouge.pdf` (all image only; 4 W electrical not downloaded), `bluechem-range.pdf`, `car-care-leaflet.pdf`, `gear-knob.pdf`, `work-lamp.pdf`. Also price lists (`4W-price-list-as-on-date-nov-25.pdf`): NOT downloaded, never to be used.
Downloaded to `inputs/web/groupa/lumax/` (9 files): the PV lighting catalogue, passenger-vehicle-lighting 2025, 4W bulb x2, NPD leaflet, horn catalogue, 4W mirror and filter, accessories, lumax-catlouge.

## Images
No product web pages. Photos are embedded in the PDFs only (extractable with pymupdf; each part sits beside its part number). There are some small JPGs on /aftermarket/products.html (category tiles, e.g. images/foglamp-4w.jpg) but not product shots. `image_urls` is empty in the JSONL.

## Record quality
- Lamp assemblies (`lumax_pvlighting`): part number, description and model are paired by page layout (nearest MODEL line above/beside). 549/554 have a make guess carried from the page header (MSIL, MHND, TATA...). Treat as medium confidence: spot check a few pages. Mirrored/rotated pages (text printed reversed, roughly 20 of 92 pages) are skipped, so coverage is partial (72 of 92 pages produced records).
- Bulbs: names/specs from description lines ("HLB 12V 60/55W H4 (P43T) CLEAR"); part numbers (e.g. 12V-H4-60/55W-RL) are NOT paired because OCR order is unreliable. 24 V rows flagged vehicle_segment cv.
- SAP codes, pack sizes, MOQ in the PDFs are ignored; no prices were ever read.

## To pull the full range later
OCR (e.g. tesseract; not installed here) or manual reading of the image-only PDFs (horn, mirror, filter, electrical, accessories, 2025 PV lighting); render rotated pages (`page.set_rotation` / mirror) to recover the skipped lamp pages; crop embedded photos per part with pymupdf `get_image_info` bounding boxes.
