# catalogue/extractors/

One standalone script per data source. Each reads a PDF (under gitignored `inputs/`), or crawls a brand site (cached under `cache/`, at most 1 request per second per host, generic user agent) and writes RawRecord JSONL (format in `catalogue/SPEC.md`). Prices printed in sources are dropped, never written.

## Files
Run one with `python3 extractors/<file>.py` from `catalogue/`. Output goes to `raw/<source>.jsonl` (shop price-list files) or `research/<name>.jsonl` (everything else); the docstring of each file names its exact output. All outputs are picked up by `python -m harness run`.

- Shop price lists, output `raw/`: `amaron_battery.py` (Amara Raja Amaron/Powerzone dealer list), `amaron_lubes.py` (Amaron Hi-Life lubes), `sf_battery.py` (SF Sonic, Exide), `motul.py` (Motul India), `liquimoly.py` (car list), `liquimoly_2w.py` (two-wheeler list), `liquimoly_special_tec.py`, `liquimoly_oil_brochure.py`, `liquimoly_additives_brochure.py` (brochures, two products per page), `zip_catalogue.py`, `zip_cabin.py`, `zip_pricelist.py` (ZIP Filters), plus helper `zip_common.py`.
- `r3_*` (round 3, output `research/r3-*.jsonl`):
  - Bosch India: `r3_bosch.py` (plugs, wipers, filters, horns), `r3_bosch_filters.py`, `r3_bosch_sparkplugs.py`, `r3_bosch_wipers.py` (these three expose `build()`).
  - Others: `r3_champion.py`, `r3_ngk.py`, `r3_hella.py` (disc horns), `r3_bulb_applications.py` (Lumax bulb application chart).
  - Oils from official sites: `r3_oils_castrol.py`, `r3_oils_delphi.py`, `r3_oils_mobil.py`, `r3_oils_mobil_oem.py`, `r3_oils_motul.py`, `r3_oils_motul_advisor.py`, `r3_oils_servo.py`, `r3_oils_shell.py`, `r3_oils_shell_lubematch.py`, `r3_oils_reco_build.py` (builds `research/r3-oil-recommendations.jsonl` from cached selector data), shared helper `r3_oils_common.py` (polite cached fetch, RawRecord builder).
- `r4_*` (round 4 gap fills, `research/r4-*.jsonl`): `r4_amaron.py`, `r4_bardahl.py`, `r4_bosch_filters.py`, `r4_exide.py`, `r4_gabriel.py`, `r4_mahle.py`, `r4_ngk.py` (ignition coils, glow plugs), `r4_philips.py`, `r4_tvs_girling.py`, `r4_uno_minda.py`.
- `r5_*` (round 5, `research/r5-*.jsonl`, mostly from PDFs in the shop folder): Bosch `r5_bosch_brakes.py`, `r5_bosch_brakes_names.py` (expands abbreviations, run after brakes), `r5_bosch_clutch.py`, `r5_bosch_filters.py`, `r5_bosch_horns.py`, `r5_bosch_plugs.py`, `r5_bosch_wipers.py`; others `r5_castrol.py`, `r5_batteries.py`, `r5_bardahl_gaps.py`, `r5_liquimoly_gaps.py`, `r5_kk_lighting.py`, `r5_lumax.py`, `r5_tvs_girling.py`, `r5_uno_minda.py`, `r5_waxpol.py`, `r5_hard_brands.py` (Auto Koi photo enrichment); helper `r5_common.py` (RawRecord writer and validation).
- `r6_valeo.py`: Valeo Service India flipbooks.
- `r7_*` (round 7 enrichment): `r7_amaron_finder.py`, `r7_exide_finder.py` (battery finder crawls for makes missed earlier), `r7_brakes_suspension.py`, `r7_filter_specs.py` (add specs from makers' own text), helper `r7_fetch.py` (cached polite fetch CLI).
- `r8_sofima.py` (Sofima/UFI filters), `r8_super_circle.py` (Super Circle brake pads/shoes). Their price columns are read only by `prices/extract_prices_r8.py`, which imports these modules.
- `web_groupa_*` (output `research/<brand>.jsonl`): Blaupunkt, Bosch, Champion, Delphi, Galio (Shopify JSON), Hella, Lumax (`web_groupa_lumax.py` and `web_groupa_lumax_bulbs.py`), NGK, Osram, Philips (PRX API), Uno Minda e-catalogue.
- `web_groupb_*` (output `research/<brand>.jsonl`): Amaron finder, Auto Koi catalogue PDF, Bardahl, Castrol, Exide finder, Gabriel catalogue, Mobil, Optibelt belts, Servo, Shell, TVS Girling parts catalogue; helper `web_groupb_common.py`.
- `web_valeo*.py`: Valeo India flipbook pipeline. `web_valeo_fetch.py` (page text), `web_valeo_svg.py` (SVG vector layers, with `web_valeo_sign.cjs` Node/Playwright script that gets a signed layer URL), `web_valeo_text.py`, `web_valeo_svgtext.py` (parsers), `web_valeo_common.py`, `web_valeo_brake.py`, `web_valeo_hyd.py`, `web_valeo_misc.py` (per-family record builders), `web_valeo.py` (final build into `research/valeo.jsonl`; run fetch and svg first).

## How it fits together
Source to extractor to JSONL to `harness run` (see `catalogue/llm.md`). Each extractor is independent and re-runnable; most cache downloads so re-runs are cheap. Some later rounds read the earlier round's JSONL (for example `r4_philips.py` writes only records not already in `research/philips.jsonl`, `r5_bosch_brakes_names.py` rewrites `research/r5-bosch-brakes.jsonl`).

## Gotchas and rules
- Never emit prices, MRP, dealer price, GST. Drop at extraction.
- Keep `vehicle_segment` honest (2W/3W/CV kept in raw, excluded later).
- Images only from the brand's own site or catalogue, never competitor retailers.
- Some scripts need a consent cookie (`r_ind=true` for Castrol) or Playwright/Chrome (`web_valeo_sign.cjs` hard-codes `/opt/node22/lib/node_modules/playwright` and `/usr/bin/google-chrome`).
- Many scripts assume `inputs/` files that are not in git.
