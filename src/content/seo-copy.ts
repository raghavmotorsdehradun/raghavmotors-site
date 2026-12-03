/**
 * Plain intro text and FAQs for the main category pages, written so search and AI answers
 * ("car battery Dehradun", "engine oil Dehradun") can quote them. Real facts only, taken from
 * src/content/shop.ts (delivery, rangeLine, services). No prices, no warranty or stock promises,
 * no sourcing language. A brand is named only where the catalogue
 * (src/lib/data/catalogue.gen.json) has products of that brand in that category; re-check
 * when the catalogue changes. Keyed by category slug (top categories and key types).
 */
import { delivery, rangeLine, services } from './shop';

export interface Faq { q: string; a: string }
export interface CategoryCopy { intro: string; faqs: Faq[] }

const list = (xs: readonly string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : (xs[0] ?? ''));
const batteryService = services.find((s) => s.name === 'Battery change and replacement')!;
const accessories = services.find((s) => s.name === 'Accessories and car care products')!;

/** "Yes, we deliver in Dehradun. We also send parts to ... Other places on request." Built from shop.ts. */
const deliverAnswer = `Yes, we deliver in ${delivery.local}. We also send parts to ${list(delivery.sentTo)}. ${delivery.otherText}`;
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
    intro: 'Car batteries for cars in Dehradun: mostly Amaron, Exide and Bosch, with Uno Minda and other brands on request. Send your car model and we will tell you which battery suits it.',
    faqs: [
      fits('car battery', ' The right battery depends on the car and its engine.'),
      { q: 'Do you fit the new battery?', a: `Yes. ${batteryService.text}` },
      deliver('car batteries'),
      hours,
    ],
  },
  'car-accessories': {
    intro: 'Car accessories in Dehradun: floor mats, car covers, gadgets and more, from Galio, Uno Minda and other brands. Visit the shop on Rajpur Road or ask on WhatsApp.',
    faqs: [
      { q: 'What car accessories do you sell?', a: `${accessories.text} Browse the list on this page, or ask us if you cannot see what you need.` },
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
    intro: 'Brake pads for cars in Dehradun from Bosch, TVS Girling, Gabriel, Valeo and Uno Minda. Pick your car, then check the front or rear position.',
    faqs: [
      fits('brake pad', ' Front and rear pads are different, so check the position on the part.'),
      genuine('brake pads'),
      deliver('brake pads'),
    ],
  },
  filters: {
    intro: 'Air, cabin, oil and fuel filters for cars in Dehradun, from ZIP, Bosch and Uno Minda. Pick your car to see the filters listed for it.',
    faqs: [
      fits('filter'),
      { q: 'Which filters does a car have?', a: 'Most cars use an air filter, a cabin filter, an oil filter and a fuel filter. Each has its own page here.' },
      genuine('filters'),
      deliver('filters'),
    ],
  },
  lighting: {
    intro: 'Headlights, tail lights, bulbs and fog lamps for cars in Dehradun, from Lumax, Osram, Philips, Uno Minda and more. Pick your car to see what fits.',
    faqs: [
      fits('light or bulb', " Match the bulb type to your car's lamp."),
      genuine('lights'),
      deliver('car lights'),
    ],
  },
  headlights: {
    intro: 'Headlights for cars in Dehradun from Lumax, Uno Minda and Valeo. Pick your car to see the headlights listed for it.',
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
    intro: 'Fan and drive belts and timing belts for cars in Dehradun, from Optibelt. Match the belt number to your engine, or ask us.',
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
};

/** FAQPage JSON-LD for the given questions. The text is the same text the page shows. */
export function faqPage(items: readonly Faq[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}
