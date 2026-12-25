/**
 * "Same part, other brands" (product page): when may one part be called the same as another?
 * Only on proof, never on "same type, shares a car" (that put right-terminal batteries under a left-terminal one
 * and front pads under rear pads; review of 25 Dec 2026). Proof is:
 *  - filters: both list the same car-maker (OE) number;
 *  - bulbs: same bulb type, wattage and kind (halogen or HID), and the same base where it is given; LED: same type;
 *  - batteries: same Ah, polarity and technology, a car in common when both list cars, and the same case size within 5 mm.
 * Everything else shows no such list; those parts are still under "Related parts", which claims nothing.
 */
export interface SamePartInput {
  name: string;
  partNumber: string | null;
  /** Car-maker numbers the part replaces. */
  oeNumbers: readonly string[];
  /** Subcategory name. */
  type: string;
  specs: Readonly<Record<string, unknown>>;
  /** Ids of the car models it is listed for. */
  models: ReadonlySet<number | string>;
}

const FILTERS = new Set(['Air Filters', 'Cabin Filters', 'Oil Filters', 'Fuel Filters']);
export const SAME_PART_TYPES: ReadonlySet<string> = new Set([...FILTERS, 'Bulbs', 'LED Bulbs', 'Car Batteries']);

const text = (p: SamePartInput) => `${p.name} ${p.partNumber ?? ''}`;
const spec = (p: SamePartInput, k: string) => (typeof p.specs[k] === 'string' || typeof p.specs[k] === 'number' ? String(p.specs[k]) : '');
const shares = <T>(a: ReadonlySet<T>, b: ReadonlySet<T>) => [...a].some((x) => b.has(x));

/** Numbers without spaces, dashes and dots; very short ones prove nothing. */
const oe = (p: SamePartInput) => new Set(p.oeNumbers.map((n) => n.toUpperCase().replace(/[^A-Z0-9]/g, '')).filter((n) => n.length >= 6));

/** "H4", "HB3", "P21/5W", "D2S"...: every type the name or spec gives, joined. */
const bulbType = (p: SamePartInput) =>
  [...new Set((`${spec(p, 'bulb_type')} ${p.name}`.toUpperCase().match(/\b(?:H\d{1,2}|HB\d|HIR\d|HS1|D[1-8][SRH]|T\d{1,2}|PY?21(?:\/5)?W|W\d{1,2}(?:\/5)?W|R\d{1,2}W|C\d{1,2}W|PSX\d+W|90\d{2})\b/g) ?? []))].sort().join(' ');
const watts = (p: SamePartInput) => (/(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)\s*W\b/i.exec(`${spec(p, 'power')} ${p.name}`)?.[1] ?? '').replace(/\.0\b/g, '');
const base = (p: SamePartInput) => (/\bP[GX]?\w*\d{2}\w*/i.exec(spec(p, 'base'))?.[0] ?? '').toUpperCase();
const isP45 = (p: SamePartInput) => /p45/i.test(`${spec(p, 'base')} ${text(p)}`);
const isHid = (p: SamePartInput) => /\b(?:hid|xenon)\b/i.test(text(p));

const ampHours = (p: SamePartInput) => /(\d+(?:\.\d+)?)\s*Ah\b/i.exec(`${spec(p, 'capacity')} ${p.name}`)?.[1] ?? '';
/** 'left' or 'right'; empty when it is not stated or the maker sells it as "Left or right". */
const polarity = (p: SamePartInput) => {
  const sides = new Set((`${spec(p, 'terminal')} ${p.name}`.toLowerCase().match(/\b(?:left|right)\b/g) ?? []));
  return sides.size === 1 ? [...sides][0]! : '';
};
const technology = (p: SamePartInput) => (/agm/i.test(text(p)) ? 'agm' : /efb|\biss\b|start.?stop/i.test(text(p)) ? 'efb' : '');
const size = (p: SamePartInput) => (spec(p, 'dimensions').match(/\d+(?:\.\d+)?/g) ?? []).slice(0, 3).map(Number);

export function isSamePart(a: SamePartInput, b: SamePartInput): boolean {
  if (a.type !== b.type || !SAME_PART_TYPES.has(a.type)) return false;
  if (FILTERS.has(a.type)) return shares(oe(a), oe(b));
  if (a.type === 'Car Batteries') {
    if (!ampHours(a) || ampHours(a) !== ampHours(b) || !polarity(a) || polarity(a) !== polarity(b) || technology(a) !== technology(b)) return false;
    if (a.models.size && b.models.size && !shares(a.models, b.models)) return false;
    const x = size(a), y = size(b);
    return !(x.length === 3 && y.length === 3) || x.every((v, i) => Math.abs(v - y[i]!) <= 5);
  }
  if (!bulbType(a) || bulbType(a) !== bulbType(b)) return false;
  if (a.type === 'LED Bulbs') return true;
  return !!watts(a) && watts(a) === watts(b) && isHid(a) === isHid(b) && isP45(a) === isP45(b) && (!base(a) || !base(b) || base(a) === base(b));
}
