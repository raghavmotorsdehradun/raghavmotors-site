# Clean-up package B: Brakes, Filters, Belts & Pulleys, Suspension & Steering

Review lines added to `brakes.jsonl`, `filters.jsonl` and `suspension.jsonl` (belts.jsonl needed none). Every line carries a source and a note.

## What changed

| Action | Count | Why |
|---|---|---|
| Merged (same-looking, only the part number differs) | 55 | Raw records have identical text, cars (with years) and specs. Both part numbers stay on one product. TVS Girling 30, Uno Minda 10, Gabriel 5, Auto Koi 4, ZIP 3, Mahle 2, Bosch 1. |
| Tagged (told apart) | 291 | Two or more listings with the same title; the tag is the difference named in the source text (car, model or engine). Gabriel 189, TVS Girling 111 rows' worth, Bosch, Mahle, ZIP, Valeo, Uno Minda, Auto Koi. |
| Dropped | 14 | Pick-up/LCV, truck-kit and heavy-duty rows (TVS Girling LSPV pick-up valve, ZIP zd0751, za0805, zo0701, zk8001, zk8003, Gabriel Tata Winger), plus Volvo / Land Rover only rows (Gabriel VV/LR rows, zip-zc6601, bosch-f026400501). |
| Re-categorised | 196 | Subcategory did not match the raw name (clutch cylinders under Brakes, bushes under Suspension Parts, rubbers and desiccant pouches under Filters or Suspension, control arms under Ball Joints and similar). |
| Fits fixed | 2 products | Gabriel drive shafts amds362003 (now Chevrolet Cruze) and amds362101 (now Skoda Fabia) had a false Renault Pulse link from "LH+RH" / "BOTH". |
| Side pairing | 0 | Products with LH/RH in the raw name are "LH+RH" sets, not single-side parts; no side line needed. |

## Photo-flagged heavy-duty filters (lead's request)
Kept: Uno Minda af4060pu, af4185pu; ZIP za4063, za4072 (source text names cars). Dropped: ZIP zk8001, zk8003 (truck/bus filter kits, no car named).

## Left alone (open questions)
- Gabriel "-1" pairs: 10 products not merged.
- Uno Minda letter-ending pairs (M/MA/AM/B/S/PU/PM, -P, OS): 23 products not merged.
- Lumax "-A" pairs and Galio car covers are not in these four categories' groups.
- 87 products whose only available tag was a fragment or part word (for example Gabriel "Series", "Lh") were left untagged; 23 groups whose tags were not unique were left untagged.
- 5 merge candidates skipped because other rows already merge into them or their variants differ.
- 4 recategorisations skipped because the keys are in `lead-decisions.jsonl`.
- Borderline people carriers kept as cars: Hiace, Multivan, Force Trax, Tata Venture/Magic.

## Rebuild
`python3 -m unify.build && python3 -m unify.export_site` passes: 8305 products, 5523 live in these four categories. All merges join their target; all drops are removed; all 196 category lines apply.
