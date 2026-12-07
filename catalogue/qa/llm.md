# catalogue/qa/

Quality audits of the catalogue data. Mostly one-off scripts plus their findings.

## Files
- `audit_dupes.py`: finds likely duplicate products in `out/catalogue.json` (site level) and `out/products.jsonl` (stage 1); output `dupes.json`.
- `zip_crosscheck.py`: compares car models parsed from the ZIP catalogue grid (prone to neighbouring-cell leaks) with the ZIP price list rows; output `zip-crosscheck.json`.
- Data: `dupes.json`, `zip-crosscheck.json`, `lookalike-groups.json`, `lookalikes-proposals.jsonl`, `lookalikes-fits-proposals.jsonl`, `lookalikes-uno-dimensions-optional.jsonl` (proposals for telling look-alike products apart; accepted ones are copied into `unify/review/`).

## Gotchas and rules
- Audit output is advisory. Fixes go into extractors or `unify/review/*.jsonl`, then rebuild.

## Subfolders
- `source-check/`: records vs shop PDFs, see source-check/llm.md.
- `web-check/`: spot checks against makers' sites, see web-check/llm.md.
