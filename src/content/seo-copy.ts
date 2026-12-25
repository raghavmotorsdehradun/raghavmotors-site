/**
 * Plain intro text and FAQs for the main category pages, written so search and AI answers
 * ("car battery Dehradun", "engine oil Dehradun") can quote them. Real facts only, taken from
 * src/content/shop.ts (delivery, rangeLine, services). No prices, no warranty or stock promises,
 * no sourcing language. A brand is named only where the catalogue
 * (src/lib/data/catalogue.gen.json) has products of that brand in that category; re-check
 * when the catalogue changes. Keyed by category slug (top categories and key types).
 */
import { delivery, rangeLine, services, jumpStart } from './shop';

export interface Faq { q: string; a: string }
export interface CategoryCopy {
  intro: string;
  faqs: Faq[];
  /** One line under the page name. Takes the place of the intro at the foot (which stays the search description). */
  lead?: string;
  /** Other categories people look for on this page (slugs; one that is hidden or gone is left out). */
  more?: readonly string[];
  /** Real reviews (exact fragments) and Instagram jobs, as on the service pages. */
  proof?: { quotes: readonly { name: string; quote: string }[]; jobs?: readonly string[] };
}

/**
 * Search title for a category page (without the shop name), in the words people type:
 * "Car accessories in Dehradun", "Brake pads for cars in Dehradun". Names that already say "car"
 * do not get "for cars" again; a few names get the wording people actually search for.
 */
const TITLE_WORDS: Record<string, string> = {
  // only the brands the catalogue has batteries of (25 Dec 2026: no Bosch battery is listed)
  'batteries': 'Amaron and Exide car batteries',
  'brakes': 'Car brake parts',
  'clutch': 'Car clutch parts',
  'lighting': 'Car lights and bulbs',
  'ignition': 'Car ignition parts',
  'electricals': 'Car electrical parts',
  'suspension-steering': 'Car suspension and steering parts',
  'cooling-ac': 'Car AC and cooling parts',
  'mounts': 'Engine and strut mounts for cars',
  'bushes': 'Suspension bushes for cars',
  'struts': 'Car suspension struts',
  'belts-pulleys': 'Fan belts and drive belts',
  'wipers': 'Car wiper blades',
  'mirrors': 'Car side mirrors',
  'car-care': 'Car care products',
  'cleaners-polish': 'Car polish and cleaners',
  'other-accessories': 'More car accessories',
  'gadgets-tools': 'Car gadgets and tools',
  'air-fresheners': 'Car air fresheners',
  'music-systems': 'Car music systems',
  'speakers': 'Car speakers',
  'amplifiers-subwoofers': 'Car amplifiers and subwoofers',
  'floor-mats': 'Car floor mats',
  'led-bulbs': 'Car LED bulbs',
  'side-mirrors': 'Car side mirrors',
  'horns': 'Car horns',
  'more-parts': 'More car parts',
  'other-parts': 'Other car parts',
};
export function categoryTitle(name: string, slug: string): string {
  // people search for the shop itself: "car accessories shop dehradun" (Search Console, Dec 2026)
  if (slug === 'car-accessories') return 'Car accessories shop in Dehradun';
  const words = TITLE_WORDS[slug];
  if (words) return `${words} in Dehradun`;
  return /^car\b/i.test(name) ? `${name} in Dehradun` : `${name} for cars in Dehradun`;
}

/** The same words after a brand's name: "Bosch" + "brake parts", "Mobil" + "engine oil and fluids". */
export function brandRangeWords(name: string, slug: string): string {
  if (/batter/.test(slug)) return 'car batteries';
  return (TITLE_WORDS[slug] ?? name).replace(/^(?:More |Other )?car (?=\S)/i, '').replace(/ for cars$/, '').replace(/&/g, 'and').replace(/\b[A-Z](?=[a-z])/g, (c) => c.toLowerCase());
}

const list = (xs: readonly string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : (xs[0] ?? ''));
const batteryService = services.find((s) => s.name === 'Battery change and replacement')!;

/** "Yes, we deliver in Dehradun. We also send parts to ... Other places on request." Built from shop.ts. */
const deliverAnswer = `Yes, we deliver in ${delivery.local}. We also send parts to ${list(delivery.groups.map((g) => `${g.phrase} (${list(g.places)})`))}. ${delivery.otherText}`;
const ask = 'Send us your car model on WhatsApp or call the shop, and we will help you pick the right one.';
const deliver = (what: string): Faq => ({ q: `Do you deliver ${what} in ${delivery.local}?`, a: deliverAnswer });
const genuine = (what: string): Faq => ({
  q: `Do you have genuine ${what}?`,
  a: `${rangeLine} Tell us what you prefer and we will show you the choices for your car.`,
});
const hours: Faq = {
  q: 'When is the shop open?',
  a: 'The shop on Rajpur Road, Dilaram Bazaar, Dehradun is open 10 AM to 8 PM, all 7 days. Help is available 24x7 on call or WhatsApp.',
};
const fits = (part: string, extra = ''): Faq => ({
  q: `Which ${part} fits my car?`,
  a: `Choose your car on the site to see what is listed for it.${extra} ${ask}`,
});

export const categoryCopy: Record<string, CategoryCopy> = {
  batteries: {
    intro: 'Car batteries in Dehradun at our shop on Rajpur Road: mostly Amaron, Exide and Bosch, with Uno Minda and other brands on request. Tell us your car and we will help you pick the right one.',
    faqs: [
      fits('battery', ' The right battery depends on the car and its engine.'),
      { q: 'Can you change the battery for me?', a: `Yes. ${batteryService.text}` },
      deliver('batteries'),
      { q: 'My car will not start. Can you help?', a: 'Yes. We give jump start help anywhere in Dehradun, 24x7. Call or WhatsApp the shop and tell us where you are.' },
    ],
  },
  'car-batteries': {
    intro: 'Car batteries in Dehradun: mostly Amaron, Exide and Bosch, with Uno Minda and other brands on request. Send your car model and we will tell you which battery suits it.',
    faqs: [
      fits('car battery', ' The right battery depends on the car and its engine.'),
      { q: 'Do you fit the new battery?', a: `Yes. ${batteryService.text}` },
      deliver('car batteries'),
      hours,
    ],
  },
  'car-accessories': {
    lead: 'Floor mats, car covers, LED bulbs and music systems at our shop on Rajpur Road, Dehradun.',
    intro: 'Car accessories shop on Rajpur Road, Dehradun: floor mats, car covers, LED bulbs, music systems and car care. Open 10 AM to 8 PM, all 7 days.',
    more: ['music-systems', 'led-bulbs', 'horns', 'wiper-blades', 'cleaners-polish', 'air-fresheners'],
    proof: {
      quotes: [
        { name: 'shivansh thapli', quote: 'Would recommend this shop if you wanna get the best accessories at the best price range.' },
        { name: 'vaibhav panwar', quote: "I had LED lights installed on my car by Raghav Motors and I'm extremely satisfied." },
        { name: 'Siddharth Grover', quote: 'Nice shop with full accessories, the guy is polite and humble' },
      ],
      jobs: ['DdqFoR5hD76', 'DakNzi5S0nM'],
    },
    faqs: [
      { q: 'What car accessories do you sell?', a: 'Floor mats, car covers, neck cushions, door guards, rain visors, horns, LED bulbs, music systems and car care products. Ask us if you cannot see what you need.' },
      { q: 'Which accessories fit my car?', a: `Choose your car on the site to see what is listed for it. ${ask}` },
      deliver('car accessories'),
      hours,
    ],
  },
  'floor-mats': {
    intro: 'Floor mats for cars in Dehradun, from Galio and Uno Minda. Pick your car to see the mats listed for it.',
    faqs: [
      fits('floor mat'),
      deliver('floor mats'),
      hours,
    ],
  },
  'engine-oil-fluids': {
    intro: 'Engine oil and fluids in Dehradun from Castrol, Mobil, Shell, Motul, Liqui Moly, Servo and more. Check the grade in your car manual, or ask us.',
    faqs: [
      { q: 'Which engine oil is right for my car?', a: `Use the grade your car manual asks for. ${ask}` },
      genuine('engine oil'),
      deliver('engine oil'),
      hours,
    ],
  },
  'engine-oil': {
    intro: 'Engine oil for cars in Dehradun from Castrol, Mobil, Shell, Motul, Liqui Moly and Servo. Match the grade to your car manual, or ask us.',
    faqs: [
      { q: 'Which engine oil should I use?', a: `Use the grade your car manual asks for. ${ask}` },
      genuine('engine oil'),
      deliver('engine oil'),
      hours,
    ],
  },
  brakes: {
    intro: 'Brake pads, discs, shoes and more for cars in Dehradun, from Bosch, TVS Girling, Gabriel, Valeo and Uno Minda. Choose your car to see what fits.',
    faqs: [
      fits('brake part'),
      genuine('brake parts'),
      deliver('brake parts'),
    ],
  },
  'brake-pads': {
    intro: 'Brake pads for cars in Dehradun from Bosch, TVS Girling, SC (Super Circle), Gabriel, Valeo and Uno Minda. Pick your car, then check the front or rear position.',
    faqs: [
      fits('brake pad', ' Front and rear pads are different, so check the position on the part.'),
      genuine('brake pads'),
      deliver('brake pads'),
    ],
  },
  filters: {
    intro: 'Air, cabin, oil and fuel filters for cars in Dehradun, from ZIP, Bosch, Sofima, Mahle and Uno Minda. Pick your car to see the filters listed for it.',
    faqs: [
      fits('filter'),
      { q: 'Which filters does a car have?', a: 'Most cars use an air filter, a cabin filter, an oil filter and a fuel filter. Each has its own page here.' },
      genuine('filters'),
      deliver('filters'),
    ],
  },
  lighting: {
    intro: 'Headlights, tail lights, bulbs and fog lamps for cars in Dehradun, from Lumax, Osram, Philips, Uno Minda, KK Lighting and more. Pick your car to see what fits.',
    faqs: [
      fits('light or bulb', " Match the bulb type to your car's lamp."),
      genuine('lights'),
      deliver('car lights'),
    ],
  },
  headlights: {
    intro: 'Headlights for cars in Dehradun from Lumax, Uno Minda, KK Lighting and Valeo. Pick your car to see the headlights listed for it.',
    faqs: [
      fits('headlight'),
      genuine('headlights'),
      deliver('headlights'),
    ],
  },
  'spark-plugs': {
    intro: 'Spark plugs for cars in Dehradun from Bosch, NGK and Champion. Pick your car to see the plugs listed for it.',
    faqs: [
      fits('spark plug'),
      genuine('spark plugs'),
      deliver('spark plugs'),
    ],
  },
  'wiper-blades': {
    intro: 'Wiper blades for cars in Dehradun from Bosch, Valeo, Uno Minda and Blaupunkt. Match the blade length to your car, or ask us.',
    faqs: [
      fits('wiper blade', ' Match the blade length to your car.'),
      genuine('wiper blades'),
      deliver('wiper blades'),
    ],
  },
  'suspension-steering': {
    intro: 'Struts, shock absorbers, control arms, tie rod ends and more for cars in Dehradun, from Gabriel and Auto Koi. Pick your car to see what fits.',
    faqs: [
      fits('suspension part'),
      genuine('suspension parts'),
      deliver('suspension parts'),
    ],
  },
  'belts-pulleys': {
    intro: 'Fan and drive belts for cars in Dehradun, from Optibelt. Match the belt number to your engine, or ask us.',
    faqs: [
      fits('belt', ' Match the belt number to your engine.'),
      genuine('belts'),
      deliver('belts'),
    ],
  },
  'car-audio': {
    intro: 'Music systems, speakers and amplifiers for cars in Dehradun, from Blaupunkt. Visit the shop on Rajpur Road or ask on WhatsApp.',
    faqs: [
      fits('music system or speaker'),
      deliver('car audio'),
      hours,
    ],
  },
  'car-covers': {
    intro: 'Car covers in Dehradun from Galio, listed by car model. Pick your car to see the covers listed for it, or ask us for the right size.',
    faqs: [fits('car cover'), deliver('car covers'), hours],
  },
  'other-accessories': {
    intro: 'More car accessories in Dehradun from Galio and Blaupunkt. Visit the shop on Rajpur Road to see them, or ask on WhatsApp.',
    faqs: [
      { q: 'Can I see the accessories before I buy?', a: 'Yes. Visit the shop on Rajpur Road, Dilaram Bazaar, Dehradun, open 10 AM to 8 PM, all 7 days.' },
      deliver('car accessories'),
    ],
  },
  'music-systems': {
    intro: 'Car music systems in Dehradun from Blaupunkt. Tell us your car model and we will help you pick a system that suits its dashboard.',
    faqs: [fits('music system'), deliver('music systems'), hours],
  },
  'car-care': {
    intro: 'Car care products in Dehradun: polish, wax, cleaners and air fresheners from Liqui Moly, Waxpol, Bardahl, Motul, Uno Minda, Castrol and Galio.',
    faqs: [
      { q: 'Which polish or cleaner should I use?', a: `It depends on the paint, the glass or the part you want to clean. ${ask}` },
      deliver('car care products'),
      hours,
    ],
  },
  'cleaners-polish': {
    intro: 'Car polish, wax and cleaners in Dehradun from Liqui Moly, Waxpol, Bardahl, Motul, Uno Minda and Castrol. Ask us which one suits your job.',
    faqs: [deliver('car polish and cleaners'), hours],
  },
  'fog-lamps': {
    intro: 'Fog lamps for cars in Dehradun from Lumax, Uno Minda and KK Lighting. Pick your car to see the fog lamps listed for it.',
    faqs: [fits('fog lamp'), deliver('fog lamps'), hours],
  },
  bulbs: {
    intro: 'Headlight, indicator and other car bulbs in Dehradun from Osram, Philips, Lumax and Uno Minda. Tell us the bulb type, such as H4 or H7, or your car model.',
    faqs: [fits('bulb', ' The bulb type is also printed on the old bulb.'), deliver('bulbs'), hours],
  },
  'led-bulbs': {
    intro: 'LED bulbs for cars in Dehradun from Philips, Osram, Lumax, Uno Minda and Blaupunkt. Tell us the bulb type or your car model.',
    faqs: [fits('LED bulb'), deliver('LED bulbs'), hours],
  },
  'tail-lights': {
    intro: 'Tail lights for cars in Dehradun from Lumax, KK Lighting and Uno Minda. Pick your car, then check the left or right side.',
    faqs: [fits('tail light'), genuine('tail lights'), deliver('tail lights'), hours],
  },
  horns: {
    intro: 'Car horns in Dehradun from Hella, Bosch, Uno Minda, Valeo and Blaupunkt. Ask us which horn and relay suit your car.',
    faqs: [deliver('car horns'), hours],
  },
  'shock-absorbers': {
    intro: 'Shock absorbers for cars in Dehradun from Gabriel. Pick your car, then check the front or rear position.',
    faqs: [fits('shock absorber'), genuine('shock absorbers'), deliver('shock absorbers'), hours],
  },
  'air-filters': {
    intro: 'Air filters for cars in Dehradun from ZIP, Bosch, Sofima, Mahle and Uno Minda. Pick your car to see the filters listed for it.',
    faqs: [fits('air filter'), deliver('air filters'), hours],
  },
  'cabin-filters': {
    intro: 'Cabin and AC filters for cars in Dehradun from ZIP, Bosch, Sofima, Uno Minda and Mahle. Pick your car to see the filters listed for it.',
    faqs: [fits('cabin filter'), deliver('cabin filters'), hours],
  },
  coolant: {
    intro: 'Coolant for cars in Dehradun from Motul, Waxpol, Castrol, Liqui Moly, Servo and more. Use the type your car manual asks for, or ask us.',
    faqs: [deliver('coolant'), hours],
  },
};

/** FAQPage JSON-LD for the given questions. The text is the same text the page shows. */
export function faqPage(items: readonly Faq[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}

/**
 * /car-battery copy (battery finder page). Only confirmed facts, all from shop.ts: the shop changes the
 * battery for you (mostly Amaron, Exide or Bosch, other brands on request), jump start help 24x7 anywhere
 * in Dehradun, the jump-start team can test the battery and fit a new one on the spot, delivery.
 * No prices, no fitting-is-free claim, no times, no warranty promise.
 */
export const carBatteryCopy = {
  title: 'Car battery in Dehradun: Amaron, Exide, Bosch',
  description: 'Car battery in Dehradun, fitted for you at Raghav Motors, Rajpur Road. Mostly Amaron, Exide and Bosch, other brands on request. Pick your car.',
  h1: 'Car battery in Dehradun',
  lead: 'Pick your car to see the batteries that fit it. We can fit the new one for you.',
  faqs: [
    { q: 'Which car battery fits my car?', a: `It depends on the car and its engine. Pick your car on this page to see the batteries listed for it. ${ask}` },
    { q: 'Which battery brands do you have?', a: 'Mostly Amaron, Exide and Bosch, and other brands on request. Tell us if you want a particular brand, or send your car and we will help you pick.' },
    { q: 'Can you fit the new battery?', a: `Yes. ${batteryService.text}` },
    { q: 'My car will not start. Can you help?', a: `Yes. ${jumpStart.pointer} The jump-start team can test the battery and fit a new one on the spot. Call or WhatsApp the shop and tell us where you are.` },
    deliver('car batteries'),
    { q: 'How do I get the price?', a: 'Prices are not listed online. Send your car make, model and year on WhatsApp, or call the shop.' },
  ] as Faq[],
};
