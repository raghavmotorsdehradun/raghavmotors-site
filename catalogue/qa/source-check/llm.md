# catalogue/qa/source-check/

Check of 4,247 extracted records (22 JSONL files whose source is a PDF in `inputs/shop/`) against the PDFs themselves.

## Files
- `README.md`: method, per-source result table, patterns and limits.
- `findings.jsonl`: 48 problems (13 high, 2 medium, 33 low). `missing.jsonl`: 51 printed items with no record.
- `scripts/`: the checkers, see scripts/llm.md.

## Gotchas and rules
- Findings are not applied automatically. High items (wrong ZIP part numbers, ZIP cabin fitment leaks) should be fixed in the extractor or `unify/review`.
- No prices are written anywhere.

## Subfolders
- `scripts/`: see scripts/llm.md.
