# Delphi (DRiV / Delphi Technologies aftermarket)
Research date 2026-11-29. Output: `research/delphi.jsonl` (2 range stubs only). Extractor: `extractors/web_groupa_delphi.py`.

## Official sites
Asia-Pacific section: https://www.delphiautoparts.com/apac (Sitecore, robots allows all; sitemap https://www.delphiautoparts.com/sitemap/sitemap.gz). Pages: /apac/products-and-technologies/engine-oils , /ignition (+/ignition-coils), /sensors, /gasoline-fuel-systems, /diesel-fuel-systems, /braking-steering-suspension/braking/brake-pads etc. India has no separate site (https://www.delphiautoparts.com/in is 404). The old "Delphi Technologies" electrical parts were taken over by Phinia (fuel/ignition, https://www.phinia.com) and Delphi aftermarket is run by DRiV/Tenneco.

## Findings
- Engine oil page shows range descriptions only ("Prestige" semi synthetic, one fully synthetic range) with no SKU, viscosity or pack list, so only 2 low-confidence stubs were written.
- Category pages list product groups; no part-number tables seen without using the online catalogue (eCat), which I did not try.
- "Electrical items" in the shop's list probably means ignition coils, sensors, fuel pumps: the APAC site has category pages for these, again no SKUs.

## Later
Find the Delphi APAC/India product catalogue PDF or the online catalogue (Technician Library / eCat) and extract part numbers; confirm with the shop exactly which Delphi items are stocked.
