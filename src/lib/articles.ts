/**
 * Car guides: data helpers shared by the /articles pages, the sitemap and llms.txt.
 * Articles are Markdown files in src/content/articles (schema: src/content.config.ts).
 * Drafts (draft: true) are hidden in production builds; `astro dev` and PUBLIC_SHOW_DRAFTS=true show them.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { ARTICLE_TOPICS, type ArticleTopic } from './article-topics';
import { ARTICLES_URL, absoluteUrl } from './config';
import { img } from './img';

export { ARTICLE_TOPICS };
export type { ArticleTopic };
export type Article = CollectionEntry<'articles'>;

export const TOPIC_ORDER = Object.keys(ARTICLE_TOPICS) as ArticleTopic[];
export const isTopic = (t: string): t is ArticleTopic => t in ARTICLE_TOPICS;

export const TYPE_LABEL: Record<Article['data']['type'], string> = {
  guide: 'Guide',
  troubleshooting: 'Troubleshooting',
  'how-to': 'How-to',
  buying: 'Buying guide',
  explainer: 'Explainer',
};

/** Pages of the main shop an article may point to (frontmatter shopLink), with a short label. */
export const SHOP_LINK_LABEL: Record<string, string> = {
  '/jump-start': 'Jump start help, day or night',
  '/services/car-service': 'Car service at the shop',
  '/services/denting-painting': 'Denting and painting',
  '/services/battery-replacement': 'Battery replacement',
  '/car-battery': 'Find a battery for your car',
  '/services/roadside-help': 'Roadside help',
  '/request': "Can't find your part? Ask us",
  '/delivery': 'Delivery areas',
};

const showDrafts = import.meta.env.DEV || import.meta.env.PUBLIC_SHOW_DRAFTS === 'true';

let cached: Promise<Article[]> | undefined;
/** All visible articles, newest first (updated date counts). */
export function getArticles(): Promise<Article[]> {
  cached ??= getCollection('articles', (a) => showDrafts || !a.data.draft).then((list) =>
    list.sort((a, b) => stamp(b) - stamp(a) || a.id.localeCompare(b.id)),
  );
  return cached;
}
const stamp = (a: Article) => (a.data.updated ?? a.data.published).getTime();

export function wordCount(body: string | undefined): number {
  return (body ?? '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/[#>*_`|\-]+/g, ' ').split(/\s+/).filter(Boolean).length;
}
/** Reading time in whole minutes at about 200 words a minute (never below 1). */
export const readingMinutes = (a: Article) => Math.max(1, Math.round(wordCount(a.body) / 200));

export const byTopic = (all: Article[], t: ArticleTopic) => all.filter((a) => a.data.topic === t);

/** Featured first (newest first), then the newest others, `n` in all. */
export function featured(all: Article[], n: number): Article[] {
  const f = all.filter((a) => a.data.featured);
  return [...f, ...all.filter((a) => !a.data.featured)].slice(0, n);
}

/** Related: the frontmatter list (existing slugs only), then the rest of the same topic. */
export function relatedTo(all: Article[], a: Article, n = 4): Article[] {
  const bySlug = new Map(all.map((x) => [x.id, x]));
  const out: Article[] = [];
  for (const id of a.data.related) { const r = bySlug.get(id); if (r && r.id !== a.id && !out.includes(r)) out.push(r); }
  for (const r of all) { if (out.length >= n) break; if (r.data.topic === a.data.topic && r.id !== a.id && !out.includes(r)) out.push(r); }
  return out.slice(0, n);
}

/** Hero srcset from the -1200 path: -400, -800 and -1200 files exist for every photo. */
export function heroSet(src: string) {
  const at = (w: number) => img(src.replace(/-1200\.webp$/, `-${w}.webp`));
  const big = img(src);
  return { src: big, srcset: `${at(400)} 400w, ${at(800)} 800w, ${big} 1200w`, small: at(400) };
}

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const fmtDate = (d: Date) => dateFmt.format(d);
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** Absolute address of a guides page for canonical links and structured data. */
export const guidesAbsolute = (sub: string) => (ARTICLES_URL ? ARTICLES_URL + (sub || '/') : absoluteUrl('/articles' + sub));
/** Absolute address of a file under /articles (photos). Files are served by whichever host the page is on. */
export const guidesFile = (path: string) => (img(path) !== path ? img(path) : ARTICLES_URL ? ARTICLES_URL + path : absoluteUrl(path));

/** Small JSON for the client-side search: one row per article. */
export function searchRows(all: Article[], href: (slug: string) => string) {
  return all.map((a) => ({
    t: a.data.title,
    d: a.data.description,
    g: a.data.tags.join(' '),
    k: ARTICLE_TOPICS[a.data.topic].name,
    u: href(a.id),
  }));
}

/** Plain DIY label for the frontmatter difficulty. */
export const DIY_LEVEL: Record<string, string> = {
  'Anyone can check': 'Easy',
  'Basic tools': 'Basic tools',
  'Workshop job': 'Workshop job',
};

/**
 * Guides that fit a main-site page, for the small "Guides" pointers on shop pages.
 * Order: explicit slugs, then articles whose shopLink is `shopLink`, then articles sharing a shopCategory,
 * then (when a category slug is the drawing of a guides topic) that topic's newest guides.
 */
export function guidesFor(
  all: Article[],
  opts: { slugs?: string[]; shopLink?: string; categories?: (string | null | undefined)[]; n?: number },
): Article[] {
  const n = opts.n ?? 3;
  const out: Article[] = [];
  const add = (a?: Article) => { if (a && !out.includes(a)) out.push(a); };
  for (const s of opts.slugs ?? []) add(all.find((a) => a.id === s));
  if (opts.shopLink) all.filter((a) => a.data.shopLink === opts.shopLink).forEach(add);
  const cats = (opts.categories ?? []).filter((c): c is string => !!c);
  if (cats.length) {
    for (const c of cats) all.filter((a) => a.data.shopCategories.includes(c)).forEach(add);
    for (const c of cats) {
      const t = (Object.keys(ARTICLE_TOPICS) as ArticleTopic[]).find((k) => ARTICLE_TOPICS[k].art === c);
      if (t) all.filter((a) => a.data.topic === t).forEach(add);
    }
  }
  return out.slice(0, n);
}
