# r4 Amaron car batteries

**What L and R mean.** In an Amaron model code the final letter (BL400L / BL400R, 38B20L / 38B20R, 105D31L / 105D31R) is the terminal layout: which end of the battery the positive terminal is on. Amaron prints no sentence defining it. Its own product pages show it as a "Terminal Layout" diagram, and the L and R batteries are the same battery with the terminals the other way round. In the diagram for L the red positive terminal is at the left end (with the + sign on the left), and for R it is at the right end. Everything else (volts, Ah, size, warranty) is identical, so L vs R is a genuine difference but only a fit one: a car needs the version whose positive terminal reaches its cable. Diagram images: https://amaron-prod-images.s3.ap-south-1.amazonaws.com/terminal-layout/l-layout.png and .../r-layout.png, shown on e.g. https://www.amaron.com/product/amaron-black-automotive-battery-bl400rmf-aam-bl-0bl400rmf/84/view . The `terminal` spec is "L" or "R"; `terminal_note` carries the wording. For every coded L/R model the diagram agrees with the code suffix; models with numeric codes (e.g. 555111054 = R, 555112054 = L) have their side only in the diagram, and that is what was recorded.

## Sources
- https://www.amaron.com/product/<slug>/<id>/view (official product pages, ids 77 to 147 scanned politely, 1 request/second; the site returns the page for any slug). Fields read: Series, Item Code, Model, dimensions, voltage, Ah, CCA, total/free/pro-rata warranty, terminal-layout diagram.
- https://www.amaron.com/terminology, /faq, blog pages: checked for a written L/R definition; none (only general polarity text).
- Extractor: extractors/r4_amaron.py (reads inputs/r4/amaron/product_pages_parsed.json, not in git).

## Result: 62 records (53 enrichment of our existing AAM- part numbers, 9 new)
- Enrichment adds `terminal` L/R for all 53 (previous data had none), plus Ah/CCA where printed, `model`, dimensions, warranty.
- New (passenger-car size, on the official site, not in our data): AAM-PR-00050B20R/L (Pro 40 Ah, 380 CCA), AAM-FR-0FR300RMF, 0FR400RMF/LMF, 0FR650RMF/LMF (Fresh series), AAM-BL-0BL600RMF/LMF (Black).
- Black and Fresh pages do not print Ah or CCA (and Fresh prints no warranty); left empty, not guessed.
- Fitment lists were NOT re-collected: our existing research/amaron.jsonl already carries the finder fitment for these codes. New models have no fitment yet (the Amaron finder at /passenger-vehicles would give it; not crawled for them).

## Not added / not found
- Hiway, Harvest, and large Black models (BL900, BL1000, BL1300): truck, tractor and commercial sizes, skipped.
- The older dealer-list codes (APZ-..., AUC-..., PZA-...) are not on the website; nothing official found, so they are not enriched.
- No Amaron PDF catalogue was found on amaron.com.

## Check by a human
- Black series: BL400L/R, BL600, BL700, BL800 have 24-month warranty while BL0040/0070/0080 (same sizes) have 36: two generations of the Black range, both on the site.
- Our data has BL400L fitting 90 car models and BL400R 29 (finder); that is the fit difference, not a spec difference.
