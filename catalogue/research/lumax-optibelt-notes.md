# Optibelt notes (file name requested as lumax-optibelt-notes)

No 'Lumax' product was identified for this group: Optibelt is covered in optibelt.md (same content). If 'Lumax' was meant (Lumax Auto Technologies), it is an OEM lamp/gear shift supplier with no belt line, to be confirmed with the owner's brother.

# Optibelt
- Official site: https://web.optibelt.com (www.optibelt.com redirects here; old `/fileadmin/pdf/kataloge/*.pdf` catalogue URLs now return the home page). India page: https://web.optibelt.com/en-in/ (generic). robots.txt: only the sitemap line. Sitemap: `sitemap_en_EN_1.xml` (375 URLs).
- Product catalogue: `/en/all-products/{v-belts,ribbed-belts,timing-belts,...}`; passenger car families are **RBK** (ribbed belts for passenger cars) and **ZRK** (timing belts for passenger cars). Each family page has a "Configure your product" selector with the full list of belt designations (profile, ribs x length in mm, or ZRK number). The extractor reads those lists.
- Also: vehicle assignment via `https://tools.optibelt.com/produktfinder/?lang=en` (separate tool, not scraped) and "Optibelt automotive tools".
- Images: only a generic family photo (`https://mediaplus3.optibelt.com/asset/picture/optibelt-rbk-keilrippenriemen.jpg`, `optibelt-zrk-zahnriemen-kfz.jpg`), not per-article.
- Records: 1149 in `optibelt.jsonl` (744 RBK PK + 50 EPK + 24 DPK + 3 PJ + 328 ZRK designations). No fitment: Indian car application must come from the "Optibelt India automotive catalogue 2026" that the shop already holds (recommended next step: extract that PDF with an `extractors/optibelt_india_pdf.py`; this web list is only used to validate designations).
- Extractor: `extractors/web_groupb_optibelt.py`. Note the designation `3 PK 515` is the belt's printed size designation, which doubles as its article designation in shops.

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.
