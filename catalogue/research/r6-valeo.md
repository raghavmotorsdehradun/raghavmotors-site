# r6 Valeo Service India (starters, alternators, AC / cooling parts)
Source: official Valeo Service India catalogues (https://www.valeoservice.in/en-in/catalogs -> FlippingBook on valeoservice.cld.bz), same method as the earlier Valeo work.
- VS India Electrical Catalogue 2025 (https://valeoservice.cld.bz/VS-India-Electrical-Catalogue-RGB-cdr/): PC alternator and PC starter cross-reference tables. Taken: rows with a Valeo complete-unit number (ASSEMBLY column), OES references, voltage, amps (alternator) or kW (starter), engine code, technical reference, fitment text. 40 alternators + 36 starters (74 after harness dedupe/merge with same key).
- VS India Thermal Catalogue 2024-25 (https://valeoservice.cld.bz/VS-India-Thermal-Catalogue-Revised/): blower motor 2, AC compressor 10, condenser 14, condenser fan 1, evaporator 14, radiator fan 2. Bus, universal, Force Motors and Hitachi rows dropped. Mostly European premium models (Audi, BMW, Mercedes, VW group) plus Renault/Nissan, Toyota, Datsun, Honda, Mahindra, Maruti, Chevrolet.
- 119 records, 110 with structured fitment. Extractor: extractors/r6_valeo.py (`fetch` then `build`); raw layers cached under inputs/r6/valeo/ (gitignored).
Method notes / caveats
- Read from the per-page SVG vector layers (positioned text), reusing the helper extractors/web_valeo_svgtext.py (needs fonttools + brotli).
- In multi-make header rows ("Hyundai / Kia", "Fiat / Tata", "Skoda / Volkswagen"...) each model is tied to its make through a small model->make table in the extractor; models not in the table are left out of structured fitment and stay in fitment_raw (notes say so). Model spellings are as printed (e.g. "Fludic", "Caiz" typos in the catalogue).
- Alternator/starter rows where the ASSEMBLY column is "-" (spare-part-only rows) were skipped. Extra assembly numbers printed on continuation lines of a row (variants) were not taken.
- Pages 15-20 of the electrical book (alternator/starter spare parts, HD, i-Stars) were not fetched (403 on the signed URL after expiry; not needed). Spare parts pages are not complete products.
- No photos: the books carry no product photos usable as separate images. image_urls empty.
Not obtainable
- Valeo passenger clutch: PC clutch leaflet and 2020 clutch catalogue are 404/deleted on cld.bz; clutch finder is robots-disallowed. Only HD/agri clutch books exist for India (out of scope).
- Radiators, water pumps, thermostats, cooling hoses are not in the Valeo India thermal book.
- Uno Minda (unomindakart.com): no clutch/radiator/pump/cable/body parts; `starter-assembly` listing returns 0 products.
- Mahle Aftermarket media centre: only European workshop brochures (damage guides, turbo-check, flyers), no India part lists or application tables. Its web catalogue is a TecAlliance JS app (not scraped). Subros (subros.com) and Remsons (remsons.com) are OEM supplier sites without part numbers; Bosch India aftermarket (boschaftermarket.com/in, bosch.in/aftermarket) returns 404; Gates, Denso, ZF, Talbros, Schaeffler/LuK, Exedy return 403/406/unreachable (not bypassed); Delphi site is global marketing only.
Competitor retailer sites were not used.
