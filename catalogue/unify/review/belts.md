# Belts & Pulleys review (Optibelt)

Worksheet: 1147 products = 820 ribbed/drive belts (RBK) + 327 timing belts (ZRK). No pulleys or tensioners in this family. No duplicate keys. Corrections written: 0.

## Timing belts (ZRK, 327 products): could not be filled
All 327 share the title "Optibelt Timing Belt" and carry no spec, so on the site they differ only by part number. I tried to get teeth, width and car fitment from the maker and could not:
- Optibelt web catalogue, ZRK family page https://web.optibelt.com/en-ro/timing-belts-rubber/optibelt-zrk-419257935486 : lists 356 ZRK article numbers (1002 to 1834) with only "Profile: ZRK" and "Timing Belt for passenger cars". No teeth, width or vehicle data per article (checked the page, its JSON-LD and the per-article URLs ?article_number=ZRK+1002&profile=ZRK).
- Optibelt AT compact catalogue (https://www.optibelt.com/fileadmin/pdf/kataloge/Optibelt-AT-compact-catalogue.pdf), ZRK page 12: "Sections and dimensions on request." No table.
- The Optibelt "Car Power Reference Catalogue" (vehicle allocation) is a downloadable PDF, but the file is blocked to automated download from here (the server returns an HTML page instead of the PDF), and its link is not in the page text.
- The ZRK number has no documented decoding scheme (it is a sequential article number, unlike "4 PK 875"), so teeth and width cannot be derived from it.
- Retailer pages (RS, Autodoc, etc.) may show teeth/width, but the brief says retailers are not allowed as the only proof, so nothing was entered.

Result: no teeth, width or fits added; nothing guessed. The look-alike problem for ZRK stays open.

Options for the shop / project lead:
1. Download the Car Power Reference Catalogue PDF manually from https://www.optibelt.com/us/divisions/automotive-technology/car-power/reference-catalogue/ (11 MB) and give it to a reviewer; it allocates ZRK numbers to vehicles. Then fits for Indian-market cars can be added.
2. Ask Optibelt (sales.automotive at optibelt.com) for the ZRK data sheet (teeth, width, vehicle allocation, TecDoc).
3. Until then, consider hiding the 327 bare ZRK listings from the main grid, or showing them only in search by part number, since a card titled "Optibelt Timing Belt" with no spec tells the customer nothing. Only a car-fitment list can make them useful.

## Fan and drive belts (RBK, 820 products): checked, no errors found
- Compared every product's site specs to the maker designation in its source name (ribs, profile, effective length). All 820 consistent; 0 mismatches. Profile counts: PK 743, EPK 50, DPK 24, PJ 3.
- Format "n PK length" = n ribs, PK profile, effective length in mm, which matches Optibelt's RBK naming, e.g. 10 PK 2145 = 10 ribs, 2145 mm.
- EPK and DPK are real Optibelt profiles (EPK elastic ribbed belt, DPK double-sided ribbed belt). I could not find Optibelt text defining them in the pages I could read, so I left the profile values as is. A DPK (double-sided) belt is a different part from a PK of the same length; the profile spec already shows this.
- Titles are unique (title_shared_by = 1), so no look-alikes in this group.
- None have car links (fits empty). Not added: no maker allocation data was available.

## Not verified
- The fan belt lengths against the maker's own length table (no PDF reachable). Only internal consistency with the source name was checked.
- Whether the 3 PJ belts are cars (PJ is a small-section belt; may be industrial). Left unchanged.

## Questions for the shop
- Do you stock or sell Optibelt ZRK belts mostly by customer's car? If so, the reference catalogue is the key data to obtain.
