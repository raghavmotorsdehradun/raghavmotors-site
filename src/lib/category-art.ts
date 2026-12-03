/**
 * Category drawings: one shaded, transparent 200x200 SVG per category and per type, in public/cat-art/
 * (drawn by scripts/category-art/, rebuild with `python3 scripts/category-art/build.py`).
 * A category's own photo (image_path) always wins where the page has one; this is the drawing otherwise.
 *
 * Lookup order: the slug itself, then keyword rules on the slug (so a type the shop adds later, such as
 * "wheel-bearings", still gets a fitting picture), then the parent category's drawing, then a bolt-and-nut.
 */
const BY_SLUG: Record<string, string> = {
  // engine oil and fluids
  'engine-oil-fluids': 'engine-oil-fluids',
  'engine-oil': 'engine-oil',
  'additives-other-fluids': 'additives',
  'gear-oil': 'gear-oil',
  coolant: 'coolant',
  'brake-fluid': 'brake-fluid',
  // filters
  filters: 'filters',
  'air-filters': 'air-filter',
  'cabin-filters': 'cabin-filter',
  'oil-filters': 'oil-filter',
  'fuel-filters': 'fuel-filter',
  'other-filters': 'other-filters',
  // brakes
  brakes: 'brakes',
  'brake-pads': 'brake-pads',
  'brake-cylinders-calipers': 'brake-calipers',
  'brake-parts': 'brake-drum',
  'brake-shoes': 'brake-shoes',
  'brake-hoses-cables': 'brake-hoses',
  'brake-discs': 'brake-disc',
  // batteries
  batteries: 'battery',
  'car-batteries': 'battery',
  // suspension and steering
  'suspension-steering': 'strut-spring',
  struts: 'struts',
  bushes: 'bushes',
  mounts: 'mounts',
  'tie-rod-ends': 'tie-rod-ends',
  'control-arms': 'control-arms',
  'shock-absorbers': 'shock-absorbers',
  'ball-joints': 'ball-joints',
  'stabiliser-links': 'stabiliser-links',
  'suspension-parts': 'top-mounts',
  'gas-springs': 'gas-springs',
  'drive-shafts': 'drive-shafts',
  'steering-parts': 'steering-parts',
  'suspension-kits': 'suspension-kits',
  springs: 'springs',
  // lighting
  lighting: 'lighting',
  'tail-lights': 'tail-lights',
  headlights: 'headlights',
  bulbs: 'bulbs',
  'indicators-other-lamps': 'indicators',
  'fog-lamps': 'fog-lamps',
  'led-bulbs': 'led-bulbs',
  'lamp-lenses-reflectors': 'lamp-lenses',
  // ignition
  ignition: 'ignition',
  'spark-plugs': 'spark-plugs',
  'glow-plugs': 'glow-plugs',
  'ignition-coils': 'ignition-coils',
  // clutch, belts, wipers
  clutch: 'clutch',
  'clutch-cables-cylinders': 'clutch-cylinders',
  'belts-pulleys': 'belts-pulleys',
  'fan-drive-belts': 'fan-belts',
  wipers: 'wipers',
  'wiper-blades': 'wiper-blades',
  // electricals
  electricals: 'electricals',
  horns: 'horns',
  sensors: 'sensors',
  'relays-switches-fuses': 'relays-fuses',
  // mirrors
  mirrors: 'mirrors',
  'side-mirrors': 'side-mirrors',
  // accessories, audio, care
  'car-accessories': 'car-accessories',
  'floor-mats': 'floor-mats',
  'other-accessories': 'other-accessories',
  'car-covers': 'car-covers',
  'gadgets-tools': 'gadgets-tools',
  'car-audio': 'car-audio',
  'music-systems': 'music-systems',
  speakers: 'speakers',
  'amplifiers-subwoofers': 'amplifiers-subwoofers',
  'car-care': 'car-care',
  'cleaners-polish': 'cleaners-polish',
  'air-fresheners': 'air-fresheners',
  // the rest
  'more-parts': 'more-parts',
  'other-parts': 'more-parts',
};

/** Keyword rules for slugs not listed above, most specific first. */
const RULES: [RegExp, string][] = [
  [/spark/, 'spark-plugs'], [/glow/, 'glow-plugs'], [/coil/, 'ignition-coils'], [/ignition/, 'ignition'],
  [/caliper|cylinder/, 'brake-calipers'], [/pad/, 'brake-pads'], [/disc|rotor/, 'brake-disc'], [/shoe/, 'brake-shoes'], [/drum/, 'brake-drum'], [/hose|pipe|cable/, 'brake-hoses'], [/brake/, 'brakes'],
  [/air-?filter/, 'air-filter'], [/cabin/, 'cabin-filter'], [/oil-?filter/, 'oil-filter'], [/fuel/, 'fuel-filter'], [/filter/, 'filters'],
  [/coolant|antifreeze/, 'coolant'], [/gear-?oil|transmission/, 'gear-oil'], [/fluid/, 'brake-fluid'], [/additive|cleaner-fuel/, 'additives'], [/oil|lubric/, 'engine-oil'],
  [/batter/, 'battery'],
  [/strut/, 'struts'], [/shock|damper/, 'shock-absorbers'], [/spring/, 'springs'], [/bush/, 'bushes'], [/mount/, 'mounts'], [/tie-?rod/, 'tie-rod-ends'], [/arm|wishbone/, 'control-arms'],
  [/ball-?joint/, 'ball-joints'], [/link|stabil/, 'stabiliser-links'], [/axle|drive-?shaft|cv-/, 'drive-shafts'], [/steer|rack/, 'steering-parts'], [/suspension|bearing/, 'top-mounts'],
  [/tail|rear-lamp/, 'tail-lights'], [/head/, 'headlights'], [/fog/, 'fog-lamps'], [/led/, 'led-bulbs'], [/bulb/, 'bulbs'], [/indicator|lamp/, 'indicators'], [/lens|reflector/, 'lamp-lenses'], [/light/, 'lighting'],
  [/clutch/, 'clutch'], [/belt|pulley|tension/, 'fan-belts'], [/wiper/, 'wiper-blades'],
  [/horn/, 'horns'], [/sensor/, 'sensors'], [/relay|fuse|switch/, 'relays-fuses'], [/electric|wiring|harness/, 'electricals'],
  [/mirror/, 'side-mirrors'],
  [/mat/, 'floor-mats'], [/cover/, 'car-covers'], [/seat/, 'car-accessories'], [/gadget|tool|inflat|charger/, 'gadgets-tools'], [/accessor/, 'car-accessories'],
  [/speaker/, 'speakers'], [/amp|sub/, 'amplifiers-subwoofers'], [/audio|music|stereo/, 'music-systems'],
  [/fresh|perfume/, 'air-fresheners'], [/polish|wax|clean|shampoo/, 'cleaners-polish'], [/care/, 'car-care'],
];

function lookup(slug: string | null | undefined): string | null {
  if (!slug) return null;
  if (BY_SLUG[slug]) return BY_SLUG[slug];
  for (const [re, name] of RULES) if (re.test(slug)) return name;
  return null;
}

/** URL of the drawing for a category or type slug (optionally its parent's slug). Never empty. */
export function categoryArt(slug: string, parentSlug?: string | null): string {
  return `/cat-art/${lookup(slug) ?? lookup(parentSlug) ?? 'part'}.svg`;
}
