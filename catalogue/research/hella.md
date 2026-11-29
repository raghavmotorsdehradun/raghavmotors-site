# Hella (FORVIA HELLA)
Research date 2026-11-29. Output: `research/hella.jsonl` (15 horn records). Extractor: `extractors/web_groupa_hella.py`.

## Official sites
- India corporate: https://www.hella.com/in/ (FORVIA HELLA INDIA; careers/news only, no catalogue). Aftermarket catalogue "Techworld": https://www.hella.com/techworld/in/ (200 OK, Europe-style spare-parts catalogue; horn page example https://www.hella.com/techworld/sg/passenger-car-parts/service-parts/horns-and-trumpet-horns/).
- robots.txt: `Disallow:` empty (all allowed). https://www.hella.com/hella-in/ now 503/redirects to /in/.

## PDFs
- `https://www.hella.com/forvia-us/assets/documents/BI_Disc_Horns_2026.pdf` (6 pp, Jan 2026): disc horn series S77, S92, S98, S130/S140, B36, B133 with 9-digit part numbers, voltage, power, tone frequency, dB. Downloaded to `inputs/web/groupa/hella/`. Not India-specific.
- `https://www.hella.com/techworld/assets/documents/1908_Broschuere_Hoerner-Fanfaren_European_HELLA_EN.pdf` (32 pp, "Acoustic signal units, product range for Europe 2023"): downloaded, not parsed (car horn range incl. fitment lists).
- Prices appear in neither parsed sheet (footer says "subject to price modifications"; none stored).

## Quality
Parsed pages 4 and 5 and others where part count equals description count; pages 3 and 6 of the sheet were skipped (6 vs 5 and 10 vs 9 descriptions). The "series" for a part is ambiguous on pages with several series: see `specs.series_on_page`. Confidence medium. Images: none in JSONL (product shots are embedded in the PDF).

## Later
Parse the European brochure (horn lists for cars with vehicle fitment) and the Techworld catalogue (needs the catalogue's search flow). Confirm with the shop which Hella horns (S77/S92/FX etc.) are actually sold in India; some Indian-market Hella horns carry "made in India" 3FH numbers not covered here.
