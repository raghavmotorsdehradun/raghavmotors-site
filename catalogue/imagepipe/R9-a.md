# R9 lane A (brakes + suspension): notes

Files: imagepipe/sources-r9-a.jsonl (22 lines, 96 keys, no key twice), imagepipe/family-r9-a.yaml (4 families),
imagepipe/raw/{auto-koi,super-circle,tvs-girling}/r9_*.png (20 local crops; cache in cache/r9-a/).

## Coverage (lane A products: 1752)
| Brand (missing) | Exact | Family | Not covered |
|---|---|---|---|
| Auto Koi 1114 | 7 (6 steering rack ends KFTF11000, KFTF11003, KKIF13001, KKIF13006, KMGF13501, KREF9022; tie rod end KREF9021; 1000 px motrparts photos, cropped) | Tie Rod Ends 189 (KREF9021 photo; replaces the 213 px library photo) | ~918: Bushes, Mounts, Control Arms, Ball Joints, Stabiliser Links, Steering Parts, Struts, Suspension Kits, Springs, Other (no large photo found anywhere) |
| TVS Girling 349 | 79 by product type (Brakes India photos: booster+master cylinder 53, clutch slave cylinder 9, wheel speed sensor 3, ABS/EHCU unit 4; tvsgirling.com caliper hardware kit for Sliding Pin Kit + Carrier Kit 10) | Brake Discs 5 (tvsgirling.com Elite rotor) | ~265: pads/pad kits/combo kits (only pad-box group shots exist), calipers, wheel cylinders, hoses, clutch master cyl., valves, springs, clips, sliding pins, kits |
| Super Circle 270 | 4 (S4254, C2330SP pads with SC marks; BA438, BP543 shoes; motrparts.com 1000 px) | Brake Pads 190 (Super Circle Auto Ltd brochure photo), Brake Shoes 76 (BA438 photo) | 0 |
| Gabriel 19 | 6 (AM-BJ361036P, AM-G115042K, -044K, -046K, -047K, AM-SL359028S; gabrielaftermarket.com 1500 px) | - | 13: AM-G115043K (site photo shows 2 bushes, our data says tie rod/rack end/arm kit: mismatch, not linked), AM-G115045K, AM-BJ361046S, AM-CA357013P, other stab links, tie rod ends: no photo on the site (item image = placeholder) |

## Hosts and checks
| Host | robots.txt | Terms | Used |
|---|---|---|---|
| autokoi.com | none (404) | no terms page found | WP media library (190 items) and 96-page catalogue PDF checked: product photos are 356x237 canvas / ~100-150 px in PDF; nothing >= 300 px. Not used. |
| motrparts.com (www) | allows /shop, /wp-content; sitemap read | owners agreed by phone (brief) | 11 photos. Every image carries a "Motrparts" logo bottom-right: removed by cropping (logo sits outside the product). Second images (jpg 400 px) have a diagonal watermark: not used. |
| brakesindia.com | `Disallow:` empty (all allowed) | only a privacy policy page; no copying terms found (maker of TVS Girling) | 4 photos (1000x1000 PNG, product only) |
| tvsgirling.com | Allow / | /disclaimer/: copying/reuse of site graphics on other sites needs the company's written consent. Earlier rounds used this site; flagged. | Brake disc family + caliper hardware kit (2 images). Lead decides; drop these two if consent matters. |
| gabrielaftermarket.com | Allow / | terms page is a JS shell, no readable text | 6 official item photos (maker's own site) |
| exhibitorsearch.messefrankfurt.com | n/a (trade-fair document download of Super Circle Auto Ltd brochure) | public exhibitor documents | 1 pad photo (578x480 embedded) |
| mechdeals.com | disallows /api/ only | not read in full | sitemap has no Auto Koi/TVS/SC items; Gabriel items only have a placeholder logo. Not used. |
| carhatke.com | normal | n/a | sitemap is sun-shades/accessories: no items for these brands. Not used. |
| supercircle.in | n/a | n/a | the domain is an empty hosting page. |
| moglix.com | not fetched | big retailer, assumed to forbid reuse | Not used. |

## Doubts
- Motrparts Auto Koi / Super Circle photos show real items of the right part number per the listing, but no brand label is visible on the Auto Koi parts and the SC shoes. Rack end photos are one car-specific shape each (exact keys only).
- TVS Girling Brakes India photos are unbranded images of the maker's parts; booster photo is a generic assembly, many of the 53 keys are for different cars.
- Rejected: motrparts Auto Koi line drawings (KKIF13000/13005, KGMF8031), KMGF13500 (photo looks like a stabiliser link, not a tie rod end set), TVS pad boxes ("TVS Apache" sub-brand packs, group shots), TVS caliper/drum renders (CG).
- Brakes India clutch master cylinder photo (plastic type) not linked: most of the 15 products are cast-iron/pickup types.
