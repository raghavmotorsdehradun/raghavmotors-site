# Round 5 catalogue load (2026-12-06, thread "Load product data", garv)

Goal: every brand and product type the shop sells (list below) and every file in the shop's folder
ends up on the website, cleaned, deduplicated, with specs, car fitments and photos where an
official source has them.

## Brands and product types the shop sells (garv, 2026-12-06)
Lumax headlights and tail lights; Uno Minda; Philips LED and halogen bulbs; Osram bulbs and LEDs;
Castrol, Shell, Mobil, Motul engine oil; Liqui Moly oil and additives; Delphi oil and electricals;
Bosch wipers, brake pads, lubricants, spark plugs (also horns, brakes, clutch, filters from the folder);
TVS (Girling) brake pads; Rane; Amaron and Exide batteries; Hella horns; Bardahl additives;
Fenner and Continental belts; Valeo and Exedy clutch plates; LuK clutch sets; Monroe, Gabriel shockers;
TRW shockers and brake pads; Talbros, Auto Koi, Sona, Lemforder suspension; Mahle filters;
Shiva and Koito side mirrors; Fox side mirror glass; Champion, NGK (incl. Laser Iridium) spark plugs.
New from the folder: KK Lighting (kk-list.pdf), Waxpol car care, Accurate (plastic body parts, cover photo),
Motojet (cover photo), Purolator (with Mahle, cover photo), Optibelt 2026 (cover photo), Bosch clutch (leaflet photo).

## Inputs
Shop folder copy: catalogue/inputs/r5/*.pdf and catalogue/inputs/r5/photos/*.jpeg (gitignored, never commit).
Already extracted earlier (raw/*.jsonl, check they are complete, do not redo): Amaron dealer list,
Amaron Hi-Life, Liqui Moly car/2W/Special Tec/brochures, Motul July'26, SF batteries, ZIP x3.
Existing research per brand: catalogue/research/<brand>.md, r3-*, r4-* (read the .md notes first: they
list which URLs failed and why).

## Output contract (one agent owns its files; never edit someone else's)
- Extractor scripts: catalogue/extractors/r5_<name>.py
- Records: catalogue/research/r5-<brand-or-source>.jsonl (RawRecord, see catalogue/SPEC.md), notes r5-<...>.md
  (sources used, counts, what failed, open questions).
- Photos: put brand-site image URLs in `image_urls` (brand/manufacturer sites only). Do not run the image pipeline.
- Do NOT edit catalogue/unify/*, catalogue/harness/*, src/**, public/**. The orchestrator merges.
- Do not run git add, commit or push (five agents share one checkout). The orchestrator commits.

## Hard rules
- Never store prices (MRP, DP, RTP, list price, GST). Drop them at extraction, never write them anywhere.
- Four-wheelers only for the site; keep 2W/3W/truck rows out or mark vehicle_segment so they are dropped.
- Never invent part numbers, fitments, specs or text. Unsure -> null + confidence low.
- Images and text only from the brand/maker's own site, PDFs or the shop's photos. Never from retailers
  (Boodmo, mechdeals, Amazon, IndiaMART, Moglix etc.): those may only tell you that a product exists.
- Customer-facing text: no "counter", no "sourced/ordered from distributors", English only, no prices.
- Fitments must use makes/models that exist in catalogue/unify/cars.yaml (write model names as printed; the
  build matches aliases). Products linking to no car are dropped unless they fit any car (oils, additives,
  car care, bulbs by type, horns, batteries).
- Be polite: generic client name, <=1 request/second per host, cache downloads under catalogue/cache/ (gitignored).
- Network goes through a proxy; some brand sites fail (502/403). Note it in your .md and move on.
- /mnt/project-files is a network mount: do not install or search there.
