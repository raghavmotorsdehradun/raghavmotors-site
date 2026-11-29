# NGK (NGK Spark Plugs India / NTK)
Research date 2026-11-29. Output: `research/ngk.jsonl` (51 spark plug records). Extractor: `extractors/web_groupa_ngk.py`.

## Official sites
- India: https://www.ngkntk.in/ (WordPress). Product pages: /ngk-spark-plugs/, /ngk-iridium-spark-plugs/, /ngk-g-power-spark-plugs/, /ngk-high-ignitability-spark-plugs/, /ngk-conventional-spark-plugs/, /ngk-glow-plugs/, /ngk-ignition-coils/; part finder disclaimer page /part-finder-disclaimer/. Global: https://www.ngk.com (returns 405 to curl, not used).
- robots.txt: only /wp-admin/ disallowed; sitemap https://www.ngkntk.in/sitemap.xml.
- On 2026-11-29 every product page showed "Emergency Maintenance Notice, website unavailable" but the PDFs under /wp-content/uploads still downloaded. Retry the HTML pages later (series descriptions, product photos).

## PDFs (application charts, India market)
`https://www.ngkntk.in/wp-content/uploads/2020/02/` : `4-Wheeler-Application-Chart-Iridium-Plugs.pdf`, `...-G-Power.pdf`, `...-High-Ignitability.pdf`, `...-Conventional-Plug.pdf` (downloaded to inputs/web/groupa/ngk/); also 2-3 wheeler charts, `Glow-Plug-Application-Chart.pdf`, `Ignition-Coil-Application-Chart.pdf` (2020/02) and `Oxygen-Sensor-Application-Chart-1-2_organized.pdf` (2020/05). No prices.

## Quality
Charts list a model group then the recommended plug code (e.g. BKR6E, LKR7E, KR6A-10, LFR6C-11, IZFR6K-13, LKR7BIX-P) by OEM (Maruti, Hyundai, Tata, GM, Honda, Toyota, Nissan/Datsun...). One record per (series, plug code) with makes/models in fitment_raw (merged). Series: Conventional, G-Power (platinum), High Ignitability, Iridium IX. Which of the Iridium plugs the shop calls "Laser Iridium" is not stated in the charts (Laser Iridium is a separate NGK line: needs the product page). Charts are dated Feb 2020, so models newer than ~2019 may be missing. No images.

## Later
Parse glow plug / ignition coil charts; product pages for photos and thread/gap/heat range; part finder at ngkntk.in (JS, not examined).
