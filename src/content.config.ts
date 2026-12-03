/**
 * Content collections. `articles` = the car guides section (/articles on the main host, and the
 * articles.<domain> sub-site once the domain exists). One Markdown file per article in
 * src/content/articles/<slug>.md. Template and writing rules: docs/articles/brief.md.
 */
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

export const ARTICLE_TOPICS = {
  brakes: { name: 'Brakes', blurb: 'Pads, discs, fluid and the noises that tell you something is wrong.', art: 'brakes' },
  engine: { name: 'Engine and oil', blurb: 'Engine oil, fluids, belts and keeping the engine healthy.', art: 'engine-oil-fluids' },
  battery: { name: 'Battery and electrical', blurb: 'Batteries, starting, charging, fuses and wiring.', art: 'batteries' },
  cooling: { name: 'Cooling and AC', blurb: 'Coolant, radiators, overheating and air conditioning.', art: 'coolant' },
  suspension: { name: 'Suspension, steering and tyres', blurb: 'Shocks, bushes, alignment, wheels and tyres.', art: 'suspension-steering' },
  lights: { name: 'Lights and visibility', blurb: 'Headlights, bulbs, wipers and seeing clearly at night.', art: 'lighting' },
  filters: { name: 'Filters, fuel and ignition', blurb: 'Air, oil, fuel and cabin filters, spark plugs and fuel systems.', art: 'filters' },
  troubleshooting: { name: 'Troubleshooting', blurb: 'Start from the symptom and find the likely cause.', art: 'more-parts' },
  care: { name: 'Maintenance and care', blurb: 'Service schedules, seasonal care and keeping your car looking good.', art: 'car-care' },
  buying: { name: 'Buying guides', blurb: 'How to choose the right part or accessory for your car.', art: 'car-accessories' },
} as const;
export type ArticleTopic = keyof typeof ARTICLE_TOPICS;
const topicKeys = Object.keys(ARTICLE_TOPICS) as [ArticleTopic, ...ArticleTopic[]];

const image = z.object({
  src: z.string().regex(/^\/articles\/img\/[a-z0-9-]+-1200\.webp$/),
  alt: z.string().min(10),
  credit: z.string(),            // creator name as the source gives it
  license: z.string(),           // e.g. "CC BY 2.0", "CC BY-SA 4.0", "CC0", "Public Domain", "Pexels License"
  sourceUrl: z.string().url(),   // landing page of the photo (Flickr, Wikimedia Commons, Pexels...)
  caption: z.string().optional(),
});

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string().max(90),
    description: z.string().min(70).max(160),
    topic: z.enum(topicKeys),
    type: z.enum(['guide', 'troubleshooting', 'how-to', 'buying', 'explainer']),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    difficulty: z.enum(['Anyone can check', 'Basic tools', 'Workshop job']).optional(),
    quickAnswer: z.string().min(80).max(600),
    hero: image,
    tags: z.array(z.string()).max(8).default([]),
    /** Main-site category slugs (from src/lib/data/catalogue.gen.json) shown as "Parts for this job". */
    shopCategories: z.array(z.string()).max(4).default([]),
    /** Main-site service or page this article should point to, e.g. "/jump-start", "/services/car-service". */
    shopLink: z.string().startsWith('/').optional(),
    related: z.array(z.string()).max(4).default([]),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).min(3).max(6),
    sources: z.array(z.object({ title: z.string(), publisher: z.string(), url: z.string().url() })).min(3),
  }),
});

export const collections = { articles };
