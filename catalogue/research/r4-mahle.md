# Mahle filters (r4)
- Source: MAHLE ANAND Filter Systems E-catalogue (official, Anand Group site, 2017): https://www.anandgroupindia.com/wp-content/uploads/2017/10/MAFS-E-Catalogue.pdf (12 pp; robots.txt allows). Rows: Purolator number, MAHLE old number, MAHLE sales name, segment, filter type, OEM, model.
- Pulled passenger-vehicle (PV) rows only (2W/3W dropped): 238 records (all new; we held no Mahle): 95 air (LX), 61 oil (OC/OX), 43 fuel (KL/KC/KS), 40 cabin (LA). part_number = MAHLE sales name (e.g. "LX 3862"); alt_part_numbers = Purolator number (e.g. 2252ELI99) and MAHLE old number. Fitment is make + model as printed, no years (the catalogue has none).
- Extractor: extractors/r4_mahle.py (pdfplumber tables). PDF kept in inputs/r4/mahle/.
- Not used: the TecAlliance web catalogue (JS app, licensed data); the mahle-aftermarket.com/ap media-centre flyers have no India application lists.
- Check: the catalogue is from 2017, so some articles may be superseded and newer cars are mostly absent. Model names include engine/fuel variants as printed (e.g. "Swift Diesel"). Some entries are old models (Premier, Hindustan Motors, Daewoo). No images, no specs (dimensions not printed).
