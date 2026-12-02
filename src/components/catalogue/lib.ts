/**
 * Catalogue helpers shared by the category, search, cars pages and /api/search.
 * Everything here reads through the data layer; no category, make or product is named in code.
 */
import type {
  BrandRow,
  CategoryPage,
  CategoryRow,
  DataSource,
  MakeWithModels,
  ProductSummary,
  CarModelRow,
  CarMakeRow,
} from '../../lib/data/types';
import { routes } from '../../lib/routes';
import { carFullName, fitSummary } from '../../lib/format';

export const PAGE_SIZE = 24;

/* ---------- URLs ---------- */

type QueryValue = string | number | null | undefined | false;

/** Build "/path?a=1&b=2", dropping empty values. An array repeats the key (?brand=a&brand=b). */
export function withQuery(path: string, params: Record<string, QueryValue | readonly QueryValue[]>): string {
  const sp = new URLSearchParams();
  for (const [k, raw] of Object.entries(params)) {
    for (const v of Array.isArray(raw) ? raw : [raw]) {
      if (v === null || v === undefined || v === false || v === '') continue;
      sp.append(k, String(v));
    }
  }
  const s = sp.toString();
  return s ? `${path}?${s}` : path;
}

/* ---------- Car (model) filter ---------- */

export interface CarPick {
  make: CarMakeRow;
  model: CarModelRow;
}

/**
 * `?model=<model-slug>`. Model slugs are unique per make only, so when two makes share a slug
 * the URL carries `<make-slug>~<model-slug>`. A plain slug resolves to the first make that has it.
 */
export function modelKey(makes: MakeWithModels[], make: { slug: string }, model: { slug: string }): string {
  const clash = makes.some((m) => m.slug !== make.slug && m.models.some((x) => x.slug === model.slug));
  return clash ? `${make.slug}~${model.slug}` : model.slug;
}

export function findModel(makes: MakeWithModels[], key: string | null | undefined): CarPick | null {
  if (!key) return null;
  const [a, b] = key.includes('~') ? key.split('~') : [null, key];
  for (const make of makes) {
    if (a && make.slug !== a) continue;
    const model = make.models.find((x) => x.slug === b);
    if (model) return { make, model };
  }
  return null;
}

/* ---------- Filters from the URL ---------- */

export interface Filters {
  q: string;
  category: CategoryPage | null;
  brand: BrandRow | null;
  car: CarPick | null;
}

/** Resolve ?category= ?brand= ?model= (slugs) to rows. Unknown or hidden values resolve to null. */
export async function resolveFilters(
  data: DataSource,
  p: { q?: string | null; category?: string | null; brand?: string | null; model?: string | null },
  pre?: { makes?: MakeWithModels[]; brands?: BrandRow[] },
): Promise<Filters> {
  const [makes, brands, category] = await Promise.all([
    pre?.makes ?? (p.model ? data.getMakes() : Promise.resolve([] as MakeWithModels[])),
    pre?.brands ?? (p.brand ? data.getBrands() : Promise.resolve([] as BrandRow[])),
    p.category ? data.getCategoryBySlug(p.category) : Promise.resolve(null),
  ]);
  return {
    q: cleanQuery(p.q),
    category,
    brand: p.brand ? (brands.find((b) => b.slug === p.brand) ?? null) : null,
    car: findModel(makes, p.model),
  };
}

/** ?brand=a&brand=b (also "a,b") resolved to known brands, in the order of the brand list. */
export function pickBrands(brands: BrandRow[], sp: URLSearchParams): BrandRow[] {
  const want = new Set(sp.getAll('brand').flatMap((v) => v.split(',')).map((v) => v.trim()).filter(Boolean));
  return brands.filter((b) => want.has(b.slug));
}

/** ?size=1 L&size=4 L, trimmed, at most 12. */
export function pickSizes(sp: URLSearchParams): string[] {
  return [...new Set(sp.getAll('size').map((v) => v.replace(/\s+/g, ' ').trim().slice(0, 24)).filter(Boolean))].slice(0, 12);
}

export function cleanQuery(q: string | null | undefined): string {
  return (q ?? '').replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
}

/** True when the query has a letter or digit. "%", emoji, "\\" and punctuation search for nothing. */
export const isSearchable = (q: string) => /[a-z0-9]/i.test(q);

/** "/categories/" -> "/categories" (with the query kept), so one URL has one address; null when already clean. */
export function withoutTrailingSlash(url: URL): string | null {
  return url.pathname.length > 1 && url.pathname.endsWith('/') ? url.pathname.replace(/\/+$/, '') + url.search : null;
}

/**
 * Where to send a request for a page past the end of a listing: the last page (or the first when
 * nothing matches), keeping the other filters. null when the page exists.
 */
export function pageOverflow(page: number, itemCount: number, total: number | null, size: number): number | null {
  if (page <= 1 || itemCount > 0) return null;
  if (total === null || total <= 0) return 1;
  const last = Math.max(1, Math.ceil(total / size));
  return page > last ? last : null;
}

export function pageNumber(raw: string | null): number {
  const n = Number.parseInt(raw ?? '1', 10);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 200) : 1;
}

/* ---------- Duplicate rows ---------- */

/**
 * Drops rows a visitor could not tell apart: the same name with the same spec and the same "Fits ..."
 * line. The first one (the best ranked) stays. `prefer` is the car model names named first in that line.
 */
export function dropLookAlikes(items: ProductSummary[], prefer: string[] = []): ProductSummary[] {
  const seen = new Set<string>();
  return items.filter((p) => {
    const key = [p.name, p.keySpec ?? '', p.packLabel ?? '', p.isUniversal ? 'general' : fitSummary(p.fitments, { prefer, show: 2 })].join('|').toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ---------- Titles ---------- */

/** Most common fitted model names among the products, e.g. ["Swift", "Dzire"]. */
export function topModels(items: ProductSummary[], n = 2): string[] {
  const count = new Map<string, number>();
  for (const p of items) {
    for (const name of new Set(p.fitments.map((f) => f.model).filter((x): x is string => !!x))) {
      count.set(name, (count.get(name) ?? 0) + 1);
    }
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([k]) => k);
}

/** "Brake Pads" or "Brake Pads for Maruti Suzuki Swift": stable for a category (never a car list that changes per page). */
export function listingTitle(name: string, car: string | null): string {
  return car ? `${name} for ${car}` : name;
}

/** "Maruti Suzuki Swift", "Maruti 800": the same name in chips, lists and titles. */
export function carName(c: CarPick): string {
  return carFullName(c.make.name, c.model.name);
}

/* ---------- Category art (SAMPLE drawings) ---------- */

/**
 * SAMPLE: until the shop has its own category photos, the header band shows one of the SAMPLE part
 * drawings in public/sample/, chosen by category slug, with a neutral fallback for any slug not listed.
 * A real `image_path` on the category (site-images bucket) always wins.
 */
const SAMPLE_DRAWINGS: Record<string, string> = {
  brakes: 'brake-disc',
  'brake-pads': 'brake-pads',
  'brake-discs': 'brake-disc',
  filters: 'oil-filter',
  'oil-filters': 'oil-filter',
  'air-filters': 'air-filter',
  'cabin-filters': 'cabin-filter',
  lighting: 'headlamp',
  headlamps: 'headlamp',
  bulbs: 'bulb',
  'fog-lamps': 'fog-lamp',
  suspension: 'shock',
  'shock-absorbers': 'shock',
  'stabiliser-links-and-bushes': 'link',
  electrical: 'battery',
  batteries: 'battery',
  'spark-plugs': 'spark-plug',
  accessories: 'floor-mat',
  'floor-mats': 'floor-mat',
  'seat-and-body-covers': 'seat-cover',
  'winter-care': 'scraper',
};

export function sampleDrawing(slug: string, parentSlug?: string | null): string {
  return `/sample/${SAMPLE_DRAWINGS[slug] ?? (parentSlug ? SAMPLE_DRAWINGS[parentSlug] : undefined) ?? 'part'}.svg`;
}

/** First category (in a list) that has at least one product for the base filter. Used for chips. */
export async function categoriesWithParts(
  data: DataSource,
  cats: CategoryRow[],
  base: { q?: string; brandId?: string | null; modelId?: string | null },
): Promise<CategoryRow[]> {
  const checks = await Promise.all(
    cats.map((c) => data.listProducts({ ...base, categoryId: c.id, limit: 1 }).then((r) => r.items.length > 0)),
  );
  return cats.filter((_, i) => checks[i]);
}

export const requestHref = (p: { part?: string; category?: string; q?: string }) => withQuery(routes.request, p);
