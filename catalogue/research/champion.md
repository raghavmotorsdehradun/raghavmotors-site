# Champion (DRiV, ex Federal-Mogul / Tenneco)
Research date 2026-11-29. Output: `research/champion.jsonl` (15 spark plug records, hand transcribed). Extractor: `extractors/web_groupa_champion.py` (data embedded).

## Official sites
- India: https://www.championautoparts.com/en-in/ (also https://www.championparts.in redirects there). Pages: /en-in/Products/ignition.html, /Products/chemicals.html, /learning-centre/catalogues.html, /learning-centre/anti-counterfeit.html. Corporate: https://www.drivparts.com/en-in/brands/champion.html . Online part finder `http://fmecat.in/catalogue.php` (not reachable/examined).
- US catalogue https://www.championautoparts.com/Spark-Plugs/... is the North America range, not used.
- robots.txt (en-in): allow all except /data.html, /data/.

## PDF
`https://www.championautoparts.com/content/dam/marketing/apac/champion-india/Catalogue.pdf` (7 pp "Service Solutions", saved to inputs/web/groupa/champion/): image-only, no text layer, no OCR here. Pages 2-5 hold OEM-wise spark plug charts (2W, 3W, then 4W/6W/genset on PDF page 4) and pages 5-6 an MRP list (prices: ignored). I read the 4W page visually and typed 14 plug codes with makes/models (RC8YC, RN9YC, RA7YC, RC10YC4...). Confidence medium; no images. The chart covers older models (Maruti 800, Esteem, Santro, Accent, Indica...). Ignition coils (IGCOIL403T/Q for CNG buses) and glow plugs exist in the Champion India range but only as 2 lines in the list.

## Later
OCR the catalogue or fetch https://www.championautoparts.com/en-in/Products/ignition.html sub-pages (spark plug / coil details); Champion India's own model coverage for newer cars is not published in this PDF.

## Round 2 update
Re-read the 4W chart with tesseract OCR: all 28 row/code pairs agree with the earlier typed values. Corrected two fitment assignments (Optra/Aveo belong to RC8YC4, not RC8YC; City/Brio petrol vs CNG split between RC10YC4 and RC10YC) and added Daewoo Cielo/Matiz (RN9YC) and Nexia (RC8YC4). Confidence raised to high for these 15 plugs.
