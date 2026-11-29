# Osram (ams OSRAM, automotive aftermarket)
Research date 2026-11-29. Output: `research/osram.jsonl` (103 records). Extractor: `extractors/web_groupa_osram.py` (cache in cache/groupa/osram/).

## Official sites
- https://www.osram.in/cb/ is only a corporate stub for India (links to ams-osram.com and osram.com/am). Automotive aftermarket: https://www.osram.com/am/ ; catalogue (eCat): https://www.osram.com/ecat/... e.g. https://www.osram.com/ecat/Car%20lighting-Automotive/com/en/GPS01_1056947/ . A few families exist with an `in/en` locale (e.g. NIGHT BREAKER UNLIMITED .../in/en/GPS01_1090035/).
- osram.com/robots.txt returns 404 (no rules). No blocking seen.

## What is published
Family pages are server rendered with a table of all variants: order number (e.g. 64193), ECE category (H4), power input, base (P43t), diameter, nominal wattage. Product detail pages `.../GPS01_<family>/ZMP_<id>/` (about 180 KB) carry photos and specs (not crawled). Datasheet PDFs: `https://www.osram.com/appsj/pdc/pdf.do?cid=GPS01_<family>&vid=PP_EUROPE_Europe_eCat&lid=EN&mpid=ZMP_<id>`.
The catalogue's own search/listing runs through a client-side search service with a key embedded in the page; I did NOT call it (blocked by the harness as unauthorised use). Families were reached through links on server-rendered pages instead.

## Coverage
Parsed families: ORIGINAL LINE, ULTRA LIFE, NIGHT BREAKER SILVER/UNLIMITED/220, COOL BLUE INTENSE/BOOST (halogen), signal lamp families (W5W, P21W...). No table parsed for: NIGHT BREAKER LASER, SUPER BRIGHT PREMIUM, LEDriving (HL EASY/BRIGHT/INTENSE NXT/XTR), ORIGINAL (festoon), MINIWATT, glass-wedge: their page layout differs (needs a second regex). This is the EU eCat: which of these are sold in India is not stated; check with the shop (the user list says Osram bulbs and LEDs).
No prices on the site. `image_urls` empty (photos on ZMP pages).

## To pull the full range later
Fetch each ZMP product page from the family page links (about 30 per family) for photos and extra specs (lumen, colour temperature, life); add parsers for LED families; consider the eCat's per-vehicle "lamp replacement guide" (Services > Lamp Replacement Guide) for fitment.

## Round 2 update
117 records. Added 14 from product pages (`ZMP_`): LEDriving HL EASY (H1, H7/H18, GEN 2 H4/H19, H7/H18, H15), HL BRIGHT (H1, HB3, HB4), HL INTENSE NXT (H4, H7), EASY XEN D1S, EASY FREE H7, and NIGHT BREAKER LASER H4/H7 (64193NL, 64210NL). Family pages for LEDriving XTR, SUPER BRIGHT PREMIUM, ORIGINAL MINIWATT and glass-wedge lamps are not served (404) and ORIGINAL festoon gave no product links, so they remain missing; the Laser family page also returns 404 (only two product pages known from search). India availability is UNCONFIRMED for everything (EU eCat); Osram's own text says many LEDriving retrofit lamps are not ECE approved for road use.
