# r4 Exide car batteries

**What L and R mean.** Exide prints "Battery layout: LEFT / RIGHT" on each product page and "Left Layout / Right Layout" with a small diagram in its range tables. In the Exide diagram for Left Layout the "+" is on the left of the battery and "-" on the right; for Right Layout it is the opposite. So, as for Amaron, L = positive terminal on the left end, R = positive terminal on the right end; the last letter of the code (35L / 35R) normally matches. Source: https://www.exidecare.com/brand/exide-dare (table, diagram https://docs.exideindustries.com/images/exide-matrix_wps9C9A.tmp.png = Left, ..._wps9C88.tmp.png = Right) and the product pages. Recorded as `terminal` "L"/"R" plus `terminal_note`.

## Sources
- Range pages with technical tables: https://www.exidecare.com/brand/exide-{dare,agmi,epiq,matrix,mileage,mileage-iss,eezy,eezy-iss,ride,drive,xpress,jai-kisaan,eko} (Ah, L/W/H, weight, CCA EN or SAE as printed).
- Product pages https://www.exidecare.com/find-exide/products/<series>/<code> (warranty, segment, battery layout). robots.txt allows all; 1 request/second.
- Extractor: extractors/r4_exide.py (reads inputs/r4/exide/, not in git).

## Result: 74 records (64 enrichment, 10 new)
- Enrichment adds `terminal` L/R, capacity_ah, dimensions_mm, weight_kg, cca (+cca_standard EN or SAE, as Exide prints it) and warranty_months for our existing exidecare codes. Fitment not re-collected (already in research/exide.jsonl).
- New car/SUV/MUV models: AGMIDIN70/80/95, EY700L, EY700LF, MT40B20L/R, MLDIN44LH, MLDIN55, MLDIN80.
- Only products whose page says Segment "CAR SUV MUV" were added as new. Eko (three-wheeler), Jai Kisan (tractor), Xpress, Drive 88L and above (LCV/HCV/special vehicle) were skipped as new, though existing codes of those keep an enrichment record with the right `vehicle_segment` (so the harness can exclude them).

## Conflicts inside Exide's own data (see each; flagged in terminal_note)
- ML38B20R: code ends in R, product page prints LEFT, range table prints Right. Recorded `terminal` R (code letter and range table agree; confidence medium, conflict in terminal_note). The range table is at https://www.exidecare.com/brand/exide-mileage; the Exide Mileage catalogue (https://www.exidecare.com/pdf/exide-mileage-new.pdf) lists it only as the pair "ML38B20L/R". Our earlier LEFT came from the product page, which prints LEFT for both L and R (probably a copy error). Check the physical battery.
- DRDIN60: product page LEFT, range table Right.

## Not covered
- Our "48S-...", "60S-...", "36S-..." style Exide codes (dealer-list spellings) do not appear on exidecare.com under those names, so they are not enriched; matching them to Exide's current codes would need a cross-reference Exide has not published.
- The Exide Industries product catalogue PDFs were not located; exidegroup.com is the European group (not India), not used.
