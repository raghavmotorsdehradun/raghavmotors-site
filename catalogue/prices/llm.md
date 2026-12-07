# catalogue/prices/

Extracts supplier prices into a PRIVATE folder outside the repo, for the admin-only `shop_stock` table (cost and sell price shown only in the admin). Code only: no price values may ever live in the repo.

## Files
- `extract_prices.py`: reads PDFs in `inputs/shop/` (text layer via pdfplumber/pymupdf, image-only via rapidocr) for Amaron batteries and lubes, Liqui Moly, Motul, SF Sonic, Castrol, Bosch (cabin filters, imported filters, brakes), ZIP and others. Matches rows to site products and writes `prices.csv`, `unmatched.csv`, `variant_prices.csv`, `shop_stock_seed.sql`, `problems.csv`, `README.md` into `/home/user/private-prices/`. Run `python3 -I prices/extract_prices.py`.
- `extract_prices_r8.py`: round 8 for Sofima filters (LP to cost price, MRP to sell price) and Super Circle brakes (MRP to sell price). Imports `extractors/r8_sofima.py` and `r8_super_circle.py`, matches via `out/key-map.json`. Output folder is argv[1]: `python3 -I prices/extract_prices_r8.py /home/user/private-prices-r8`.

## Gotchas and rules
- Never commit outputs. Paths are hard-coded to `/home/user/private-prices*`.
- Unreadable rows are skipped and listed in `problems.csv`, never guessed.
- The generated SQL is meant to be run in Supabase by the lead; see supabase/migrations `20261203000100_shop_stock.sql`.
