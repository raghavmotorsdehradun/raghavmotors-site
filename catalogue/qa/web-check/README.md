# Web spot-check (r7, 2026-12-07)

10 random products per source were re-checked against the maker's own page or PDF page
(1 request/second per host, cache under cache/r7/web/, generic user agent). Prices seen on the
pages were not recorded. Findings: findings.jsonl (22 rows).

| Source | Checked | Part number and title match | Specs match | Fitment problems | Findings |
|---|---|---|---|---|---|
| unomindakart.com | 10 | 10/10 | n/a (no specs recorded) | 1 (model lost in name, Tata Xenon) | 1 low |
| galioindia.com | 10 | 10/10 | n/a | SKU shared by several car pages (GFEB-035, GFEB-014): name shows only the first car; 1 model unresolved | 3 (2 medium, 1 low) |
| autokoi.com (PDF 2025, rendered pages checked) | 10 | 10/10 | n/a | make-only fitments (model not parsed) in 8 of 10; 5 have no car link at all | 2 low (pattern) |
| anandgroupindia Gabriel (PDF Jun25) | 10 | 10/10 | pack qty ok | make-only fitments; one Volvo (dropped make) | 1 low (pattern) |
| lumaxworld.in (PDF, 92 pp) | 10 | 7/10 found in text; 3 pages have a mirrored text layer, not verifiable by text | n/a | 4 of 10 wrong make (Mitsubishi instead of Maruti Alto, Nissan Sunny, Renault Kwid); 1 name wrong (RH shown as lh) | 4 high, 1 medium (+3 unverified low) |
| partscatalogue.brakesindia.com (part-number search) | 10 | 10/10 | description ok | 3 products miss a model the site lists (i20, Tigor); 2 make-only leftovers | 2 medium, 2 low |
| osram.com/ecat | 10 | 10/10 | 10/10 (8 halogen table rows, 2 LED pages) | n/a (bulbs by type) | 0 |
| philips.co.in | 10 | 10/10 | 10/10 (base, W, lm, life, K, V) | n/a | 1 low (Philips own field error: lumens "up to 4300k") |
| valeoservice.cld.bz (brake pad flipbook, page text) | 10 | 10/10 | sizes not re-checked | fitment rows seen on the pages agree for 9/10; 207442 lists Tata Ace and Indica next to Esteem, not confirmed on the page | 0 |

## Main issue
Lumax PV lighting catalogue: pages 36, 37, 66 and 67 (and probably others with a mirrored text layer, p4, p34) were
parsed with the wrong make. 23 Lumax products are linked to Mitsubishi; at least 13 are not Mitsubishi
(028-RCA/RCU Alto, 128-RCU-NML Alto 800, 077-HLA-SNY-T2 Nissan Sunny, 088-RCU-KWD Renault Kwid; 028-FFL-KL/KR likely Alto).
The 149-xxx Pajero rows are correct. Fix in the Lumax extractor or by hand.
