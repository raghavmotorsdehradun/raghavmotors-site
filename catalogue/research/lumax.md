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

## Round 2 update (2026-11-29)
tesseract-ocr installed (apt). Counts now: 756 records (697 lamp assemblies, 59 bulbs).
- Lamp PDF: the "reversed" pages are not mirrored; their text layer is just garbled, so those 143 records come from OCR (header strip + 3 column strips per page, `OMP_THREAD_LIMIT=1`). OCR records are confidence low and noted; part numbers were cleaned but a few still carry stray characters (12 do not match the usual pattern, e.g. `081-HLU--10 T-2R`). 72 of 92 pages yield records; the rest are index/cover pages.
- Images: each page is one flat background image, so product photos are cropped from the page render (grid cell between the MODEL line and the PART line), saved as `cache/groupa/lumax/<part>.png` (110 dpi, 27 MB total) and listed in `image_files` (755 records). A sampled contact sheet of 12 matched their part numbers; column border lines sometimes show at the crop edge.
- Bulbs: red "PART NO." banners are found by colour and read by OCR (reliable on the Rally Plus halogen pages 4-6, e.g. `12-H4P43-60-55W-RL`, `12V-H7-55W-RL`, `12V-HB3-60W-RL`); other pages use the text-layer anchors (wedge, LED, HID). Descriptions come from the text layer by position. 59 bulb records (halogen, wedge/indicator, LED kits, HID kits), confidence medium on halogen pages, low elsewhere; one or two OCR slips possible (e.g. a trailing letter removed by a rule).
