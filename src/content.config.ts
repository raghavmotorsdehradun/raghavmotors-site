/**
 * Content collections. `articles` = the car guides section (/articles on the main host, and the
 * articles.<domain> sub-site once the domain exists). One Markdown file per article in
 * src/content/articles/<slug>.md. Template and writing rules: docs/articles/brief.md.
 */
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

import { ARTICLE_TOPICS, type ArticleTopic } from './lib/article-topics';

export { ARTICLE_TOPICS };
export type { ArticleTopic };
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
