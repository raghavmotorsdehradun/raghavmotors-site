# Amaron (batteries)
- Official: https://www.amaron.com (Amara Raja, Drupal). robots.txt allows normal pages (disallows `/admin`, `/search`, user paths, ...). Finder: https://www.amaron.com/passenger-vehicles (and `/choose-your-battery`).
- How the finder works (reproduced by the extractor): Drupal AJAX form `batteries_info`. POST to `/passenger-vehicles?ajax_form=1&_wrapper_format=drupal_ajax` with `select-vehicle=5618` (Passengers), `vehicle-make=<id>` and `_triggering_element_name=vehicle-make` returns the model options (JSON `insert` command on `#edit-model`); then `model=<id>` returns fuel options; then `fuel=<id>` with `op=Find Now` returns an HTML comparison table of suitable batteries (series Pro / Flo / Go / Hi Life / Black / Fresh, item code `AAM-FL-00040B20L`, model `40B20L`, dimensions, voltage, Ah, CCA, warranty total/free/pro-rata, terminal layout, image on `amaron-prod-images.s3.ap-south-1.amazonaws.com`). The table also lists base price/discount/rebate: NOT captured.
- Images: the finder serves a small 165x100 thumbnail `https://amaron-prod-images.s3.ap-south-1.amazonaws.com/styles/product_compare_img_165x100/s3/product-front-image/<file>` (works without the `itok` token; the un-styled original path returns an XML error, so it is not public). Stored as-is: too small for the site (needs the larger style URL from the product page `/product/<slug>/<id>/view`, not yet captured) or the shop's own photos. Some Black-series products only have a placeholder.
- Run state: ~3.5 s per vehicle query; cut off by the time box (cache `cache/groupb/amaron_finder.json`, resumable the same way as Exide). Coverage: see report. Records: 45 (one per battery item code, fitment aggregated across all finder hits).
- Extractor: `extractors/web_groupb_amaron.py`.

All fetches used a generic UA (`Mozilla/5.0 (compatible; catalogue-bot)`), at most 1 request/second per host, cached under `catalogue/cache/groupb/`. No prices were captured.

## Coverage at hand-off
Finder lookups completed: 365 vehicle/fuel combinations (Maruti Suzuki and Hyundai fully, Tata mostly, Mahindra partial); 45 battery codes, 40 with a (small) image. Honda, Toyota, Kia, Renault, Nissan, Ford, VW, Skoda, MG still to crawl (resume command above).

## Round 2 update
Crawl completed for Maruti, Hyundai, Tata, Mahindra, Honda, Toyota, Kia, Renault, Nissan, Ford, VW, Skoda, MG, Jeep, Chevrolet, Fiat (636 lookups). 53 battery codes; 46 now carry the larger 450x350 `product_detail_img_450x350` front image from the product page (itok removed, still serves); 7 keep the thumbnail or have none (placeholder).
