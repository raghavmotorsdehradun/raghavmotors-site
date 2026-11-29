# Catalogue harness: shared contract

Every piece of catalogue data (PDF price lists, brand websites, Instagram, shop photos,
typed lists) goes through ONE pipeline before it reaches the website:

```
sources ──► extractors ──► raw/*.jsonl (RawRecord) ──► harness ──► out/
                                                       normalize, map taxonomy,
                                                       canonical brands + cars,
                                                       dedupe + merge, validate
images  ──► imagepipe (fetch, cut out background, square, soft shadow, WebP 1200 + 400)
```

Python 3.13, stdlib + pydantic/pyyaml/pymupdf/pdfplumber/rembg/pillow (see requirements.txt).
Run everything from `catalogue/`: `python -m harness run`, `python -m imagepipe run`.

## Folders (all under catalogue/)
| Path | What | In git? |
|---|---|---|
| `inputs/` | original files (PDFs, photos) | no (gitignored, big) |
| `extractors/<source>.py` | one script per source, writes `raw/<source>.jsonl` | yes |
| `raw/` | RawRecord JSONL from extractors | yes (text, small) |
| `research/` | web research notes + raw JSONL from brand sites (`research/<brand>.jsonl`) | yes |
| `harness/` | normalizer package | yes |
| `harness/dict/` | `brands.yaml`, `taxonomy.yaml`, `cars.yaml` (makes/models + aliases) | yes |
| `imagepipe/` | photo pipeline package | yes |
| `cache/` | downloaded images, rembg models | no |
| `out/` | `products.jsonl`, `import.csv`, `report.md`, `images/` | csv/jsonl/report yes, images no |

## RawRecord (one JSON object per line), what every extractor emits
```json
{
  "source": "zip-catalogue-2026-03",          // short id of the source file/site
  "source_ref": "ZIP-CATALOUGE-MARCH-2026-1_compressed.pdf#p14",  // page or URL
  "source_type": "pdf | web | instagram | photo | manual",
  "brand": "ZIP",                              // as printed; harness canonicalises
  "product_type": "oil filter",                // plain words as printed/obvious: "air filter", "brake pads", "engine oil", "battery"
  "name_raw": "Oil Filter ZO-1023",            // as printed, may be messy
  "part_number": "ZO-1023",                    // the brand's own number, as printed
  "alt_part_numbers": ["16510M68K00"],         // OEM / cross refs
  "specs": {"viscosity": "5W-30", "pack_size": "3.5 L", "capacity_ah": "35", "terminal": "L", "warranty_months": "72", "api": "SN"},
  "fitment": [{"make": "Maruti", "model": "Swift", "year_from": 2018, "year_to": null, "note": "Petrol"}],
  "fitment_raw": ["Swift / Dzire petrol 2018 on"],   // keep the original text too
  "fits_all_cars": false,
  "vehicle_segment": "car",                    // car | suv | lcv | cv | 2w | 3w | tractor | unknown
  "description_raw": null,                     // only the brand's own factual text; never a competitor's
  "image_urls": ["https://brand-site/.../part.jpg"],  // brand / manufacturer sources only
  "image_files": [],                           // local paths under inputs/ or cache/
  "confidence": "high | medium | low",
  "notes": null
}
```

## Hard rules (owner's)
- **Never capture prices.** No MRP, dealer price, RTP, RBP, GST columns: drop at extraction, never write them anywhere (not in raw, not in notes).
- The shop is for **four-wheelers** (cars, SUVs, light commercial). Records for 2W/3W/trucks/tractors are kept in raw with their `vehicle_segment` but the harness excludes them from `import.csv`.
- **Never invent** part numbers, fitments, specs or descriptions. If unsure, leave null and set confidence low.
- Competitor retailer sites: may be used only to learn which brands/categories/products exist. **Never copy their photos or descriptions.** Images only from the brand/manufacturer's own site or press material, or the shop's own photos.
- Customer-facing text never says parts are sourced/ordered from vendors or distributors, never uses the word "counter", English only, no prices.
- Be polite to websites: identify as a generic client, ≤1 request/second per host, cache everything in `cache/`, respect robots.txt.

## Website import target (admin-contract §9): out/import.csv columns
`code,name,category,subcategory,brand,part_number,other_part_numbers,fits,fits_all_cars,description,stock,featured,show`
- `fits`: `;`-separated `Make [Model] [from-to | from+]` with optional note in brackets: `Maruti Swift 2018-2023 (Petrol); Hyundai`
- `stock`: default `on order` ("Available on order") unless the shop confirms it is in stock.
- name ≤120 chars, description ≤600, part_number ≤40, ≤10 other part numbers.
- Photos: square 1:1, named by product key, `out/images/<key>-1200.webp` and `<key>-400.webp`.
