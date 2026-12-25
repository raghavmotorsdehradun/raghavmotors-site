/**
 * The shop's catalogue as a bundled dataset (src/lib/data/catalogue.gen.json, written by
 * catalogue/unify/export_site.py). Used when Supabase is not configured, so the preview shows the
 * real catalogue instead of placeholders. Read-only: the admin still runs on its own demo data.
 *
 * Search understands cars and part kinds inside the typed words: "swift dzire engine oil" becomes
 * car = Dzire, kind = Engine Oil, and lists parts linked to that car first, then (only when a kind
 * of part was asked for) general ones such as oils. A car filter (model page) lists linked parts only.
 * Nothing is linked to a car unless the catalogue says so. A typo that finds nothing is retried once
 * with each unknown word replaced by the closest known word (swfit -> swift, pds -> pads).
 */
import raw from './catalogue.gen.json?raw';
import BESTSELLERS from './bestsellers.json';
import { img as cdnImg } from '../img';
import { SAMPLE_SETTINGS } from './sample-data';
import { carChoices, countCarParts } from './types';
import { keySpecOf } from '../specs';
import { getOverlay } from './overlay-fetch';
import { buildRawProduct, type RawCatalogue, type RawCtx, type RawFit, type RawProduct } from './overlay-merge';
import type { Overlay } from './overlay-types';
import { SAME_PART_TYPES, isSamePart, type SamePartInput } from './same-part';
import { asSiteTheme, type SiteTheme } from '../theme';
import { NO_SAVED_COUNTS, type ReviewCountFields } from '../review-counts';
import type {
  BrandRow,
  CarMakeRow,
  CarModelRow,
  CategoryNode,
  CategoryRow,
  DataSource,
  FacetQuery,
  Facets,
  Fitment,
  ImageRef,
  MakeWithModels,
  ProductDetail,
  ProductQuery,
  ProductSummary,
} from './types';

const data = JSON.parse(raw) as RawCatalogue;

const T0 = '2026-11-30T00:00:00+00:00';
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const norm = (s: string) => s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const normPart = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

/* ---------- rows ---------- */
const MAKES: CarMakeRow[] = [];
const MODELS: (CarModelRow & { makeName: string; makeSlug: string; aliases: string[]; count: number })[] = [];
data.makes.forEach(([name, s, home, models], i) => {
  const id = `mk-${s}`;
  MAKES.push({ id, name, slug: s, logo_path: null, show_on_home: !!home, sort_order: i, created_at: T0, updated_at: T0 });
  models.forEach(([mn, ms, yf, yt, aliases, count], j) => {
    MODELS.push({ id: `md-${s}-${ms}`, make_id: id, name: mn, slug: ms, year_from: yf, year_to: yt, sort_order: j, created_at: T0, updated_at: T0, makeName: name, makeSlug: s, aliases, count });
  });
});

const CATS: CategoryRow[] = [];
const SUBS: CategoryRow[] = []; // index = product's subIdx
data.cats.forEach(([name, s, kids], i) => {
  const id = `c-${s}`;
  CATS.push({ id, parent_id: null, name, slug: s, description: null, image_path: null, sort_order: i, is_visible: true, created_at: T0, updated_at: T0 });
  kids.forEach(([kn, ks], j) => {
    const kslug = ks === s ? `${ks}-all` : ks;
    SUBS.push({ id: `c-${kslug}`, parent_id: id, name: kn, slug: kslug, description: null, image_path: null, sort_order: j, is_visible: true, created_at: T0, updated_at: T0 });
  });
});
const ALL_CATS = [...CATS, ...SUBS];
const catById = new Map(ALL_CATS.map((c) => [c.id, c]));
const BASE_CATS = CATS.slice();
const BASE_SUBS = SUBS.slice();
const BASE_BRANDS_N = data.brands.length;
const BASE_NOTES_N = data.notes.length;

const BRANDS: BrandRow[] = data.brands.map((name, i) => ({ id: `b-${slug(name)}`, name, slug: slug(name), is_oem: false, logo_path: null, sort_order: i, created_at: T0, updated_at: T0 }));

/* ---------- placeholder drawing until the product has a photo ---------- */
const DRAWING: [RegExp, string][] = [
  // Only a drawing of the same kind of part: a caliper, hose or brake fluid gets the plain drawing, never a disc.
  [/brake pad|brake shoe/i, 'brake-pads'], [/brake disc/i, 'brake-disc'], [/oil filter|fuel filter|other filter/i, 'oil-filter'],
  [/air filter/i, 'air-filter'], [/cabin filter/i, 'cabin-filter'], [/fog/i, 'fog-lamp'], [/headlight|tail light|lamp/i, 'headlamp'],
  [/bulb/i, 'bulb'], [/shock|strut|spring/i, 'shock'], [/link|bush|joint|arm|rod|mount|steering|suspension/i, 'link'],
  [/batter/i, 'battery'], [/spark/i, 'spark-plug'], [/mat/i, 'floor-mat'], [/cover/i, 'body-cover'],
];
function drawing(sub: string): ImageRef {
  const hit = DRAWING.find(([re]) => re.test(sub));
  return { src: `/sample/${hit ? hit[1] : 'part'}.svg`, width: 400, height: 400, alt: '' };
}

/* ---------- products ---------- */
interface P {
  i: number;
  r: RawProduct;
  /** Normalised words, with a space in front of each, so a typed word matches from the start of a word only. */
  text: string;
  /** The same words run together, for typed words with digits ("5w30" finds "5W-30", "16inch" finds "16 inch"). */
  squash: string;
  parts: string;
  models: Set<number>;
  anyCar: boolean;
  /** brand and name words, to rank a name hit above a hit in the fitment text */
  name: string;
  photo: number;
  /** Discontinued by the shop: the page still shows, listings and search skip it. */
  gone?: boolean;
  /** Set when the shop changed it. */
  updatedAt?: string;
}
const mkP = (r: RawProduct, i: number): P => {
  const sub = SUBS[r[4]]!;
  const cat = catById.get(sub.parent_id!)!;
  const cars = r[12].map((f) => `${MODELS[f[0]]!.makeName} ${MODELS[f[0]]!.name}`).join(' ');
  const pns = [r[5] ?? '', ...r[6], ...r[8].map((v) => v[1] ?? '')];
  const words = ' ' + norm([r[2], data.brands[r[3]], sub.name, cat.name, cars, r[8].map((v) => v[0] ?? '').join(' '), pns.join(' '), `rm${1001 + i}`].join(' '));
  return {
    i,
    r,
    text: words,
    squash: words.replace(/ /g, ''),
    parts: normPart(pns.join(' ')),
    models: new Set(r[12].map((f) => f[0])),
    anyCar: (r[10] & 1) === 1,
    name: ' ' + norm(`${data.brands[r[3]] ?? ''} ${r[2]}`),
    photo: !r[14] ? 0 : r[14][2] === 0 ? 1 : 0.5,
  };
};
const BASE_PRODUCTS: P[] = data.products.map(mkP);
/** The products listings and search show (the shop's hidden and discontinued ones left out). */
let PRODUCTS: P[] = BASE_PRODUCTS;
const BASE_BY_SLUG = new Map(BASE_PRODUCTS.map((p) => [p.r[1], p]));
const BASE_BY_ID = new Map(BASE_PRODUCTS.map((p) => [p.r[0], p]));
/** Product page lookup (discontinued included, hidden not): the shop's changes first, then the catalogue. */
const pageOv = new Map<string, P | null>();
const bySlug = { get: (s: string) => (pageOv.has(s) ? (pageOv.get(s) ?? undefined) : BASE_BY_SLUG.get(s)) };
const modelIndexById = new Map(MODELS.map((m, i) => [m.id, i]));
let subIndexById = new Map(SUBS.map((s, i) => [s.id, i]));

function fitment(f: RawFit): Fitment {
  const m = MODELS[f[0]]!;
  return { make: m.makeName, makeSlug: m.makeSlug, model: m.name, modelSlug: m.slug, yearFrom: f[1], yearTo: f[2], note: f[3] };
}

function kindOf(sub: CategoryRow): ProductSummary['kind'] {
  const parent = sub.parent_id ? catById.get(sub.parent_id) : undefined;
  return { slug: sub.slug, name: sub.name, parentSlug: parent?.slug ?? null };
}

function summary(p: P): ProductSummary {
  const r = p.r;
  const img = drawing(SUBS[r[4]]!.name);
  const ph = r[14] ?? null;
  const alt = r[2].startsWith(data.brands[r[3]] ?? '\u0000') ? r[2] : `${data.brands[r[3]] ?? ''} ${r[2]}`.trim();
  return {
    id: r[0],
    code: `RM${1001 + p.i}`,
    name: r[2],
    slug: r[1],
    partNumber: r[5],
    stock: r[16] === 'in_stock' ? 'in_stock' : 'on_order',
    brand: data.brands[r[3]] ?? null,
    isUniversal: (r[10] & 2) === 2,
    thumb: ph ? { src: cdnImg(ph[1]), width: 400, height: 400, alt } : { ...img, alt },
    cover: ph ? { src: cdnImg(ph[0]), width: 800, height: 800, alt } : { ...img, alt },
    photoNote: ph && ph[2] === 1 ? 'Representative photo' : null,
    fitments: r[12].map(fitment),
    options: r[8].length ? { name: r[7] ?? 'Option', values: r[8].map(([label, partNumber]) => ({ label: label ?? '', partNumber })) } : null,
    fitNote: r[11] === null ? null : (data.notes[r[11]] ?? null),
    packLabel: r[13],
    keySpec: keySpecOf(r[15]),
    kind: kindOf(SUBS[r[4]]!),
  };
}

/* ---------- understanding the typed words ---------- */
const WEAK_ALONE = new Set(['city', 'go', 'beat', 'spark', 'max', 'magic', 'ace', 'classic', 'rapid', 'venue', 'aura', 'bolt', 'punch', 'seal', 'compass', 'gt', 'es', 'ls', 'lx', 'nx', 'rx', 'lm', 'ix', 'tt', 'ml', 'carry', 'pulse', 'enjoy', 'sail', 'fusion', 'uno', 'rio', 'estate', 'cooper', 'ghost', 'active', 'eco', 'vista', 'cruiser', 'major', '500', '911', '718']);
const MODEL_WORDS = new Map<string, number[]>();
const MAKE_WORDS = new Map<string, string>();
MAKES.forEach((m) => {
  MAKE_WORDS.set(norm(m.name), m.id);
  const first = norm(m.name).split(' ')[0]!;
  if (first.length > 2 && !MAKE_WORDS.has(first)) MAKE_WORDS.set(first, m.id);
});
[['maruti', 'mk-maruti-suzuki'], ['suzuki', 'mk-maruti-suzuki'], ['vw', 'mk-volkswagen'], ['mercedes', 'mk-mercedes-benz'], ['benz', 'mk-mercedes-benz'], ['chevy', 'mk-chevrolet'], ['mahendra', 'mk-mahindra'], ['hundai', 'mk-hyundai'], ['toyata', 'mk-toyota']].forEach(([k, v]) => MAKE_WORDS.set(k!, v!));
MODELS.forEach((m, i) => {
  for (const a of [m.name, ...m.aliases]) {
    const k = norm(a);
    if (k.length < 3 && !/\d/.test(k)) continue;
    for (const key of new Set([k, k.replace(/ /g, '')])) {
      const list = MODEL_WORDS.get(key) ?? [];
      if (!list.includes(i)) list.push(i);
      MODEL_WORDS.set(key, list);
    }
  }
});

/** Words people type for a kind of part -> category or subcategory name (as in the catalogue). */
const KIND_WORDS: [string, string][] = [
  ['engine oil', 'Engine Oil'], ['motor oil', 'Engine Oil'], ['gear oil', 'Gear Oil'], ['atf', 'Gear Oil'], ['coolant', 'Coolant'],
  ['brake fluid', 'Brake Fluid'], ['brake oil', 'Brake Fluid'], ['additive', 'Additives & Other Fluids'], ['additives', 'Additives & Other Fluids'],
  ['oil filter', 'Oil Filters'], ['air filter', 'Air Filters'], ['ac filter', 'Cabin Filters'], ['cabin filter', 'Cabin Filters'],
  ['fuel filter', 'Fuel Filters'], ['diesel filter', 'Fuel Filters'], ['filter', 'Filters'], ['filters', 'Filters'],
  ['gas spring', 'Gas Springs'], ['bonnet strut', 'Gas Springs'], ['dickey strut', 'Gas Springs'], ['tailgate strut', 'Gas Springs'],
  ['drive shaft', 'Drive Shafts'], ['axle shaft', 'Drive Shafts'], ['cv joint', 'Drive Shafts'], ['glow plug', 'Glow Plugs'], ['ignition coil', 'Ignition Coils'],
  ['brake pad', 'Brake Pads'], ['brake pads', 'Brake Pads'], ['disc pad', 'Brake Pads'], ['brake shoe', 'Brake Shoes'], ['brake shoes', 'Brake Shoes'],
  ['brake disc', 'Brake Discs'], ['disc', 'Brake Discs'], ['rotor', 'Brake Discs'], ['caliper', 'Brake Cylinders & Calipers'], ['brake', 'Brakes'], ['brakes', 'Brakes'],
  ['battery', 'Batteries'], ['batteries', 'Batteries'], ['shocker', 'Shock Absorbers'], ['shockers', 'Shock Absorbers'],
  ['shock absorber', 'Shock Absorbers'], ['shock absorbers', 'Shock Absorbers'], ['strut', 'Struts'], ['struts', 'Struts'],
  ['suspension', 'Suspension & Steering'], ['ball joint', 'Ball Joints'], ['tie rod', 'Tie Rod Ends'], ['rack end', 'Tie Rod Ends'],
  ['control arm', 'Control Arms'], ['lower arm', 'Control Arms'], ['link rod', 'Stabiliser Links'], ['stabilizer link', 'Stabiliser Links'],
  ['stabiliser link', 'Stabiliser Links'], ['bush', 'Bushes'], ['mounting', 'Mounts'], ['engine mount', 'Mounts'],
  ['headlight', 'Headlights'], ['headlamp', 'Headlights'], ['head light', 'Headlights'], ['head lamp', 'Headlights'],
  ['tail light', 'Tail Lights'], ['tail lamp', 'Tail Lights'], ['back light', 'Tail Lights'], ['fog lamp', 'Fog Lamps'], ['fog light', 'Fog Lamps'],
  ['led', 'LED Bulbs'], ['bulb', 'Bulbs'], ['bulbs', 'Bulbs'], ['light', 'Lighting'], ['lights', 'Lighting'], ['indicator', 'Indicators & Other Lamps'],
  ['spark plug', 'Spark Plugs'], ['spark plugs', 'Spark Plugs'], ['plug', 'Spark Plugs'], ['wiper', 'Wiper Blades'], ['wipers', 'Wiper Blades'],
  ['wiper blade', 'Wiper Blades'], ['horn', 'Horns'], ['horns', 'Horns'], ['mirror', 'Side Mirrors'], ['side mirror', 'Side Mirrors'],
  ['mat', 'Floor Mats'], ['mats', 'Floor Mats'], ['floor mat', 'Floor Mats'], ['floor mats', 'Floor Mats'], ['matting', 'Floor Mats'],
  ['car cover', 'Car Covers'], ['body cover', 'Car Covers'], ['visor', 'Rain Visors'], ['rain visor', 'Rain Visors'],
  ['fan belt', 'Fan & Drive Belts'], ['belt', 'Belts & Pulleys'], ['timing belt', 'Timing Belts & Kits'], ['clutch', 'Clutch'],
  ['silencer', 'Silencers'], ['speaker', 'Speakers'], ['stereo', 'Music Systems'], ['music system', 'Music Systems'], ['polish', 'Cleaners & Polish'],
  ['shampoo', 'Cleaners & Polish'], ['accessories', 'Car Accessories'], ['accessory', 'Car Accessories'],
  // How people in Dehradun type it: misspellings, run-together words and Hindi-English shop words.
  ['break', 'Brakes'], ['break pad', 'Brake Pads'], ['break pads', 'Brake Pads'], ['brakepad', 'Brake Pads'], ['brakepads', 'Brake Pads'],
  ['breakpad', 'Brake Pads'], ['breakpads', 'Brake Pads'], ['brake patti', 'Brake Pads'], ['break patti', 'Brake Pads'], ['break shoe', 'Brake Shoes'],
  ['break disc', 'Brake Discs'], ['break oil', 'Brake Fluid'], ['brake liner', 'Brake Shoes'], ['disc brake', 'Brake Pads'],
  ['headlight bulb', 'Bulbs'], ['headlamp bulb', 'Bulbs'], ['head light bulb', 'Bulbs'], ['head lamp bulb', 'Bulbs'],
  ['dikki', 'Gas Springs'], ['diggi', 'Gas Springs'], ['dicky', 'Gas Springs'], ['dickey', 'Gas Springs'], ['dikki strut', 'Gas Springs'],
  ['dicky strut', 'Gas Springs'], ['boot strut', 'Gas Springs'], ['hood strut', 'Gas Springs'], ['bonnet shocker', 'Gas Springs'], ['dikki shocker', 'Gas Springs'],
  ['shockup', 'Shock Absorbers'], ['shock', 'Shock Absorbers'],
  ['batri', 'Batteries'], ['battry', 'Batteries'], ['battary', 'Batteries'], ['bettery', 'Batteries'],
  ['oil', 'Engine Oil'], ['mobil oil', 'Engine Oil'], ['coolent', 'Coolant'], ['antifreeze', 'Coolant'],
  ['perfume', 'Air Fresheners'], ['air freshener', 'Air Fresheners'], ['freshener', 'Air Fresheners'], ['fragrance', 'Air Fresheners'],
  ['sheesha', 'Side Mirrors'], ['shisha', 'Side Mirrors'], ['side glass', 'Side Mirrors'], ['rear view mirror', 'Side Mirrors'],
  ['wiper blades', 'Wiper Blades'], ['vipar', 'Wiper Blades'], ['viper', 'Wiper Blades'], ['wipar', 'Wiper Blades'],
  ['hooter', 'Horns'], ['pipe horn', 'Horns'], ['speakers', 'Speakers'], ['woofer', 'Amplifiers & Subwoofers'], ['subwoofer', 'Amplifiers & Subwoofers'],
  ['amplifier', 'Amplifiers & Subwoofers'], ['car stereo', 'Music Systems'], ['android player', 'Music Systems'],
  ['ac belt', 'Fan & Drive Belts'], ['clutch cable', 'Clutch Cables & Cylinders'],
  ['link', 'Stabiliser Links'], ['links', 'Stabiliser Links'], ['tie rod end', 'Tie Rod Ends'], ['axle', 'Drive Shafts'],
  ['cng filter', 'CNG Filters'], ['cng filters', 'CNG Filters'], ['gas filter', 'CNG Filters'], ['ignition', 'Ignition'],
  ['ignition coils', 'Ignition Coils'], ['coil pack', 'Ignition Coils'], ['pipe hooter', 'Horns'],
  ['relay', 'Relays, Switches & Fuses'], ['fuse', 'Relays, Switches & Fuses'], ['sensor', 'Sensors'], ['sensors', 'Sensors'],
];
const KIND = new Map<string, CategoryRow>();
function buildKind() {
  KIND.clear();
  for (const c of ALL_CATS) if (c.is_visible) KIND.set(norm(c.name), c);
  for (const [w, name] of KIND_WORDS) {
    const c = ALL_CATS.find((x) => x.name === name && x.is_visible);
    if (c) KIND.set(w, c);
  }
}
buildKind();

/** Brand names as typed ("bosch", "zip"), so a brand that is also a car nickname is read as the brand. */
let BRAND_WORDS: Set<string> | null = null;
let brandWordsFor = -1;
function brandWords(): Set<string> {
  if (!BRAND_WORDS || brandWordsFor !== data.brands.length) { BRAND_WORDS = new Set(data.brands.map(norm)); brandWordsFor = data.brands.length; }
  return BRAND_WORDS;
}

interface Parsed {
  models: number[];
  makeId: string | null;
  kind: CategoryRow | null;
  rest: string[];
}
const STOP = new Set([
  'for', 'of', 'the', 'and', 'in', 'car', 'cars', 'my', 'a', 'an', 'with', 'new', 'ka', 'ki', 'ke', 'liye', 'part', 'parts',
  // what people add around the part: "swift brake pad price", "creta battery near me", "i20 wiper chahiye"
  'price', 'prices', 'rate', 'rates', 'cost', 'buy', 'online', 'near', 'me', 'shop', 'store', 'dehradun', 'best', 'cheap',
  'genuine', 'original', 'spare', 'spares', 'wala', 'wali', 'wale', 'chahiye', 'kya', 'hai', 'se',
]);
/** Units typed apart from their number ("45 ah", "1 ltr") are joined to it, as product names write them ("45Ah"). */
const UNIT_WORDS = new Set(['ah', 'l', 'ltr', 'litre', 'liter', 'ml', 'w', 'v', 'mm', 'inch', 'kg', 'g']);
const joinUnits = (toks: string[]) => toks.reduce<string[]>((out, t) => {
  const prev = out[out.length - 1];
  if (prev && /^\d+$/.test(prev) && UNIT_WORDS.has(t)) out[out.length - 1] = prev + t;
  else out.push(t);
  return out;
}, []);

function parse(q: string): Parsed {
  const toks = joinUnits(norm(q).split(' ').filter(Boolean));
  const used = toks.map(() => false);
  let makeId: string | null = null;
  toks.forEach((t, i) => {
    const two = i + 1 < toks.length ? `${t} ${toks[i + 1]}` : '';
    if (two && MAKE_WORDS.has(two)) { makeId = MAKE_WORDS.get(two)!; used[i] = used[i + 1] = true; }
    else if (!used[i] && MAKE_WORDS.has(t)) { makeId = MAKE_WORDS.get(t)!; used[i] = true; }
  });
  const models: number[] = [];
  for (let i = 0; i < toks.length; i++) {
    if (used[i]) continue;
    for (let n = Math.min(3, toks.length - i); n >= 1; n--) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const w = toks.slice(i, i + n);
      const hit = MODEL_WORDS.get(w.join(' ')) ?? MODEL_WORDS.get(w.join(''));
      if (!hit) continue;
      const inMake = makeId ? hit.filter((m) => MODELS[m]!.make_id === makeId) : hit;
      if (n === 1 && WEAK_ALONE.has(w[0]!) && inMake.length === hit.length && !makeId) continue;
      if (n === 1 && KIND.has(w[0]!)) continue;
      // "zip" is the ZIP brand (692 filters) before it is a Tata Ace nickname, unless the make is typed too
      if (n === 1 && !makeId && brandWords().has(w[0]!)) continue;
      const pick = inMake.length ? inMake : hit;
      for (const m of pick) if (!models.includes(m)) models.push(m);
      for (let k = i; k < i + n; k++) used[k] = true;
      break;
    }
  }
  let kind: CategoryRow | null = null;
  for (let n = 3; n >= 1 && !kind; n--) {
    for (let i = 0; i + n <= toks.length && !kind; i++) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const c = KIND.get(toks.slice(i, i + n).join(' '));
      if (c) {
        kind = c;
        for (let k = i; k < i + n; k++) used[k] = true;
      }
    }
  }
  // A model year next to a car ("creta 2019 battery") says which car, not which part: it is not looked for in the part.
  const rest = toks.filter((t, i) => !used[i] && !STOP.has(t) && !((models.length || makeId) && /^(19[89]\d|20[0-4]\d)$/.test(t)));
  return { models, makeId, kind, rest };
}

/**
 * A typed word found in the product's words. Letters only: from the start of a word ("pad" finds "pads",
 * "gas" no longer finds "Vegas"), and a plural also finds the singular ("pads" finds "pad").
 * With digits: anywhere in the words run together, so "5w30", "16inch" and part-number pieces still find.
 */
function hasWord(text: string, squash: string | null, w: string): boolean {
  if (/\d/.test(w)) return (squash ?? text.replace(/ /g, '')).includes(w);
  if (text.includes(' ' + w)) return true;
  return w.length > 3 && w.endsWith('s') && text.includes(' ' + w.slice(0, -1));
}

const inCat = (p: P, c: CategoryRow) => {
  const sub = SUBS[p.r[4]]!;
  return sub.id === c.id || sub.parent_id === c.id;
};

/* ---------- typo tolerance ---------- */

/** Words the catalogue knows: brand, category, make, model and product-name words, with how common they are. */
let VOCAB: Map<string, number> | null = null;
function vocab(): Map<string, number> {
  if (VOCAB) return VOCAB;
  const v = new Map<string, number>();
  const add = (text: string) => { for (const w of norm(text).split(' ')) if (w.length >= 3 && !/\d/.test(w)) v.set(w, (v.get(w) ?? 0) + 1); };
  for (const p of PRODUCTS) add(p.name);
  for (const c of ALL_CATS) add(c.name);
  for (const m of MAKES) add(m.name);
  for (const m of MODELS) { add(m.name); m.aliases.forEach(add); }
  for (const [w] of KIND_WORDS) add(w);
  return (VOCAB = v);
}

/** Edit distance with swapped neighbours counting as one edit (swfit -> swift = 1). Gives up above `max`. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2]! + 1);
      cur[j] = d;
      if (d < rowMin) rowMin = d;
    }
    if (rowMin > max) return max + 1;
    prev2.length = 0; prev2.push(...prev);
    prev = cur;
  }
  return prev[b.length]!;
}

/** The query with each unknown word of 3+ letters swapped for the closest known word, or null when nothing changed. */
function correctQuery(q: string): string | null {
  const v = vocab();
  let changed = false;
  const out = norm(q).split(' ').map((t) => {
    if (t.length < 3 || /\d/.test(t) || v.has(t) || STOP.has(t) || MAKE_WORDS.has(t) || KIND.has(t) || MODEL_WORDS.has(t)) return t;
    const max = t.length <= 5 ? 1 : 2;
    let best: string | null = null, bestD = max + 1, bestN = 0;
    for (const [w, n] of v) {
      if (t.length <= 4 && w[0] !== t[0]) continue;
      const d = editDistance(t, w, max);
      if (d < bestD || (d === bestD && d <= max && n > bestN)) { best = w; bestD = d; bestN = n; }
    }
    if (best && bestD <= max) { changed = true; return best; }
    return t;
  });
  return changed ? out.join(' ') : null;
}

/** True when the text has a letter or digit; "%", emoji, "\\" and the like search for nothing. */
const searchable = (q: string) => norm(q) !== '';

/* Recent results, per isolate. A listing page asks for the same set several times (the list itself,
 * then the facets with one filter left out each, which are often the same query), and popular pages
 * are asked again by the next visitor; each fresh search scans and sorts every product. Results are
 * shared, read-only arrays; the cache is emptied whenever the shop's changes are applied. */
const SEARCH_MEMO_MAX = 48;
/** The home page's automatic featured pick, by limit (see getFeatured). Emptied with searchMemo. */
const autoFeatured = new Map<number, P[]>();
const searchMemo = new Map<string, P[]>();
const memoKey = (query: ProductQuery, q: string): string => {
  const brands = query.brandIds?.length ? query.brandIds : query.brandId ? [query.brandId] : [];
  return JSON.stringify([q, query.categoryId ?? '', query.modelId ?? '', [...brands].sort(), [...(query.sizes ?? [])].sort()]);
};

function search(query: ProductQuery): P[] {
  const q = (query.q ?? '').trim();
  if (q && !searchable(q)) return [];
  const key = memoKey(query, q);
  const hit = searchMemo.get(key);
  if (hit) {
    searchMemo.delete(key); // keep recently used entries last
    searchMemo.set(key, hit);
    return hit;
  }
  let rows = runSearch(query, q);
  if (rows.length === 0 && q) {
    const fixed = correctQuery(q);
    if (fixed) rows = runSearch(query, fixed);
  }
  if (searchMemo.size >= SEARCH_MEMO_MAX) searchMemo.delete(searchMemo.keys().next().value!);
  searchMemo.set(key, rows);
  return rows;
}

function runSearch(query: ProductQuery, q: string): P[] {
  const pz = q ? parse(q) : { models: [], makeId: null, kind: null, rest: [] as string[] };
  const whole = normPart(q);
  const cat = query.categoryId ? catById.get(query.categoryId) : undefined;
  const brandIds = query.brandIds?.length ? query.brandIds : query.brandId ? [query.brandId] : [];
  const brandSet = brandIds.length ? new Set(brandIds.map((id) => BRANDS.findIndex((b) => b.id === id))) : null;
  const sizeSet = query.sizes?.length ? new Set(query.sizes) : null;
  const modelParam = query.modelId ? modelIndexById.get(query.modelId) : undefined;
  if (query.categoryId && (!cat || !cat.is_visible)) return [];
  if (query.modelId && modelParam === undefined) return [];
  const wantModels = modelParam !== undefined ? [modelParam] : pz.models;
  const makeModels = !wantModels.length && pz.makeId ? MODELS.map((m, i) => (m.make_id === pz.makeId ? i : -1)).filter((i) => i >= 0) : [];
  // General parts (oils, bulbs by type...) follow the linked ones only when a kind of part was asked for.
  const askedKind = !!pz.kind || pz.rest.length > 0;
  const scored: { p: P; s: number }[] = [];
  for (const p of PRODUCTS) {
    if (cat && !inCat(p, cat)) continue;
    if (brandSet && !brandSet.has(p.r[3])) continue;
    if (sizeSet && !sizesOf(p).some((v) => sizeSet.has(v))) continue;
    let s = 0;
    const exactPart = whole.length >= 4 && p.parts.includes(whole);
    if (exactPart) s += 100;
    else {
      if (pz.kind && !inCat(p, pz.kind)) continue;
      if (!pz.rest.every((w) => hasWord(p.text, p.squash, w))) continue;
      if (pz.rest.length && pz.rest.every((w) => hasWord(p.name, null, w))) s += 3;
    }
    if (modelParam !== undefined) {
      // a car page: only parts linked to that car
      if (!p.models.has(modelParam)) continue;
      s += 10;
    } else if (wantModels.length) {
      if (wantModels.some((m) => p.models.has(m))) s += 10;
      else if (!exactPart && !(askedKind && (p.anyCar || (p.r[10] & 2)))) continue;
    } else if (makeModels.length) {
      if (makeModels.some((m) => p.models.has(m))) s += 5;
      else if (!exactPart) continue;
    }
    s += p.photo; // photos lead: the part's own, then a representative one, then none
    scored.push({ p, s });
  }
  scored.sort((a, b) => b.s - a.s || a.p.i - b.p.i);
  // A whole car page (no words, no category) opened with a wall of batteries (catalogue order). Mix it
  // like a shop window instead: one part from each category in turn, in category order (oil, filters,
  // brakes, batteries...), best first within each (photo, then catalogue order).
  if (modelParam !== undefined && !q && !cat) {
    const groups = new Map<number, P[]>();
    for (const { p } of scored) {
      const rank = catById.get(SUBS[p.r[4]]?.parent_id ?? '')?.sort_order ?? 999;
      const g = groups.get(rank);
      if (g) g.push(p); else groups.set(rank, [p]);
    }
    const lists = [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l);
    const out: P[] = [];
    for (let round = 0; out.length < scored.length; round++) for (const l of lists) if (l[round]) out.push(l[round]!);
    return out;
  }
  return scored.map((x) => x.p);
}

/** Pack sizes a product comes in ("1 L", "4 L"): its pack-size options, or its one pack label. Sides are not sizes. */
function sizesOf(p: P): string[] {
  const r = p.r;
  const out: string[] = [];
  if (r[8].length && !/^side$/i.test(r[7] ?? '')) for (const [label] of r[8]) if (label) out.push(label.trim());
  if (r[13]) out.push(r[13].trim());
  return [...new Set(out)];
}

/** "250 ml" < "1 L" < "4 L": by amount in a common unit, then by text. */
const UNIT: Record<string, number> = { ml: 1, l: 1000, ltr: 1000, litre: 1000, g: 1, gm: 1, kg: 1000, pcs: 1, pc: 1 };
function sizeRank(v: string): number {
  const m = /^([\d.]+)\s*([a-z]+)/i.exec(v);
  if (!m) return Number.MAX_SAFE_INTEGER;
  return Number.parseFloat(m[1]!) * (UNIT[m[2]!.toLowerCase()] ?? 1);
}

/**
 * Browse facets (no typed words: category, brand and car pages, /brands) depend only on the catalogue,
 * so they are worked out once per isolate and overlay. /brands alone asks for ~300 of them per render
 * (about 40 ms of CPU uncached, against the free plan's 10 ms). Typed searches are not kept.
 */
const facetMemo = new Map<string, Facets>();
const FACET_MEMO_MAX = 2000;
function facets(query: FacetQuery): Facets {
  if (query.q && query.q.trim()) return computeFacets(query);
  const key = JSON.stringify(query);
  const hit = facetMemo.get(key);
  if (hit) return hit;
  const out = computeFacets(query);
  if (facetMemo.size >= FACET_MEMO_MAX) facetMemo.clear();
  facetMemo.set(key, out);
  return out;
}
function computeFacets(query: FacetQuery): Facets {
  const brandCount = new Map<number, number>();
  for (const p of search({ ...query, brandId: null, brandIds: [] })) brandCount.set(p.r[3], (brandCount.get(p.r[3]) ?? 0) + 1);
  const sizeCount = new Map<string, number>();
  for (const p of search({ ...query, sizes: [] })) for (const v of sizesOf(p)) sizeCount.set(v, (sizeCount.get(v) ?? 0) + 1);
  const types: Record<string, number> = {};
  if (query.typeParentId) {
    for (const p of search({ ...query, categoryId: query.typeParentId })) {
      const id = SUBS[p.r[4]]!.id;
      types[id] = (types[id] ?? 0) + 1;
    }
  }
  const tops: Record<string, number> = {};
  for (const p of search({ ...query, categoryId: null })) {
    const id = SUBS[p.r[4]]!.parent_id!;
    tops[id] = (tops[id] ?? 0) + 1;
  }
  return {
    tops,
    brands: [...brandCount].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([i, count]) => ({ id: BRANDS[i]!.id, count })),
    sizes: [...sizeCount].sort((a, b) => sizeRank(a[0]) - sizeRank(b[0]) || a[0].localeCompare(b[0])).map(([value, count]) => ({ value, count })),
    types,
  };
}

/** Linked-part count per model id. */
const BASE_MODEL_PARTS = (() => {
  const n = new Map<string, number>();
  for (const p of PRODUCTS) for (const mi of p.models) { const id = MODELS[mi]!.id; n.set(id, (n.get(id) ?? 0) + 1); }
  return n;
})();

/** Models with no linked part are left out unless `includeEmpty`. */
function makesWithModels(includeEmpty = false): MakeWithModels[] {
  return MAKES.map((m) => ({
    ...m,
    models: MODELS.filter((x) => x.make_id === m.id && (includeEmpty || (MODEL_PARTS.get(x.id) ?? 0) > 0)).map(({ makeName: _a, makeSlug: _b, aliases: _c, count: _d, ...row }) => row),
  }));
}

let MODEL_PARTS = BASE_MODEL_PARTS;
let CAR_CHOICES = carChoices(makesWithModels(), MODEL_PARTS);
const BASE_CAR_COUNTS = countCarParts(
  (function* () { for (const p of PRODUCTS) for (const mi of p.models) yield [p.r[0] as string, MODELS[mi]!.id] as [string, string]; })(),
  new Map(MODELS.map((m) => [m.id, m.make_id])),
);

let CAR_COUNTS = BASE_CAR_COUNTS;

/** Per model id: top-level category id -> linked live parts. One pass over the products, memoised
 * until the shop's changes are applied (for the cars sitemap: model + category pages worth indexing). */
let modelCatMemo: Map<string, Record<string, number>> | null = null;
function modelCategoryCounts(): Map<string, Record<string, number>> {
  if (modelCatMemo) return modelCatMemo;
  const out = new Map<string, Record<string, number>>();
  for (const p of PRODUCTS) {
    const top = SUBS[p.r[4]]?.parent_id;
    if (!top) continue;
    for (const mi of p.models) {
      const id = MODELS[mi]!.id;
      const row = out.get(id) ?? {};
      row[top] = (row[top] ?? 0) + 1;
      out.set(id, row);
    }
  }
  return (modelCatMemo = out);
}

export const CATALOGUE_SIZE = PRODUCTS.length;

/* ---------- the shop's changes (overlay), applied as a patch ----------
 * The indexes above are built once from the bundled file. A change from the admin never rebuilds
 * them: only the products the shop touched are rebuilt (mkP on a patched tuple), hidden and
 * discontinued ones are skipped by listings and search, new ones are appended, and the car counts
 * are adjusted by the difference. Runs again only when the overlay's version changes. */
let appliedVersion = '0';
let featuredIds: string[] = [];
/** The website look from the overlay (shop_settings.site_theme via site_overlay); the sample settings' value without Supabase. */
let themeNow: SiteTheme = asSiteTheme(SAMPLE_SETTINGS.site_theme);
/** The review counts from the overlay (shop_settings via site_overlay); all null = the built-in numbers. */
let countsNow: ReviewCountFields = NO_SAVED_COUNTS;
/** Ids taken out of the base listing (hidden, discontinued, replaced, in a hidden category). */
let removed = new Set<string>();
/** Replacement and new products that are listed. */
let liveOv = new Map<string, P>();
let pageList: P[] = BASE_PRODUCTS;

const bump = (m: Map<string, number>, k: string, d: number) => {
  const n = (m.get(k) ?? 0) + d;
  if (n > 0) m.set(k, n);
  else m.delete(k);
};

function applyOverlay(ov: Overlay): void {
  const t0 = performance.now();
  // categories: base rows with the shop's names, order and visibility, then the shop's own
  const chg = new Map(ov.categories.map((c) => [c.id, c]));
  const over = (c: CategoryRow): CategoryRow => {
    const ch = chg.get(c.id);
    return ch && !ch.isNew ? { ...c, name: ch.name, sort_order: ch.sortOrder ?? c.sort_order, is_visible: !ch.hidden } : c;
  };
  CATS.length = 0;
  CATS.push(...BASE_CATS.map(over));
  SUBS.length = 0;
  SUBS.push(...BASE_SUBS.map(over));
  let order = 1000;
  for (const ch of ov.categories) {
    if (!ch.isNew) continue;
    const row: CategoryRow = { id: ch.id, parent_id: ch.parentId, name: ch.name, slug: ch.slug, description: null, image_path: null, sort_order: ch.sortOrder ?? order++, is_visible: !ch.hidden, created_at: T0, updated_at: T0 };
    (ch.parentId ? SUBS : CATS).push(row);
  }
  const hiddenTops = new Set(CATS.filter((c) => !c.is_visible).map((c) => c.id));
  if (hiddenTops.size) SUBS.forEach((x, i) => { if (x.parent_id && hiddenTops.has(x.parent_id) && x.is_visible) SUBS[i] = { ...x, is_visible: false }; });
  CATS.sort((a, b) => a.sort_order - b.sort_order);
  ALL_CATS.length = 0;
  ALL_CATS.push(...CATS, ...SUBS);
  catById.clear();
  for (const c of ALL_CATS) catById.set(c.id, c);
  subIndexById = new Map(SUBS.map((x, i) => [x.id, i]));

  // brands and notes the shop added come after the catalogue's
  data.brands.length = BASE_BRANDS_N;
  BRANDS.length = BASE_BRANDS_N;
  data.notes.length = BASE_NOTES_N;
  const brandIdx = (name: string): number => {
    let i = data.brands.indexOf(name);
    if (i < 0) {
      i = data.brands.push(name) - 1;
      BRANDS.push({ id: `b-${slug(name)}`, name, slug: slug(name), is_oem: false, logo_path: null, sort_order: i, created_at: T0, updated_at: T0 });
    }
    return i;
  };
  for (const b of ov.brands) brandIdx(b);
  const ctx: RawCtx = {
    brand: (name) => (name ? brandIdx(name) : -1),
    sub: (id) => subIndexById.get(id),
    model: (id) => modelIndexById.get(id),
    note: (text) => {
      if (!text) return null;
      let i = data.notes.indexOf(text);
      if (i < 0) i = data.notes.push(text) - 1;
      return i;
    },
  };

  // products
  const gone = new Set<string>();
  const rem = new Set<string>();
  const live = new Map<string, P>();
  const pages = new Map<string, P | null>();
  const changed: P[] = [];
  const hiddenSub = (p: P) => !SUBS[p.r[4]]!.is_visible;
  const hiddenCats = SUBS.some((x) => !x.is_visible);
  let newN = 0;
  for (const c of ov.products) {
    const base = c.isNew ? undefined : BASE_BY_ID.get(c.id);
    if (!c.isNew && !base) continue;
    const newIdx = BASE_PRODUCTS.length + (c.isNew ? newN++ : 0);
    if (base) rem.add(c.id);
    const r = c.status === 'hidden' ? null : buildRawProduct(base?.r ?? null, c, ctx);
    const p = r ? { ...mkP(r, base ? base.i : newIdx), updatedAt: c.updatedAt, gone: c.status === 'discontinued' } : null;
    const slug0 = base ? base.r[1] : (c.slug ?? c.id);
    if (!p || hiddenSub(p)) { pages.set(slug0, null); continue; }
    pages.set(p.r[1], p);
    if (p.gone) gone.add(c.id);
    else live.set(c.id, p);
    changed.push(p);
  }
  if (hiddenCats) {
    for (const p of BASE_PRODUCTS) {
      if (!rem.has(p.r[0]) && hiddenSub(p)) { rem.add(p.r[0]); pages.set(p.r[1], null); }
    }
  }
  for (const id of gone) rem.add(id);
  pageOv.clear();
  for (const [k, v] of pages) pageOv.set(k, v);
  removed = rem;
  liveOv = live;
  PRODUCTS = rem.size === 0 && live.size === 0 ? BASE_PRODUCTS : [...BASE_PRODUCTS.filter((p) => !rem.has(p.r[0])), ...live.values()].sort((a, b) => a.i - b.i);
  pageList = [...BASE_PRODUCTS.filter((p) => !pageOv.has(p.r[1])), ...[...pageOv.values()].filter((p): p is P => !!p)];

  // car counts: the base counts, corrected for the products that changed
  if (rem.size === 0 && live.size === 0) {
    MODEL_PARTS = BASE_MODEL_PARTS;
    CAR_COUNTS = BASE_CAR_COUNTS;
  } else {
    const mp = new Map(BASE_MODEL_PARTS);
    const models = new Map(BASE_CAR_COUNTS.models);
    const makes = new Map(BASE_CAR_COUNTS.makes);
    const adjust = (p: P, d: number) => {
      const mk = new Set<string>();
      for (const mi of p.models) {
        const m = MODELS[mi]!;
        bump(mp, m.id, d);
        bump(models, m.id, d);
        mk.add(m.make_id);
      }
      for (const k of mk) bump(makes, k, d);
    };
    for (const id of rem) { const b = BASE_BY_ID.get(id); if (b) adjust(b, -1); }
    for (const p of live.values()) adjust(p, 1);
    MODEL_PARTS = mp;
    CAR_COUNTS = { models, makes };
  }
  CAR_CHOICES = carChoices(makesWithModels(), MODEL_PARTS);

  featuredIds = ov.featured;
  // a database without the site_theme migration sends no siteTheme: dark
  themeNow = asSiteTheme(ov.siteTheme);
  const rc = ov.reviewCounts;
  countsNow = rc
    ? { google_review_count: rc.google, google_review_count_date: rc.googleDate, justdial_rating_count: rc.justdial, justdial_rating_count_date: rc.justdialDate }
    : NO_SAVED_COUNTS;
  VOCAB = null;
  searchMemo.clear();
  autoFeatured.clear();
  facetMemo.clear();
  modelCatMemo = null;
  buildKind();
  appliedVersion = ov.version;
  if (import.meta.env.DEV) console.debug(`[overlay] applied v${ov.version}: ${changed.length} changed/new products in ${(performance.now() - t0).toFixed(1)} ms`);
}

/** Looks at the overlay (fetched at most every 30 s, see overlay-fetch.ts) and patches when it changed. */
async function sync(): Promise<void> {
  const ov = await getOverlay();
  if (ov.version !== appliedVersion) applyOverlay(ov);
}

/** Every DataSource method waits for the overlay first (carInQuery only reads the car list, which never changes). */
export function createCatalogueSource(): DataSource {
  const src = createBaseSource();
  const out: Record<string, unknown> = { ...src };
  for (const [k, v] of Object.entries(src)) {
    if (typeof v === 'function' && k !== 'carInQuery') out[k] = async (...a: unknown[]) => { await sync(); return (v as (...x: unknown[]) => unknown)(...a); };
  }
  return out as unknown as DataSource;
}


function createBaseSource(): DataSource {
  return {
    mode: 'sample',
    async getSettings() {
      const { id: _id, updated_at: _u, ...pub } = SAMPLE_SETTINGS as typeof SAMPLE_SETTINGS & { id?: number; updated_at?: string };
      return { ...pub, site_theme: themeNow, ...countsNow };
    },
    async getCategoryTree(): Promise<CategoryNode[]> {
      return CATS.filter((c) => c.is_visible).map((c) => ({ ...c, children: SUBS.filter((s) => s.parent_id === c.id && s.is_visible).sort((a, b) => a.sort_order - b.sort_order) }));
    },
    async getCategoryBySlug(s) {
      const c = ALL_CATS.find((x) => x.slug === s && x.is_visible);
      if (!c) return null;
      const parent = c.parent_id ? (catById.get(c.parent_id) ?? null) : null;
      const top = parent ?? c;
      return { category: c, parent, children: SUBS.filter((x) => x.parent_id === top.id && x.is_visible).sort((a, b) => a.sort_order - b.sort_order) };
    },
    async getBrands() {
      return BRANDS;
    },
    async getMakes(opts) {
      return makesWithModels(opts?.includeEmpty);
    },
    async getCarsWithParts() {
      return CAR_CHOICES;
    },
    carInQuery(q) {
      const { models } = parse(q);
      return models.length === 1 ? MODELS[models[0]!]!.id : null;
    },
    async namedInQuery(q) {
      const { models, kind } = parse(q);
      const m = models.length === 1 ? models[0]! : null;
      const listed = m !== null && PRODUCTS.some((p) => p.models.has(m));
      const live = kind?.is_visible && PRODUCTS.some((p) => inCat(p, kind)) ? kind : null;
      return {
        modelId: listed ? MODELS[m!]!.id : null,
        kind: live ? { slug: live.slug, name: live.name } : null,
        both: listed && !!live && PRODUCTS.some((p) => p.models.has(m!) && inCat(p, live)),
      };
    },
    async getCarPartCounts() {
      return CAR_COUNTS;
    },
    async getModelCategoryCounts() {
      return modelCategoryCounts();
    },
    async getHomeMakes() {
      return MAKES.filter((m) => m.show_on_home);
    },
    async getMakeBySlug(s, opts) {
      return makesWithModels(opts?.includeEmpty).find((m) => m.slug === s) ?? null;
    },
    async getFeatured(limit = 8) {
      // The shop's own pick (admin) wins: shown in its order, published ones only.
      if (featuredIds.length) {
        const picked: P[] = [];
        for (const id of featuredIds) {
          const p = liveOv.get(id) ?? (removed.has(id) ? undefined : BASE_BY_ID.get(id));
          if (p && !picked.includes(p)) picked.push(p);
        }
        if (picked.length) return picked.slice(0, limit).map(summary);
      }
      limit = Math.min(limit, 4); // the automatic pick is four products
      // Scanning every product per category is the costliest step of a home render (~3 ms of CPU),
      // and the answer only changes with the catalogue: worked out once per isolate and overlay.
      const memo = autoFeatured.get(limit);
      if (memo) return memo.map(summary);
      // Hand-picked for crisp official photos (owner, 3 Dec 2026: battery, light, engine oil, a real
      // spare part; "use proper images"). Used when every pick is live with its own photo; else the rule below.
      const HAND = ['amaron-black-car-battery-aam-bl-0bl400lmf', 'osram-cool-blue-intense-bulb-h4-64193cbn', 'mobil-5w-30-engine-oil', 'uno-minda-car-brake-pad-br-1014os'];
      const hand = HAND.map((sl) => bySlug.get(sl)).filter((p): p is P => !!p && !!p.r[14] && p.r[14][2] === 0 && PRODUCTS.includes(p));
      if (hand.length === HAND.length) { autoFeatured.set(limit, hand.slice(0, limit)); return hand.slice(0, limit).map(summary); }
      // One item from each category, and only items with their own verified photo (never a
      // drawing or a shared family photo), so the home page shows real products. Categories that
      // read well as a photo come first; within one, the item linked to the most cars wins.
      // owner, 3 Dec 2026: high-value picks: a battery, a light, engine oil and a real spare part
      // (a clutch plate when one has its own photo; none has yet, so the brake disc stands in)
      const FIRST = [/batter/, /light/, /oil/, /clutch/, /brake/, /suspension/, /ignition/];
      const PREFER: [RegExp, RegExp][] = [[/oil/, /engine oil|\b\d+w-?\d+\b/i], [/clutch/, /clutch (plate|disc|kit|set)/i], [/brake/, /brake disc/i], [/light/, /head ?(light|lamp)/i], [/batter/, /battery/i]];
      const rank = (c: CategoryRow) => { const i = FIRST.findIndex((re) => re.test(c.slug)); return i < 0 ? FIRST.length : i; };
      const ownPhoto = (p: P) => !!p.r[14] && p.r[14][2] === 0;
      const out: P[] = [];
      for (const c of [...CATS].sort((a, b) => rank(a) - rank(b) || a.sort_order - b.sort_order)) {
        let hit: P | null = null;
        // within a category, the stronger product type first (an engine oil, not an additive; a clutch kit, not a cylinder)
        const want = PREFER.find(([re]) => re.test(c.slug))?.[1];
        const score = (p: P) => (want && want.test(p.r[2]) ? 100000 : 0) + p.r[12].length;
        for (const p of PRODUCTS) if (ownPhoto(p) && inCat(p, c) && (!hit || score(p) > score(hit))) hit = p;
        // the clutch spot only takes a clutch plate or kit (a master cylinder is not the pick)
        if (hit && /clutch/.test(c.slug) && want && !want.test(hit.r[2])) hit = null;
        if (hit) out.push(hit);
        if (out.length >= limit) break;
      }
      autoFeatured.set(limit, out);
      return out.map(summary);
    },
    async getBestsellers(limit = 12) {
      // The shop's own Bestsellers list from the admin wins (garv, 7 Dec 2026), in its order, live products only;
      // with none saved, the hand-kept list in bestsellers.json.
      if (featuredIds.length) {
        const picked: P[] = [];
        for (const id of featuredIds) {
          const p = liveOv.get(id) ?? (removed.has(id) ? undefined : BASE_BY_ID.get(id));
          if (p && !picked.includes(p)) picked.push(p);
        }
        if (picked.length) return picked.slice(0, limit).map(summary);
      }
      const out: P[] = [];
      for (const sl of BESTSELLERS.slugs) {
        const p = bySlug.get(sl);
        if (p && PRODUCTS.includes(p) && !out.includes(p)) out.push(p);
        if (out.length >= limit) break;
      }
      return out.map(summary);
    },
    async listProducts(query: ProductQuery) {
      const lim = Math.min(Math.max(query.limit ?? 24, 1), 60);
      const off = query.offset ?? 0;
      const rows = search(query);
      return { items: rows.slice(off, off + lim).map(summary), hasMore: rows.length > off + lim, total: rows.length };
    },
    async getFacets(query) {
      return facets(query);
    },
    async getProductBySlug(s): Promise<ProductDetail | null> {
      const p = bySlug.get(s);
      if (!p) return null;
      const sub = SUBS[p.r[4]]!;
      const parent = catById.get(sub.parent_id!)!;
      const sm = summary(p);
      return {
        ...sm,
        description: p.r[9],
        specs: p.r[15] ?? {},
        altPartNumbers: p.r[6],
        brandIsOem: (p.r[10] & 4) === 4,
        category: { id: sub.id, name: sub.name, slug: sub.slug },
        parentCategory: { id: parent.id, name: parent.name, slug: parent.slug },
        images: sm.cover ? [sm.cover, ...(p.r[17] ?? []).map(([full]) => ({ src: cdnImg(full), width: 800, height: 800, alt: sm.cover!.alt }))] : [],
        ...(p.gone ? { discontinued: true } : {}),
        modelIds: p.r[12].map((f) => MODELS[f[0]]!.id),
        updatedAt: p.updatedAt ?? T0,
      };
    },
    async getRelated(product, limit = 6) {
      const me = bySlug.get(product.slug);
      if (!me) return [];
      const mine = me.models;
      // Same kind of part for the same car first, then the same kind of part. Nothing else.
      const same = PRODUCTS.filter((p) => p !== me && p.r[4] === me.r[4]);
      const sameCar = mine.size ? same.filter((p) => [...mine].some((m) => p.models.has(m))) : [];
      const out = [...sameCar, ...same.filter((p) => !sameCar.includes(p) && p.r[3] === me.r[3]), ...same.filter((p) => !sameCar.includes(p) && p.r[3] !== me.r[3])];
      return out.slice(0, limit).map(summary);
    },
    async getAlternatives(product, limit = 6) {
      const me = bySlug.get(product.slug);
      if (!me) return [];
      const mine = me.models;
      const shared = (p: P) => [...mine].filter((m) => p.models.has(m)).length;
      const input = (p: P): SamePartInput => ({ name: p.r[2], partNumber: p.r[5], oeNumbers: p.r[6], type: SUBS[p.r[4]]!.name, specs: (p.r[15] ?? {}) as Record<string, unknown>, models: p.models });
      const meIn = input(me);
      if (!SAME_PART_TYPES.has(meIn.type)) return [];
      // Only parts proven to be the same (same-part.ts). Best first: fits more of the same cars, then has a real photo.
      const scored = PRODUCTS
        .filter((p) => p !== me && p.r[4] === me.r[4] && p.r[3] !== me.r[3] && isSamePart(meIn, input(p)))
        .map((p) => ({ p, s: shared(p) }))
        .sort((x, y) => y.s - x.s || Number(!!y.p.r[14]) - Number(!!x.p.r[14]));
      // Mix brands (Boodmo's "Replacements" shows a spread): one per brand per round, best first.
      const byBrand = new Map<number, P[]>();
      for (const { p } of scored) { const k = p.r[3] as number; byBrand.set(k, [...(byBrand.get(k) ?? []), p]); }
      const out: P[] = [];
      for (let round = 0; out.length < limit && [...byBrand.values()].some((l) => l.length > round); round++) {
        for (const l of byBrand.values()) if (l[round] && out.length < limit) out.push(l[round]!);
      }
      return out.map(summary);
    },
    async listProductSlugs() {
      return pageList.map((p) => ({ slug: p.r[1], updatedAt: p.updatedAt ?? T0 }));
    },
  };
}
