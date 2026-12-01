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
  /** Home "range" block: owner's own facts (genuine + company-approved makers, budget to premium),
   *  no price talk (QA COPY-03), never where parts come from. */
  rangeEyebrow: 'Two kinds of part',
  rangeTitle: 'Genuine, or from an approved maker',
  rangeKinds: [
    { name: 'Genuine', text: "The carmaker's own part, the same kind your car was built with." },
    { name: 'Approved maker', text: 'Made by companies the carmakers approve, from budget to premium.' },
  ],
  range: "Not sure which one you need? Tell us your car and where you drive it, in town, on the highway or up in the hills, and we'll help you choose.",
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

/**
 * What the shop does besides selling parts. Parts stay the core of the site:
 * show these as a short, quiet list, never as a product section. `text` only where the owner
 * confirmed the detail; do not add descriptions that are not confirmed.
 */
export const services = [
  { name: 'Accessories and car care products', text: 'Mats, rain visors, horns and car care.' },
  { name: 'Battery change and replacement', text: 'Amaron and Exide batteries, changed for you.' },
  { name: 'Service and maintenance', text: 'Oil and filter changes, brakes and regular servicing.' },
  { name: 'Denting and painting', text: 'Dent repair and paintwork after a scrape or knock.' },
  { name: 'Roadside help', text: 'A mechanic and the parts needed when your car is stuck.' },
] as const;

/** Jump start (owner, 28 Nov 2026). "Starts at ₹600" is the ONLY price allowed on the site, and only on /jump-start. */
export const jumpStart = {
  pointer: 'Jump start help, 24x7, anywhere in Dehradun.',
  availability: 'Available 24x7',
  coverage: 'All of Dehradun',
  price: 'Starts at ₹600',
} as const;
