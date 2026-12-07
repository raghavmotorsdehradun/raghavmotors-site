# r7 batteries (2026-12-07)

Records: research/r7-exide-finder.jsonl (36, Exide), research/r7-amaron-finder.jsonl (23, Amaron). All enrich existing products (same brand + part number); source ids r7-exide-finder, r7-amaron-finder. No prices captured.
Extractors: extractors/r7_exide_finder.py, extractors/r7_amaron_finder.py (resumable; caches in cache/r7/; `--build` rebuilds the JSONL from the cache and keeps only codes already in out/products.jsonl).

## What was done
The earlier finder crawls (web_groupb_exide.py, web_groupb_amaron.py) covered the 15 main makes only. The makers' finders list more makes. r7 crawled the makes the earlier crawl skipped and that exist in cars.yaml and are not "dropped":
- Exide Care finder (exidecare.com/find-exide/batteries-for-car-suv-muv): CHEVROLET, DAEWOO, FIAT, MITSUBISHI MOTORS, ISUZU MOTORS, FORCE MOTORS, HM, PREMIER.
- Amaron finder (amaron.com/passenger-vehicles): DAEWOO, FORCE, HINDUSTAN MOTORS, ISUZU, PREMIER, OPEL (GM), PCA Automobiles (Citroen).
Premier rows were dropped from the output: Premier model names (Roadstar tipper, Sigma school van) make unify/build.py's non-car check drop the whole battery (it removed 2 Amaron products in a test run).
Not crawled: Audi, BMW, Mercedes, Volvo, Jaguar, Porsche (dropped makes in cars.yaml), Ashok Leyland, Bajaj, ICML, Piaggio etc. (not cars).

## Result (site JSON, catalogue.gen.json, 9,067 products before and after)
- 52 battery products gained fitments, 158 new fit rows, 1 battery gained its first car link (rest already had links). Capacity: 0 gained.
- Why capacity gained nothing: every battery that Exide or an Amaron Pro/Flo/Go page lists already had Ah. The 70 site batteries without capacity are: 14 Amaron Black + 5 Fresh (the maker prints no Ah on these, so left empty), 25 Amaron dealer-list codes APZ-/AUC-/PZA- (no match on amaron.com, no capacity printed in the dealer list), 27 Uno Minda ER* codes (unomindakart, no Ah on the pages), Bardahl battery additive, Exide battery water. Not guessed.
- The 103 batteries without car links: 27 Uno Minda (no fitment on unomindakart), 22 Amaron dealer-list codes, 5 Fresh + 2 BL600 (not in the Amaron finder for any car), 3 Pro (not in finder), and ~44 Exide: the dealer-list codes (36S-, 48S-, 60S-, 66S-, 72S-, Hybrid X, HX-) which exidecare.com does not list under those names (SF Sonic dealer spellings), plus AGMIDIN70/80/95 (start-stop, European makes only), EY700L/LF, MT40B20L/R, MLDIN44LH/55/80, DRIVE45R, MTREDDIN100: the finder never returns them for an Indian-market car. No source links them; left unlinked.
- sfsonic.com is a music site, not the battery maker; no official SF Sonic page was found.

## Exide "F" suffix
Exide does not state what F means. Its Eezy range table (exidecare.com/brand/exide-eezy) lists EY700L and EY700LF with identical Ah (65), size (260x173x225), weight and CCA; likewise EY700 and EY700F (those two print Right layout without an R in the code). So F is a variant with the same specs and layout as the base code. The Eezy catalogue PDF (/pdf/exide-eezy-new.pdf) is one page with no legend. No definition on the FAQ or glossary pages. Do not state a meaning on the site.
