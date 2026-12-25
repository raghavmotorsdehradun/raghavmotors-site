/**
 * Title and description of a product page, built only from what the data holds: name, brand, part
 * type (subcategory), key spec ("55 Ah", "20W-50"), side or pack options, part number, the cars it is
 * listed for. No prices, nothing about where parts come from. The H1 stays the clean product name.
 *
 * Titles: the name leads, then the main car when there is room ("Bosch Front Brake Discs for Hyundai Creta,
 * F 002 H26 014-8F8"), because people search by car. The part number goes last (it tells same-name parts
 * apart); a part with none gets its first car, or its options' numbers, or a spec the name lacks. Belts use the
 * number the way people type it (6PK1750). The layout adds " | Raghav Motors" when the result is short enough.
 * Descriptions: one real sentence group, at most 158 characters (what search shows): what it is, brand,
 * key spec, cars, then the call to action. Optional bits drop in a fixed order when space runs out, so
 * the ending always stays.
 */
import type { ProductDetail } from '../data/types';
import { GENERAL_FIT, carFullName, fitSummary } from '../format';
import { specRows } from '../specs';

const MAX_DESC = 158;
const MAX_TITLE = 65;
const MAX_CARS = 12;
const has = (hay: string, needle: string) => hay.toLowerCase().includes(needle.toLowerCase());
/** Same, ignoring spaces: "40 Ah" is in "Battery 40Ah". */
const hasLoose = (hay: string, needle: string) => has(hay.replace(/\s+/g, ''), needle.replace(/\s+/g, ''));

/** The part numbers of a part sold in sides or pack sizes (it has no single number); first two. */
export function optionPartNumbers(p: ProductDetail): string[] {
  return !p.partNumber ? [...new Set((p.options?.values ?? []).map((v) => v.partNumber).filter((x): x is string => !!x))].slice(0, 2) : [];
}

/** "for Hyundai Creta": the first listed car whose title still fits; the comma keeps it apart from the number. */
function titleWithCar(p: ProductDetail, name: string): string | null {
  if (!p.partNumber || p.isUniversal || has(name, ' for ') || has(name, p.partNumber)) return null;
  const f = p.fitments.find((x) => x.model);
  if (!f?.model || has(name, f.model)) return null;
  // a bulb or wiper listed for a long row of cars is not "for" the first of them
  if (new Set(p.fitments.map((x) => `${x.make} ${x.model}`)).size > MAX_CARS) return null;
  const car = carFullName(f.make, f.model);
  const [part, ...rest] = name.split(/, /); // "Gabriel Rear Brake Pads for Audi Q3, With shim, AM-BP363277R"
  return [car, car.replace(/^Maruti Suzuki /, 'Maruti ')].map((c) => [`${part} for ${c}`, ...rest, p.partNumber].join(', ')).find((t) => t.length <= MAX_TITLE) ?? null;
}

/** "Optibelt Ribbed Belt, 6 ribs, 1750 mm" + "6 PK 1750" -> "Optibelt 6PK1750 ribbed belt, 6 ribs, 1750 mm". */
function beltTitle(p: ProductDetail): string | null {
  const m = /^(.+?) Ribbed Belt(,.*)?$/i.exec(p.name);
  return m && p.partNumber && /^\d+ ?PK ?\d+$/i.test(p.partNumber) ? `${m[1]} ${p.partNumber.replace(/\s+/g, '')} ribbed belt${m[2] ?? ''}` : null;
}

export function productTitle(p: ProductDetail, shopName: string): string {
  const belt = beltTitle(p);
  if (belt) return belt;
  const optionPns = optionPartNumbers(p);
  const firstCar = !p.partNumber && !p.isUniversal ? p.fitments.find((f) => f.model) : undefined;
  let core: string;
  if (p.partNumber && !has(p.name, p.partNumber)) core = `${p.name} ${p.partNumber}`;
  else {
    core = [p.name, firstCar ? `for ${carFullName(firstCar.make, firstCar.model)}` : '', optionPns.join(' / ')].filter(Boolean).join(' ');
    if (!p.partNumber && !firstCar && !optionPns.length) {
      // Nothing yet tells it apart from a part with the same name: add a spec the name lacks, else "general fit".
      const spec = specRows(p.specs).find((r) => r.value.length <= 14 && !has(p.name, r.value) && ['api', 'size', 'position', 'capacity', 'type', 'grade'].includes(r.key));
      const extra = spec ? spec.value : p.isUniversal ? 'general fit' : '';
      if (extra && core.length + extra.length + 3 + shopName.length + 3 <= 65) core = `${core}, ${extra}`;
    }
  }
  // A short title that lacks the brand gets it in front (titles stay under about 65 characters with the shop name).
  const branded = p.brand && !has(p.name, p.brand) && p.brand.length + core.length < 46;
  return titleWithCar(p, branded ? `${p.brand} ${p.name}` : p.name) ?? (branded ? `${p.brand} ${core}` : core);
}

export interface ProductMeta {
  /** For the meta description: ends with the call to action, 158 characters at most. */
  description: string;
  /** The same facts without the call to action, for Product JSON-LD when the product has no description of its own. */
  summary: string;
}

export function productMeta(p: ProductDetail, shopName: string): ProductMeta {
  const optionPns = optionPartNumbers(p);
  const fits = p.isUniversal ? GENERAL_FIT : fitSummary(p.fitments, { show: 3 });
  const named = p.brand && !has(p.name, p.brand) ? `${p.brand} ${p.name}` : p.name;
  const pn = p.partNumber && !has(p.name, p.partNumber) ? `part no. ${p.partNumber}` : optionPns.length ? `part no. ${optionPns.join(' / ')}` : '';
  // Only specs that read well without a label ("55 Ah", "20W-50", "55 W", "H4"); sizes and positions stay on the page.
  const SELF_EXPLAINING = ['capacity', 'viscosity', 'power', 'bulb_type'];
  const specNew = specRows(p.specs).filter((r) => SELF_EXPLAINING.includes(r.key) && r.value.length <= 16 && !hasLoose(p.name, r.value)).slice(0, 2).map((r) => r.value).join(', ');
  // "Brake Pads by Bosch, 55 Ah": the part type and maker, unless the name already says the type.
  const typeWord = p.category.name.toLowerCase().replace(/ies$/, 'y').replace(/s$/, '');
  const kind = has(p.name, typeWord) ? '' : p.category.name;
  const makerLine = [kind && p.brand ? `${kind} by ${p.brand}` : kind, specNew].filter(Boolean).join(', ');
  const fitLine = fits ? (p.isUniversal ? fits : `Fits ${fits}`) : '';
  // Longest to shortest; the shop name and town go first when space is short.
  const ctas = [`Get the price on WhatsApp or call ${shopName}, Dehradun.`, `Get the price on WhatsApp or call ${shopName}.`, 'Get the price on WhatsApp or call.'];

  // Most to least important; the first that fits wins. The head (name and part number) always stays.
  const head = [named, pn].filter(Boolean).join(', ');
  const make = (bits: string[], cta: string) => [head + '.', ...bits.filter(Boolean).map((b) => b + '.'), cta].join(' ');
  const tries: string[][] = [[makerLine, fitLine], [specNew, fitLine], [fitLine], [makerLine], []];
  let description = '';
  search: for (const bits of tries) {
    for (const cta of ctas) {
      const d = make(bits, cta);
      if (d.length <= MAX_DESC) { description = d; break search; }
    }
  }
  if (!description) description = make([], ctas[2]!); // a very long name: clipped by the layout
  const summary = [head, ...[makerLine, fitLine].filter(Boolean)].join('. ') + '.';
  return { description, summary };
}
