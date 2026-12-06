# Round 5 photo sourcing (2026-12-06, thread "Load product data", garv)

Goal: a correct photo for every product on the site that has none (4,167 of 9,052 today).
The list of products without a verified photo, with brand, subcategory, part number, name and any
image_urls already known: catalogue/out/r5-missing-photos.jsonl (one product per line, key = product id).

## How photos get onto the site (you only do step 1)
1. Sourcing (you): point products at a photo.
   - Exact photo for one product (or a few that share it): a line in imagepipe/sources-r5-<lane>.jsonl
     `{"keys": ["<product id>", ...], "url": "<https URL or repo-relative local path>", "page": "<where it was found>", "shows": "<what the photo shows>"}`
   - Family photo (one official photo of the brand's product type, used for every product of that brand +
     subcategory that has no exact photo): an entry in imagepipe/family-r5-<lane>.yaml, same shape as imagepipe/family.yaml
     (`families: [{brand, subcategories: [...], url, page, shows}]`). Never a family photo whose label shows a
     specific size, grade or part number.
   - Local crops (from PDFs in catalogue/inputs/r5/ or brand PDFs you download): save PNG under
     imagepipe/raw/<brand-slug>/r5_<part-number-or-name>.png and use that path as "url". Crop at 200-300 dpi so the
     product itself is at least 400 px on its long side; crop only the product photo (no table text, no prices, no
     other products); a light plain background is best.
2. The orchestrator runs cut-out + uniform look (imagepipe assets), the script review (imagecheck), a visual review,
   and publishes. Don't run `python -m imagepipe assets`, `imagecheck` or `publish` yourself.

## Rules
- Photos only from the brand/maker's own site, its own catalogues/PDFs, or the shop's own files in catalogue/inputs/r5/.
  Also allowed (garv, 2026-12-03, owners agreed by phone): motrparts.com and partfinder (honest user agent
  "RaghavMotors-catalogue/1.0", <=1 request/s, no evasion). NEVER Boodmo, Amazon, Flipkart, IndiaMART, other retailers.
- The photo must show the same product: right brand (never another brand's photo), right type, and for exact photos the
  right part. When unsure, don't link it.
- Look at your crops: open a sample (Read the PNG) to confirm they show the right part and nothing else.
- Write the host of every new web source you used in your notes (the orchestrator adds it to imagecheck/rules.yaml).
- Do not edit imagepipe/*.py, imagecheck/*, unify/*, src/*, imagepipe/sources.jsonl or family.yaml. Only your own
  sources-r5-<lane>.jsonl, family-r5-<lane>.yaml, imagepipe/raw/<brand>/r5_*, and a notes file imagepipe/R5-<lane>.md.
- No git add/commit/push. Cache downloads under catalogue/cache/ (gitignored). Be polite to sites.
- /mnt/project-files is a network mount: don't use it.
