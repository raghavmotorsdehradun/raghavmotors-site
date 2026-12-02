/**
 * Copy for /services/<slug> (local SEO). Facts only: the service lines in src/content/shop.ts
 * (confirmed by the owner), the shop's hours and address from settings, help 24x7, rangeLine.
 * No prices, times, warranties, pickup or drop, mechanic counts, paint brands or insurance claims,
 * and nothing about where the work is done: the shop on Rajpur Road is the place to contact.
 */
import { jumpStart, rangeLine, services } from './shop';
import type { Faq } from './seo-copy';

export interface ServiceCopy {
  slug: string;
  /** H1. */
  h1: string;
  /** <title> (the layout adds the shop name). */
  title: string;
  /** What the person types on WhatsApp, after "I need ". */
  need: string;
  /** Short line under the H1. */
  lead: string;
  /** Related category slugs (regex on the real catalogue slugs) and brand slugs. */
  categories: RegExp[];
  brands: string[];
  jump?: boolean;
  /** Service specific questions (the common ones are added by faqsFor). */
  faqs: (text: string) => Faq[];
}

export const serviceCopy: ServiceCopy[] = [
  {
    slug: 'car-service',
    h1: 'Car service and maintenance in Dehradun',
    title: 'Car service and maintenance in Dehradun',
    need: 'car service and maintenance',
    lead: 'Oil and filter changes, brakes and regular servicing.',
    categories: [/oil/, /filter/, /^brakes?$/],
    brands: [],
    faqs: (text) => [
      { q: 'What does car service and maintenance include?', a: text },
      { q: 'Do you have the parts for my car?', a: `${rangeLine} Tell us your car and what it needs, and we will help you pick.` },
    ],
  },
  {
    slug: 'denting-painting',
    h1: 'Denting and painting in Dehradun',
    title: 'Denting and painting in Dehradun',
    need: 'denting and painting',
    lead: 'Dent repair and paintwork after a scrape or knock.',
    categories: [],
    brands: [],
    faqs: (text) => [
      { q: 'What denting and painting do you do?', a: text },
      { q: 'How do I show you the damage?', a: 'Send photos of your car on WhatsApp, with the make, model and year, or call the shop.' },
    ],
  },
  {
    slug: 'battery-replacement',
    h1: 'Car battery replacement in Dehradun',
    title: 'Car battery replacement in Dehradun',
    need: 'a car battery change',
    lead: 'Amaron and Exide batteries, changed for you.',
    categories: [/batter/],
    brands: ['amaron', 'exide'],
    jump: true,
    faqs: (text) => [
      { q: 'Can you change my car battery?', a: text },
      { q: 'Which battery is right for my car?', a: 'It depends on the car and its engine. Send us your car make, model and year on WhatsApp and we will help you pick.' },
      { q: 'My car will not start. Can I get a jump start?', a: `Yes. ${jumpStart.pointer} Call or WhatsApp the shop and tell us where you are.` },
    ],
  },
  {
    slug: 'roadside-help',
    h1: 'Roadside help in Dehradun',
    title: 'Roadside assistance in Dehradun',
    need: 'roadside help',
    lead: 'A mechanic and the parts needed when your car is stuck.',
    categories: [],
    brands: [],
    jump: true,
    faqs: (text) => [
      { q: 'Do you come to my car?', a: `Yes. ${text}` },
      { q: 'What if my car will not start?', a: `${jumpStart.pointer} Call or WhatsApp the shop and tell us where you are.` },
    ],
  },
];

export const serviceBySlug = (slug: string | undefined) => serviceCopy.find((s) => s.slug === slug);

/** The service's own questions, then the ones every service page answers. */
export function faqsFor(c: ServiceCopy, ctx: { hours: string; address: string }): Faq[] {
  const text = services.find((s) => s.slug === c.slug)!.text;
  return [
    ...c.faqs(text),
    { q: `How do I ask about ${c.need}?`, a: 'Message the shop on WhatsApp or call. Tell us your car (make, model, year) and what you need.' },
    { q: 'When is the shop open?', a: `${ctx.hours}. The shop is at ${ctx.address}, Dehradun. Help is available 24x7 on call or WhatsApp.` },
  ];
}
