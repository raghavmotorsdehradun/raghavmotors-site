# r5 lighting, bulbs, mirrors, plastic body parts (agent lighting-body)

## Output
| File | Records | Extractor |
|---|---|---|
| r5-kk-lighting.jsonl | 313 (car 148 / suv 117 / lcv 48; confidence high 119 / medium ~190 / low 2) | extractors/r5_kk_lighting.py |
| r5-lumax.jsonl | 228 new part codes (not in lumax.jsonl) | extractors/r5_lumax.py |
| r5-uno-minda.jsonl | 20 new (3 fog, 4 car mirrors, 9 sealed beam, 2 headlamps, 1 horn, 1 tail) | extractors/r5_uno_minda.py (reuses r4_uno_minda) |
No r5-philips / osram / hella / accurate / motojet / mirrors files: nothing new found (below). All lines validated as RawRecord; no prices stored (grep for MRP/Rs/number-comma patterns clean).

## KK Lighting (kk-list.pdf, 30 pp)
- Pages 7-28 are product tables, images with a partial text layer. The text layer also carries hidden numeric columns that are prices: NEVER read. Pages were OCR'd with tesseract (apt-installed here; 200 dpi, psm 6), only part number + description parsed; "P.STD/Unit" pack columns ignored.
- Kept: cars, SUVs, Mahindra jeeps (DI/Armada/MM540 labelled Armada), light commercial (Ace, Magic, Intra, Maxximo, Jeeto, Supro, 207 DI, Winger, Tempo Traveller, Matador; vehicle_segment lcv, cars.yaml marks most as goods so the build will drop them). Dropped: heavy trucks/buses (Tata/Leyland/Eicher/Canter/Benz/Volvo/Marcopolo), tractors, Piaggio Ape, construction (JCB), work/spot/bar lights (universal accessory lamps, not fitted to a car), grills/misc.
- Fitment is the model named in the description (make/model only, no years; "Type I/II/III, N/M, O/M" kept in name_raw). Rows whose part number is blank in print ("KK-" only) are skipped, not invented. Honda "Amze" is printed so; mapped to Amaze. Fog lamp page (p28) maps multi-model fog lamps to several fitments.
- Confidence high = part number also found in PDF text layer; medium = OCR only but a well-formed code; low = odd codes (KK-68-1057A/Y, KK-68-B/L100). OCR could still confuse characters (0/O, 1/I): spot checks of pages 7-9 against rendered pages matched. A few description words may carry OCR slips ("Il" for II fixed by rule).
- Images: KK has no official site that I could find (kklighting.in/.com/kklightingindia.com do not resolve; only IndiaMART and trade directories, not used). image_urls empty. The page number is in source_ref (kk-list.pdf#pNN): the orchestrator can crop photos from those pages (product photo sits left of the table, labelled with the part number).
- Not extracted: 2W-free, but LED universal items, tractor pages, nothing else skipped on 7-28. Pages 1-6, 29-30 are company/customers/contact pages.

## Lumax
- Official site has no 2026 catalogue. Newest is "Passenger Vehicle Lighting Catalogue 2025" (passenger -vehicle-lighting-catlouge-2025.pdf, 57 pp, image only; downloaded to cache/r5lb/web/). The earlier round used the 92-page LumaxPVLightingCatalog.pdf (756 records). I OCR'd the 2025 book per column strip and kept only part codes not already in lumax.jsonl: 228 new (many newer models: Nexon, Punch EV, Seltos etc. appear in new codes).
- Page header (make) is not reliably OCR-able, so fitment[] is empty; fitment_raw holds the model line as printed/abbreviated (ALT, BOLR, SCRPO...) when readable, else empty; descriptions carry model abbreviations. Confidence low everywhere: verify part code and model against the page (source_ref gives page). MRPs in the book were deliberately dropped (one leak into fitment_raw found and fixed).
- Not done: Lumax 4W mirror, horn, electrical catalogues (all image-only PDFs on the same site: 4W-mirror-22062021.pdf, 4WMirror&FilterCatalog.pdf, Horn-catalogue.pdf, 4Welectricalcatalogue.pdf). Lumax does make side mirrors; those PDFs are the best lead for the "mirrors" brief if the shop wants Lumax mirrors.

## Uno Minda
Official e-catalogue unomindakart.com (robots allows) lists many more categories than earlier rounds: crawled DRL, fender, fog, indicator, disc/trumpet/air horn, side mirror (rear-view-mirror-assembly), LED/wedge/incandescent bulbs, sealed beam, spot, lenses, tail/head again. After removing products already in uno-minda.jsonl / r4-uno-minda.jsonl and applying a strict car-only filter only 20 are new (listing titles only; photo URLs from the site where present). Most of the catalogue is tractor / commercial / 2W and was dropped. Uno Minda mirrors found: RV-13001R Omni, RV-13004R Maruti 800 Type-2, RV-11002L Bolero, RV-13003L WagonR Type 2/3 (these cover the "mirrors" item only for Uno Minda).
Other slugs on the site not crawled (not in scope): batteries, wipers, brake pads, filters, switches, relays, car care, audio.

## Philips, Osram, Hella
Rechecked reachability only: philips.co.in category URLs 404 (the product API used in r4 already returned everything it could), osram.in/cb/products 404, hella.com/hella-in is corporate. Nothing added; earlier notes (r4-philips.md, osram.md, hella.md) stand. Hella European horn brochure (1908_Broschuere_Hoerner-Fanfaren, 32 pp) remains unparsed and is not India-specific.

## New brands from cover photos
- Accurate (plastic body parts) and Motojet Auto Components: no official website found. Web search returns only IndiaMART/TradeIndia directories (not used). accurateplastics.com redirects to a parking page (unrelated); motojet.in / motojetauto.com / motojetautocomponents.com do not resolve. I did not open the cover photos in detail (names taken from the brief). Need from the shop: the maker's address/website or the printed catalogues photographed page by page.
- Mirrors (Shiva, Koito, Fox): no official sites. Koito Manufacturing (koito.co.jp) is OEM lamps only, no mirror aftermarket; India Japan Lighting (Koito's Indian arm) domains tried (indiajapanlighting.com, ijl.co.in) do not resolve; searches return marketplaces only. No records.

## Questions for the project lead
1. Does the shop want KK's lcv/goods rows (Ace, Jeeto, Traveller...)? They are in the file as lcv; cars.yaml marks them goods so the build drops them.
2. Photos for Accurate, Motojet, Shiva, Koito, Fox, KK: only the shop's own photos/catalogues can supply data. Can the shop photograph the catalogue pages (part number + fitment) or tell us the maker's website?
3. Lumax mirror/horn/electrical image-only PDFs could be OCR'd in a follow-up round.
