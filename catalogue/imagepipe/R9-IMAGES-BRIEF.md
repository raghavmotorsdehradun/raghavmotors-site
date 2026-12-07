# Round 9 photo sourcing: last lookup (2026-12-07, thread "QA the catalogue data and fill photos", garv)

Goal: one last search for a correct photo for every site product that still has none (3,572 of 9,633).
List: catalogue/out/r9-missing-photos.jsonl (one product per line: key, lane, brand, subcategory,
part_number, alts, name, specs, earlier_reject = photos already tried and why they failed). Work only your lane.

| Lane | Brands (products without a photo) |
|---|---|
| A brakes + suspension | Auto Koi 1114, TVS Girling 349, Super Circle 270, Gabriel 19 |
| B lighting + electrical + Bosch/Valeo | Lumax 258, Bosch 256, KK Lighting 232, Valeo 80, Blaupunkt 76, Uno Minda 55, Osram 20, Philips 11, Galio 4 |
| C filters + batteries + oils | Mahle 188, Sofima 186, ZIP 172, Exide 99, Servo 37, Amaron 22, Amaron Hi-Life 15, Mobil 25, Castrol 23, Liqui Moly 19, Shell 15, Motul 14, Bardahl 7, Waxpol 4, Delphi 2 |

## Output (you only do sourcing; the orchestrator runs cut-out, script review, visual review, publish)
- Exact photo: a line in imagepipe/sources-r9-<lane>.jsonl
  `{"keys": ["<product id>", ...], "url": "<https URL or repo-relative local path>", "page": "<page where found>", "shows": "<what the photo shows, incl. any text/part number you can read>"}`
- Family photo (one photo of THAT brand's product type, used for every product of brand + subcategory without an
  exact photo): imagepipe/family-r9-<lane>.yaml, shape `families: [{brand, subcategories: [...], url, page, shows}]`
  (copy imagepipe/family.yaml). Never a family photo whose label shows a specific size, grade, capacity, part number or
  a specific car's shape (e.g. a headlight for one car model is NOT a family photo for all headlights).
- Local crops: PNG under imagepipe/raw/<brand-slug>/r9_<part-number-or-name>.png, used as "url". Product itself at least
  400 px on its long side (300 is the hard floor), only the product (no table text, prices, other products, car renders).
- Notes: imagepipe/R9-<lane>.md: coverage table (exact / family / not covered per brand), every web host used with
  the result of its terms/robots check, doubts.

## Where photos may come from (garv, 2026-12-07: maker sites, vendor sites and competitor sites are all OK)
1. The brand/maker's own site, CDN, catalogues and PDFs (best).
2. Shop files already in catalogue/inputs/r9/ (kk-list.pdf, ZIP catalogues incl. cabin-filter catalogue, Sofima booklet and
   leaflets + LV catalogue, Bosch horns + brakes catalogues, Wiper Blades.pdf).
3. Vendor, distributor and competitor/retailer sites, ONLY after you check: (a) the site's terms of use do not forbid
   copying/reusing images or automated access, (b) robots.txt does not disallow the paths you fetch. Record both in
   your notes (URL of the terms page + one-line verdict). If the terms forbid it, skip the site.
   Already cleared: motrparts.com and partfinder (owners agreed by phone with garv), mechdeals, carhatke.
   NEVER: Boodmo (held until it agrees in writing), Amazon, Flipkart (terms forbid scraping/reuse). Don't spoof
   headers, rotate IPs or otherwise get around a block: if a site blocks the cloud, note it and move on.
   Honest user agent "RaghavMotors-catalogue/1.0", at most ~1 request/s per site.

## Photo rules
- Right brand always (never another brand's photo, even of the same part). Exact photo = right part; if the label or
  box shows a part number it must be this product's (or one of its alts). When unsure, don't link it.
- No watermarks, no seller logos/stamps, no "Sale/MRP/Offer" bubbles, no prices, no hands, no car renders in the frame,
  no collages of several different products (one product, or one identical pair/set as sold).
- Avoid what already failed (see earlier_reject): Auto Koi library images are 213-282 px (too small); TVS brochure
  images are multi-item group shots or sketches. Look for better ones elsewhere.
- Look at what you link: open a sample of the downloaded images (Read the file) and check brand, part and cleanliness.
- Product long side >= 300 px in the source (prefer 500+). No up-scaling of web images.

## Don't
- Don't edit imagepipe/*.py, imagecheck/*, unify/*, src/*, sources.jsonl, family.yaml or other lanes' files.
- Don't run `python -m imagepipe assets`, `imagecheck` or `publish`. No git add/commit/push.
- Cache downloads under catalogue/cache/r9-<lane>/ (gitignored). Don't use /mnt/project-files.
