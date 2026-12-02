# r4 Philips
Source: official Philips India product API used by philips.co.in product pages (https://www.philips.co.in/prx/product/B2C/en_IN/CONSUMER/products/<CTN>.summary/specification/assets), robots.txt allows. Extractor: extractors/r4_philips.py. Probed ~600 code combinations (bases H1/H3/H4/H7/H8/H9/H11/HB3/HB4/H15/H16/HIR2 x ~40 suffixes, incl. DiamondVision DV*, LUM-prefixed).
Records: 6 new, all DiamondVision halogen (12258DVB1 H1, 12336DVB1 H3, 12342DVS2 H4, 12972DVB1 H7, 12360DVB1 H8, 12362DVB1 H11). Dropped: 2W HS1 moto lamps (12636*), 12342DVB1 (API says type H7 under an H4 code, contradictory), items Philips marks DELETED.
Not found: signal bulbs (W5W/P21W), Vision/PRB1 lines, any vehicle fitment (no India finder reachable without JS; fitment left empty). Everything else the API returned is already in research/philips.jsonl.
Human check: DiamondVision India availability.
