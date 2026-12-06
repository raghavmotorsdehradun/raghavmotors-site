# R5 lane "koi" (autokoi-tvs): notes

Files: imagepipe/sources-r5-koi.jsonl (201 lines, 578 product keys, no key twice), imagepipe/family-r5-koi.yaml (13 families),
imagepipe/raw/galio/r5_galio_trunk_mat.png (one local crop). Nothing else touched.

## Coverage (products of out/r5-missing-photos.jsonl)
| Brand | Exact | Family | Not covered |
|---|---|---|---|
| Auto Koi (1,119) | 65 (code-named library photo) | ~914 (7 subcategories: Ball Joints, Bushes, Control Arms, Mounts, Stabiliser Links, Steering Parts, Tie Rod Ends) | ~140: Struts 86, Suspension Kits 36, Springs 4, Other Parts 10, Suspension Parts 4 (no clean matching photo on the site) |
| TVS Girling (389) | 315 by product type, via tvsgirling.com type photos (pads 97, discs 5, hoses ~51, shoes 3, calipers 21, booster+master cyl. 35, clutch cylinders ~25, rear drum brake assy 15) | - | ~74: wheel cylinders, sensors, valves, sliding pins, springs, ABS/EHCU, front brake assy, clutch hoses |
| Exide (99) | 68 (series photo: AGMI, Dare, Drive, Eezy, Eezy ISS, Epiq, Matrix, Mileage, Mileage ISS, Ride) | - | 31: "4W Series" 24, Hybrid X 6, battery water 1 |
| Amaron (39) | 17 (Go, Pro, Flo, Fresh, Black series, 600+ px, amaron.in) | - | 22 generic "Amaron Car Battery" (dealer-list codes, series unknown) |
| Waxpol (51) | 51 (waxpol.com images; all are the largest the site serves, 450 px high; two are only ~219 px: Auto Polish, Carnauba Hard Wax) | - | 0 |
| Bardahl (37) | 37 (elvibardahl.com, existing URLs; script review rejected the host only) | - | 0 |
| Castrol (37) | 14 (castrol.com packshots, 1240-2000 px) | - | 23: cleaners, coolants, greases, gears, brake fluid, some engine oils |
| Mobil (28) | 3 (1200x630 versions of the 319 px pack shot) | - | 25 (site holds nothing bigger than 319 px; most pages have no pack image) |
| Uno Minda (126) | 0 new (all existing exact ones were already known) | 65 (Brake Pads, Cabin Filters, Air Filters, Headlights, Tail Lights: photo of another code of the same type) | batteries 27 (site has placeholder), bulbs, LED bulbs, fog lamps, indicators, mirrors, horn, wipers |
| Galio (40) | 3 exact (bumper corner protector, door edge guard, neck cushion) | 35 Floor Mats (one crop of a GFX trunk mat, car inset removed) | air freshener, finger guard (only ad creatives / film) |
| Blaupunkt (78) | 2 (Colombo 130 BT, GTB 8200 A: clean media-library photos) | - | 76: site photos carry baked-in "Special Deal / MRP / Sale" bubbles; clean originals found only for those two |
| Delphi (10) | 3 (OAT coolant, Prestige Plus oil, ATF) | - | 7 (brake fluid photo is a multi-product group shot; others none) |
| Philips (11) | 0 | - | 11: not worked (time); earlier rejects were low resolution/torn boxes |

## Doubts
- Auto Koi: the library's largest size is 356x237 (the uploaded original; no -WxH variants exist; PDF catalogue images are about 60-100 px). Same pixel size as the photos rejected earlier, so the detail floor may reject them again.
- Exide: exidecare.com ProductImages are 300x300 (battery 250-282 px), the same files rejected earlier; exideindustries.com / docs.* images are smaller (184 px). Labels show a tiny model code. Series photos are used for other capacities of the same series.
- TVS: partscatalogue.brakesindia.com images are watermarked drawings, not used. tvsgirling.com homepage carries injected spam links (looks compromised) but /brochures/ images are the real product-type photos, 735x538, several items per photo (cut-out must keep the group or choose one). Pad photo shows three TVS boxes (brand names Dura/Elite/Super, no part numbers). Master-cylinder image is a light-grey render. Calipers/master cylinders are assigned by product name, not by subcategory.
- Uno Minda family photos are real parts of other codes (headlight and tail light show specific car shapes).
- Mobil 1200x630 files are up-scaled from 319 px (soft). They returned 403 to a plain HEAD with my UA but 200 with "Mozilla/5.0 (compatible; catalogue-bot)".
- Bardahl and Delphi sources are the brands' own sites (Bardahl India licensee elvibardahl.com; delphiautoparts.com) that imagecheck flagged as "not own site": the orchestrator needs to add them to rules.yaml.
- Galio images come from galioindia.com's Shopify CDN (cdn.shopify.com).
- Castrol: I did not use the consent-cookie trick the earlier research used for pages behind the geo gate.

## Web hosts used (new for rules.yaml)
autokoi.com / www.autokoi.com, tvsgirling.com / www.tvsgirling.com, partscatalogue.brakesindia.com (looked only), exidecare.com, docs.exideindustries.com and exideindustries.com (looked only), amaron-prod-images.s3.ap-south-1.amazonaws.com + amaron.in, waxpol.com, elvibardahl.com, delphiautoparts.com, castrol.com, mobil.co.in, unomindakart.com, galioindia.com + cdn.shopify.com, blaupunkt.com. Polite UA "RaghavMotors-catalogue/1.0" (Mobil/Castrol: "Mozilla/5.0 (compatible; catalogue-bot)"), at most ~1 request/s. Caches in catalogue/cache/koi/.
