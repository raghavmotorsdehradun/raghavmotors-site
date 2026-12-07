# Round 10 photo sourcing (2026-12-07 night, thread "Check product data and find missing photos", garv)

garv: "try to get images from the internet for [products with no photo], or maybe a suitable image. Try the
brand's website, or other websites. Aim to get a picture of the actual product."

Goal: a correct photo for site products that still have none (2,474 of 9,633).
List: catalogue/out/r10-missing-photos.jsonl (one product per line: key, lane, brand, subcategory, part_number,
alts, name, specs, fits, earlier_reject). Work only your lane.

Round 9 did the same search earlier today. READ FIRST, so you do not repeat dead ends:
imagepipe/R9-IMAGES-BRIEF.md, R9-a.md, R9-b.md, R9-c.md, and (for file shapes) family.yaml + a few lines of sources.jsonl.
Spend your time on avenues round 9 did NOT try or left as "not done", and on the biggest groups first.

| Lane | Brands (products without a photo) and untried leads |
|---|---|
| A lighting + electrical + accessories | KK Lighting 232 (maker site/social/catalogue, IndiaMART-style maker listings), Lumax 253 (lumaxworld.in catalogue PDFs, other Lumax PDFs), Bosch 251 (brake cylinders/calipers 151: Bosch India / boschaftermarket per-part pages and catalogues), Blaupunkt 76 (blaupunktcar.in / blaupunkt.com clean originals), Valeo 68 (starters, AC), Uno Minda 55, Osram 20 + Philips 11 (maker sites have per-product photos), Galio 4 |
| B filters + batteries + oils + brakes/suspension | Auto Koi 450, TVS Girling 288, Mahle 188 (per-code photos: Mahle online catalogue, MAHLE India), Sofima 186, ZIP 172, Servo 37 (IOCL pack shots), Exide 31, Amaron 22 + Hi-Life 15, Uno Minda batteries, Mobil 23, Castrol 23, Shell 14, Motul 13, Gabriel 13, Bardahl 7, Waxpol 4, Delphi 2 |

## Output (you only do sourcing; the lead runs cut-out, script review, visual review, publish)
- Exact photo: a line in imagepipe/sources-r10-<lane>.jsonl
  `{"keys": ["<product id>", ...], "url": "<https URL or repo-relative local path>", "page": "<page where found>", "shows": "<what the photo shows, incl. any text/part number you can read>", "kind": "exact"}`
- Type photo ("suitable image": one photo of THAT brand's product type, used for every product of brand + subcategory
  with no exact photo): imagepipe/family-r10-<lane>.yaml, shape `families: [{brand, subcategories: [...], url, page, shows}]`
  (copy the shape of imagepipe/family.yaml). Never a type photo whose label shows a specific size, grade, capacity,
  part number, or one specific car's shape (a headlight/tail light of one car is NOT a type photo for all).
- Local crops: PNG under imagepipe/raw/<brand-slug>/r10_<part-number-or-name>.png, used as "url". Product itself at
  least 400 px on its long side (300 is the hard floor); only the product (no table text, prices, other products).
- Notes: imagepipe/R10-<lane>.md: coverage table (exact / type / not covered per brand), every host used with the
  result of its terms/robots check, doubts. Keep it under 60 lines.

## Where photos may come from (garv: maker sites, vendor sites and other sites are OK)
1. The brand/maker's own site, CDN, online catalogue, PDFs, official store (best).
2. Vendor/distributor/retailer sites ONLY after you check (a) their terms do not forbid copying/reusing images or
   automated access and (b) robots.txt allows the paths. Record both. If forbidden or unclear-and-big-retailer, skip.
   Cleared: motrparts.com and partfinder (owners agreed with garv).
   NEVER: Boodmo, Amazon, Flipkart, Moglix, unomindakart.com (personal use only), tvsgirling.com (needs written consent).
   Don't spoof headers or get around a block: if a site blocks you, note it and move on.
   Honest user agent "RaghavMotors-catalogue/1.0", at most ~1 request/s per site.

## Photo rules
- Right brand always (never another brand's photo). Exact photo = right part; if the label or box shows a part number
  it must be this product's (or one of its alts). When unsure, don't link it. Wrong photo is worse than no photo.
- No watermarks, seller logos/stamps, "Sale/MRP/Offer" bubbles, prices, hands, car renders, collages of different
  products. No line drawings or CG renders. No up-scaling.
- LOOK at what you link: open the downloaded images (Read tool) and check brand, part and cleanliness. Check every
  type photo and at least 1 in 5 exact photos.
- Product long side >= 300 px in the source (prefer 500+).

## Don't
- Don't edit imagepipe/*.py, imagecheck/*, unify/*, src/*, existing sources*/family* files, or the other lane's files.
- Don't run `python -m imagepipe assets`, `imagecheck` or `publish`. No git add/commit/push. No pip/apt installs that
  change the repo. Cache downloads under catalogue/cache/r10-<lane>/ (gitignored). Don't use /mnt/project-files.
- Hard project rules: work only inside /home/user/raghavmotors-site; no prices anywhere; never invent facts; no secrets.
- Stop after about 2 hours of work or when leads are exhausted; partial results are fine. Do not start subagents.

## Final message
Counts per brand (exact / type / none), files written, hosts + terms verdicts, doubts. Short.
