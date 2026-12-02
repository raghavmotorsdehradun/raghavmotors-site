# Review: filters (ZIP, Bosch, Uno Minda), 1,038 products

## What was wrong
1. **ZIP rows lost the information that tells them apart.** The ZIP catalogue description (for example "AIR FILTER BALENO DIESEL N/M", "CABIN FILTER OPTRA (PAPER TYPE)") carries fuel, construction and model/generation, but the site showed none of it. Result: 266 "ZIP Air Filter", 144 "ZIP Cabin Filter", 123 "ZIP Oil Filter" with no visible difference. Before the review 203 products sat in groups with identical title, specs and cars; after these specs 82 do (of which about 40 are rows with no car data at all).
2. **Two ZIP CNG filters are listed twice** (ZG-2022 = ZP-2022, ZG-2075 = ZP-2075): same description and cars, the dealer catalogue and the price list write a different letter prefix. Merged (ZG into ZP).
3. **Commercial / non-car rows** (34 dropped): Tata Ace, Mahindra Jeeto/Gio/Maxximo/Supro, Maruti Super Carry, Ashok Leyland Dost and Bada Dost, Mahindra Veero, Bolero pickup, and two Bosch rows that the Bosch chart lists only for a pickup and a tractor.
4. **Service / filter kits** showed a raw Python list ("['ZO-9152 ×1', ...]") and lost some quantities. Rewritten as readable text, with piece counts. The Ace kit (ZK-8000) keeps only the Indica fit.
5. **Oil filter caps** ZL-0402/0403/0404 were titled "Oil Cooler Cap" / "Oil Filter, Cap"; the catalogue says "OIL FILTER CAP". Retitled "ZIP Oil Filter Cap", engine Diesel.
6. **Bosch** rows were all "Bosch Oil/Fuel/Air/Cabin Filter" with no spec. The Bosch India catalogue lists each number with its type, so oil (element vs spin-on), fuel (element, spin-on, pipe filter, assembly, filter kit, petrol) and activated-carbon cabin filters now carry a type.

## Lines written (filters.jsonl, 523)
- 484 spec lines: engine 159 (Petrol, Diesel, CNG, combined), type 160 (PU, foam, plastic, plastic net, paper, oval, round, spin-on, element, coil, cloth...), version 228 (new/old model, Type n, BS6, generation, year, small/big hole, pipe count, bracket, sensor), size / engine_size 15, kit contents 8.
- 34 drops, 2 merges, 3 title fixes. No fits changed except ZK-8000.

## How the specs were derived (read this before approving)
- Source for ZIP is the maker's own catalogue and price list (zip-catalogue-2026-03, zip-pricelist-2026-03). ZIP publishes no web catalogue I could reach, so nothing could be cross-checked on the web.
- Engine is set only when the fuel word applies to the whole description (at the end, or both fuels named). A fuel word in the middle of a model list is not used.
- "N/M" is read as New Model and "O/M" as Old Model, "T-3" as Type 3 (standard trade abbreviations; ZIP does not spell them out). Lines containing these are marked confidence "medium". Descriptions with more than two such markers (long model lists) get no version.
- Bosch types come from the Bosch Automotive Filters India catalogue (boschaftermarket.com, application charts). Bosch air filters are all "Air Filter Element", so no spec was added for them.

## Could not verify / still look-alike (82 products)
- **No dimensions for ZIP air, oil or fuel filters**, and no Bosch or Uno Minda dimensions. Bosch publishes none in the catalogue; ZIP and Uno Minda web data was not reachable (Uno Minda brochure site is under maintenance).
- **Same description under two ZIP numbers** (genuine duplicates in the ZIP lists, or a difference ZIP does not write down; not merged, different maker numbers): ZA-4057/4073, ZA-4101/4125 (Santro), ZA-4702/4801, ZC-6002/6003, ZC-6303/6306, ZC-7055 vs ZC-7056C, ZO-1107/1108 (Altis petrol).
- **ZIP engine-code filters with no car** (ZA-4161 "2-C", ZA-4501 "CD-17", ZO-0701, ZO-1104, ZO-1135, ZO-1234, ZO-1301, ZO-1333): the catalogue names an engine, not a car.
- **Uno Minda pairs with the same car** (AF4099PM/AF4100PM i10, AF4210PM/AF4211PM Baleno, AF4044PM/AF4138PM Amaze, AF4060PU/AF4090PU Altroz, CF7010/7011, CF7014/7015, CF7020/7025, CF7030/7031, and CF7004/7004-P, CF7008/7008-P). The suffix letters (PU, PM, FO, EL, -P) are not decoded anywhere I could read. A retailer lists AF4099PM as Grand i10 while our data says i10; not changed (retailer only).
- **Bosch with no cars**: 19 Bosch rows (mostly Mercedes-Benz/BMW, and the cabin/air groups) have no model in our data although the Bosch chart names models (for example 1 457 433 043 = Mercedes-Benz C 180). Fits not edited, because chart text maps to models only by hand.
- **Bosch rows that also list trucks** in the HCV chart (for example 9 450 030 116, 9 451 037 404/405, F 002 H26 307/625): the car links look like a mix-up with commercial applications. Not changed; please have the car links of Bosch fuel filters re-derived.
- ZIP Desiccant Pouch (ZR-9996..9999) are refrigerant-drier pouches filed under Cabin Filters; the "Cabin Filter ZR-99xx" name in the price list looks wrong. Category should probably be AC parts.
- Dropping Tata Ace/Super Carry style rows is a judgement call (small goods vehicles); easy to reverse.
- ZK-8001 and ZK-8003 kits (TC EX, by-pass oil filters) have no cars or an Isuzu make only; they look like commercial-vehicle kits and were kept.

## Questions for the shop
1. Do you sell the ZIP numbers that are listed twice (for example ZO-1107 and ZO-1108)? If they are the same, which one should stay?
2. For Uno Minda pairs for the same car (i10, Baleno, Verna, Scorpio), does the box say which engine or year each fits?
3. Is it fine to hide small goods vehicles (Ace, Jeeto, Super Carry, Dost) from the site?
