# Servo (Indian Oil)
- Official site: https://iocl.com/automotive-lubricating-oils (list of product data sheets). PDS PDFs at `https://iocl.com/downloads/lubes/<name>.pdf`. robots.txt allows everything.
- Content: one PDS per product with grades available, typical characteristics (viscosity, flash point, TBN), performance standards (API), approvals and application. No packshots, part numbers or pack sizes on the site; the PDS are plain technical sheets.
- Passenger car list on the page ("Passenger Car Motor Oils"): Greenmile, Futura Synth 5W-50, Hyundai Servo Premium / Engine Oil, Lancer, Maruti Genuine Oil, Super MG (5W-30 to 20W-50), Superior XEE, Superior, XEE SJ, XEE SL (5W-20 10W-40), Synth SJ 5W-40. Several PDS are old (2007/2013) and the grades printed there (API SF/SG/SJ) may not be the current Servo car lineup (e.g. Servo Futura / Servo Prime packs seen in the market are not on this page). The Greenmile PDS has no extractable text (image PDF): low confidence record.
- Downloaded PDS PDFs saved in `inputs/web/groupb/servo_*.pdf`.
- Records: 12 in `servo.jsonl`. Extractor: `extractors/web_groupb_servo.py`.
- Weak: no images, no pack sizes. Servo's consumer pack photos would have to come from the shop's own photos or Indian Oil's marketing pages (not located).

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.
