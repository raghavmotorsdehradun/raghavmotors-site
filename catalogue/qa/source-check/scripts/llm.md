# catalogue/qa/source-check/scripts/

One-off checker scripts used for the source check. Most have no docstring and hard-code paths: `/home/user/raghavmotors-site/catalogue/` and scratch files under `/tmp/qa/` (so they only run where those caches exist). Usage is mostly `python3 <script>.py` from this folder (they do `from common import *`).

## Files
- `common.py`: shared helpers. `ROOT`, `SCOPE` (the 22 checked files), `load_records()`, `nz` normaliser.
- `compile.py`: merges the checkers' results into `../findings.jsonl`.
- Part-number and coverage checks: `pncheck.py`, `pnmiss.py`, `allpn.py` (pickles all part numbers), `missing.py` (printed items with no record, writes `../missing.jsonl`), `textcheck.py`, `tokpage.py`, `wordrow.py`, `frag.py`.
- Per source: `amlubes.py` (Amaron lubes), `sfcheck.py` (SF Sonic), `motulcheck.py`, `lmcheck.py` (Liqui Moly), `brochure.py`, `castrol.py`, `plugs.py`, `wipers.py`, `boschbrakes.py`, `boschbrakes2.py`, `brakes3.py` to `brakes6.py` (Bosch brakes tables), `gridcheck.py` and `zipwide.py` (ZIP grid layouts).
- `ocr_pdfs.py`: OCR (rapidocr) of image-only PDFs into `/tmp/qa/ocr/`.
- `show.py`: print one record with context (`show.py file line [lo hi]`).

## Gotchas and rules
- Throwaway code; read before rerunning. Several depend on pickles in `/tmp/qa/` created by earlier scripts.
