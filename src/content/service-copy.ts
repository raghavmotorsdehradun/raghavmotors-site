/**
 * Copy for /services/<slug> (local SEO). Facts only: the service lines in src/content/shop.ts
 * (confirmed by the owner), the shop's hours and address from settings, help 24x7, rangeLine.
 * No prices, times, warranties, pickup or drop, mechanic counts, paint brands or insurance claims,
 * and nothing about where the work is done: the shop on Rajpur Road is the place to contact.
 * Owner, 3 Dec 2026: plain, simple English. Say the specific thing once; no filler, no stuffing
 * "Dehradun" into every line (the title, the lead and one answer are enough).
 */
import { jumpStart, rangeLine } from './shop';
import type { Faq } from './seo-copy';

export interface ServiceCopy {
  slug: string;
  /** Short H1, like "Jump start" and "Request a part" (owner, 3 Dec 2026: clean headings). */
  h1: string;
  /** <title> (the layout adds the shop name). Keeps the search phrase with "Dehradun". */
  title: string;
  /** What the person types on WhatsApp, after "I need ". */
  need: string;
  /** Optional tile line (Services and Other services) when shop.ts `short` is too long for one line. */
  tile?: string;
  /** One plain sentence under the H1 (also the start of the meta description). */
  lead: string;
  /** What the job covers: short lines, shown as a ticked list. */
  points: string[];
  /** One or two plain sentences on how to ask. */
  how: string;
  /** Photo: public/photos/<photo>-{720,1200,1600}.webp (Pexels, see CREDITS.txt) and its alt text. A new photo needs a new name (cached 30 days). */
  photo: { name: string; alt: string; position?: string };
  /** Related category slugs (regex on the real catalogue slugs) and brand slugs. */
  categories: RegExp[];
  brands: string[];
  jump?: boolean;
  /** Real reviews about this job (exact words from reviews.ts) and the shop's own reels (instagram.ts). None yet: leave it out. */
  proof?: { quotes: { name: string; quote: string }[]; jobs?: string[] };
  /** Service specific questions (the common ones are added by faqsFor). */
  faqs: Faq[];
}

export const serviceCopy: ServiceCopy[] = [
  {
    slug: 'car-service',
    h1: 'Car service',
    title: 'Car repair and service in Dehradun',
    need: 'a car service',
    lead: 'Repairs and regular servicing: oil, filters and brakes.',
    points: ['Engine oil and oil filter change', 'Air and cabin filter change', 'Brake pads and brake check', 'Full service when it is due'],
    how: "Send your car's make, model and year, and what it needs.",
    photo: { name: 'car-service-v3', alt: 'A car on a lift under bright lights in a modern service bay' },
    categories: [/oil/, /filter/, /^brakes?$/],
    brands: [],
    faqs: [
      { q: 'What does a car service include?', a: 'Engine oil and oil filter change, air and cabin filters, and a brake check, plus anything else your car is due for.' },
      { q: 'Do you have the parts for my car?', a: `${rangeLine} Tell us your car and we'll help you pick.` },
    ],
    proof: {
      quotes: [
        { name: 'Shaukin Ansari', quote: 'Got my car serviced and clutch plate change from them My car is very smooth now' },
        { name: 'Deepak Thapa', quote: 'I got my creta serviced from them I can feel the difference in my car after getting serviced from them' },
      ],
      jobs: ['DbGLKTzho9k', 'DeTefkHh42n'],
    },
  },
  {
    slug: 'denting-painting',
    h1: 'Denting and painting',
    title: 'Denting and painting in Dehradun',
    need: 'denting and painting',
    lead: 'Dent and scratch repair, and paintwork.',
    points: ['Dents in doors, bonnet and panels', 'Scratches and scrapes', 'Paint touch-ups and panel painting'],
    how: "Send photos of the damage with your car's make, model and year.",
    photo: { name: 'denting-painting-v2', alt: 'A spray gun over freshly painted car panels' },
    categories: [],
    brands: [],
    faqs: [
      { q: 'What kind of damage do you fix?', a: 'Dents, scratches and scrapes on the body, and the paintwork after them.' },
      { q: 'How do I show you the damage?', a: "Send a few photos on WhatsApp with your car's make, model and year, or call the shop." },
    ],
  },
  {
    slug: 'battery-replacement',
    h1: 'Battery change',
    title: 'Car battery replacement in Dehradun',
    need: 'a car battery change',
    tile: 'Amaron, Exide, Bosch and more.',
    lead: 'Car batteries in Dehradun, fitted for you.',
    points: ['Mostly Amaron, Exide and Bosch, other brands on request', 'The right battery for your car', 'Fitted for you', "Jump start if your car won't start, 24x7"],
    how: "Not sure which battery fits? Send your car's make, model and year.",
    photo: { name: 'battery-replacement', alt: 'A car battery in the engine bay' },
    categories: [/batter/],
    brands: ['amaron', 'exide'],
    jump: true,
    faqs: [
      { q: 'Which battery is right for my car?', a: "It depends on the car and its engine. We mostly fit Amaron, Exide and Bosch, and other brands on request. Send us the make, model and year and we'll tell you." },
      { q: "My car won't start. Can you help?", a: `Yes. ${jumpStart.pointer} Call or WhatsApp us and tell us where you are.` },
    ],
    proof: {
      quotes: [
        { name: 'Abhijeet Mishra', quote: 'They replaced the battery promptly despite the bad weather' },
        { name: 'Rishu Kanojia', quote: 'they installed the battery at my doorstep' },
      ],
      jobs: ['DYNY6wAzK5r', 'Dfoj54KNTBu'],
    },
  },
  {
    slug: 'roadside-help',
    h1: 'Roadside help',
    title: 'Roadside assistance in Dehradun',
    need: 'roadside help',
    lead: 'Car stuck? A mechanic comes to you.',
    points: ['A mechanic comes to your car', 'Brings the parts your car needs', 'Jump start if the battery is flat, 24x7', 'Help on call or WhatsApp, 24x7'],
    how: 'Call or WhatsApp with your car and where you are.',
    photo: { name: 'roadside-help-v3', alt: 'A car stopped by the road with its bonnet open' },
    categories: [],
    brands: [],
    jump: true,
    faqs: [
      { q: 'Do you come to my car?', a: 'Yes. A mechanic comes to you with the parts your car needs.' },
      { q: "What if my car won't start?", a: `${jumpStart.pointer} Call or WhatsApp us and tell us where you are.` },
    ],
    proof: {
      quotes: [
        { name: 'Pragati arbps', quote: 'My car broke down unexpectedly at night. I found their number on Google, and they arrived very quickly.' },
        { name: 'Sanyam Grover', quote: 'they have helped me 2-3 times in very isolated locations with service and technicians as well' },
      ],
      jobs: ['DeWB1fJRZYT', 'DTM5gO-gW8d'],
    },
  },
];

export const serviceBySlug = (slug: string | undefined) => serviceCopy.find((s) => s.slug === slug);

/** The service's own questions, then the ones every service page answers. */
export function faqsFor(c: ServiceCopy, ctx: { hours: string; address: string; phones: string }): Faq[] {
  return [
    ...c.faqs,
    { q: 'How do I reach you?', a: `WhatsApp or call ${ctx.phones}. Tell us your car's make, model and year, and what you need.` },
    { q: 'When is the shop open?', a: `${ctx.hours}, at ${ctx.address}, Dehradun. Help is available 24x7 on call or WhatsApp.` },
  ];
}
