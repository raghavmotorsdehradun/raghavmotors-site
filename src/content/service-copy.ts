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
  /** One plain sentence under the H1 (also the start of the meta description). */
  lead: string;
  /** What the job covers: short lines, shown as a ticked list. */
  points: string[];
  /** One or two plain sentences on how to ask. */
  how: string;
  /** Photo: public/photos/<photo>-{720,1200}.webp (Pexels, see CREDITS.txt) and its alt text. */
  photo: { name: string; alt: string; position?: string };
  /** Related category slugs (regex on the real catalogue slugs) and brand slugs. */
  categories: RegExp[];
  brands: string[];
  jump?: boolean;
  /** Service specific questions (the common ones are added by faqsFor). */
  faqs: Faq[];
}

export const serviceCopy: ServiceCopy[] = [
  {
    slug: 'car-service',
    h1: 'Car service',
    title: 'Car service and maintenance in Dehradun',
    need: 'a car service',
    lead: 'Regular servicing for your car in Dehradun: engine oil, filters and brakes.',
    points: ['Engine oil and oil filter change', 'Air and cabin filter change', 'Brake pads and brake check', 'Regular service when it is due'],
    how: "Tell us your car's make, model and year, and what it needs. We'll take it from there.",
    photo: { name: 'car-service', alt: 'A mechanic checking the brakes of a car on a lift', position: '50% 45%' },
    categories: [/oil/, /filter/, /^brakes?$/],
    brands: [],
    faqs: [
      { q: 'What does a car service include?', a: 'Engine oil and oil filter change, air and cabin filters, and a brake check, plus anything else your car is due for.' },
      { q: 'Do you have the parts for my car?', a: `${rangeLine} Tell us your car and we'll help you pick.` },
    ],
  },
  {
    slug: 'denting-painting',
    h1: 'Denting and painting',
    title: 'Denting and painting in Dehradun',
    need: 'denting and painting',
    lead: 'Dent repair and paintwork for cars in Dehradun, after a scrape, a knock or a small accident.',
    points: ['Dents in doors, bonnet and panels', 'Scratches and scrapes', 'Paint touch-ups and panel painting'],
    how: "Send a few photos of the damage on WhatsApp with your car's make, model and year. It's the quickest way for us to see what it needs.",
    photo: { name: 'denting-painting', alt: 'A dent being worked out of a car door panel' },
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
    lead: 'Amaron and Exide car batteries in Dehradun, changed for you.',
    points: ['Amaron and Exide batteries', 'The right battery for your car and engine', 'Changed for you', "Jump start if your car won't start, 24x7"],
    how: "Not sure which battery fits? Send us your car's make, model and year and we'll tell you.",
    photo: { name: 'battery-replacement', alt: 'A car battery in the engine bay' },
    categories: [/batter/],
    brands: ['amaron', 'exide'],
    jump: true,
    faqs: [
      { q: 'Which battery is right for my car?', a: "It depends on the car and its engine. Send us the make, model and year and we'll tell you." },
      { q: "My car won't start. Can you help?", a: `Yes. ${jumpStart.pointer} Call or WhatsApp us and tell us where you are.` },
    ],
  },
  {
    slug: 'roadside-help',
    h1: 'Roadside help',
    title: 'Roadside assistance in Dehradun',
    need: 'roadside help',
    lead: 'Car stuck on the road in Dehradun? We send a mechanic with the parts it needs.',
    points: ['A mechanic comes to your car', 'The parts it needs, brought along', 'Jump start if the battery is flat, 24x7', 'Help on call or WhatsApp, 24x7'],
    how: 'Call or WhatsApp us with your car and where you are. A location pin helps us find you faster.',
    photo: { name: 'roadside-help', alt: 'A car on a quiet road through green hills' },
    categories: [],
    brands: [],
    jump: true,
    faqs: [
      { q: 'Do you come to my car?', a: 'Yes. A mechanic comes to you with the parts your car needs.' },
      { q: "What if my car won't start?", a: `${jumpStart.pointer} Call or WhatsApp us and tell us where you are.` },
    ],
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
