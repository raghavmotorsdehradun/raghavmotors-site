/**
 * REAL shop facts given by the owner (CLAUDE.md, "Owner's review rules", 28 Nov 2026, and the
 * project lead's notes). Not sample data. Pages read these from here, never retype them.
 * Anything not confirmed stays OUT. Never claim to be an authorised retailer or dealer (owner: not any more).
 */

/** Family story, one or two lines wherever it is shown. */
export const story = {
  short: 'Third-generation family business.',
  long:
    'It began about 50 years ago as Das Sons, opened by our grandfather. Our father started Raghav Motors in 2000, and today his son runs the shop.',
  /** For the small spec-style timeline on the home page. Years only where known. */
  timeline: [
    { mark: 'About 50 years ago', text: 'Das Sons, opened by our grandfather' },
    { mark: '2000', text: 'Raghav Motors, started by our father' },
    { mark: 'Today', text: 'Run by his son, the third generation' },
  ],
  /** Home "range" block (owner, 1 Dec 2026: many brands per part, from everyday to premium, and
   *  company-genuine parts too; plain words, no "approved maker", no price talk, never where parts
   *  come from). The brand names line is built from src/content/brands.ts. */
  rangeTitle: 'Pick the brand that suits you',
  rangeGenuine: 'plus genuine company parts.',
} as const;

/** Where parts go. Dehradun first: delivered. The rest: sent. */
export const delivery = {
  local: 'Dehradun',
  localText: 'Delivered across Dehradun.',
  sentTo: ['Mussoorie', 'Doiwala', 'Haridwar', 'Uttarkashi', 'Pauri Garhwal'],
  otherText: 'Other places on request.',
  /** One line for the home page (owner, review 3: don't list the towns there). */
  short: 'Across Dehradun, and further on request.',
} as const;

/** Footer line: where parts go, built from `delivery` (never retyped). */
export const deliveryLine = `${delivery.localText} Sent to ${delivery.sentTo.slice(0, -1).join(', ')} and ${delivery.sentTo[delivery.sentTo.length - 1]}.`;

/** Genuine company parts and many brands, budget to premium (owner's wording, 1 Dec 2026). */
export const rangeLine = 'Genuine company parts and many other brands, from budget to premium.';

/**
 * What the shop does besides selling parts. Parts stay the core of the site:
 * show these as a short, quiet list, never as a product section. `text` only where the owner
 * confirmed the detail; do not add descriptions that are not confirmed.
 * `short` is the home tile line: keep it to two lines on a 360 px phone (about 34 characters).
 */
export const services = [
  { name: 'Accessories and car care products', slug: 'accessories', text: 'Mats, rain visors, horns and car care.', short: 'Mats, visors, horns, car care.' },
  { name: 'Battery change and replacement', slug: 'battery-replacement', text: 'Amaron and Exide batteries, changed for you.', short: 'Amaron and Exide, fitted for you.' },
  { name: 'Service and maintenance', slug: 'car-service', text: 'Oil and filter changes, brakes and regular servicing.', short: 'Oil, filters, brakes, servicing.' },
  { name: 'Denting and painting', slug: 'denting-painting', text: 'Dent repair and paintwork after a scrape or knock.', short: 'Dents and paint after a knock.' },
  { name: 'Roadside help', slug: 'roadside-help', text: 'A mechanic and the parts needed when your car is stuck.', short: 'Mechanic and parts on the spot.' },
] as const;

/** Jump start (owner, 28 Nov 2026). "Starts at ₹600" is the ONLY price allowed on the site, and only on /jump-start. */
export const jumpStart = {
  pointer: 'Jump start help, 24x7, anywhere in Dehradun.',
  availability: 'Available 24x7',
  coverage: 'All of Dehradun',
  price: 'Starts at ₹600',
} as const;
