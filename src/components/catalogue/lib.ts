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
import { GENERAL_FIT, carFullName, fitDetail, fitSummary } from '../../lib/format';
import { categoryPhoto } from '../../lib/category-photo';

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
  // Slugs are lower case: "/category/Brakes" (typed, or a link written by hand) goes to "/category/brakes", not to a 404.
  let path = url.pathname.toLowerCase();
  if (path.length > 1 && path.endsWith('/')) path = path.replace(/\/+$/, '') || '/';
  return path !== url.pathname ? path + url.search : null;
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

/* ---------- A search with no results ---------- */

/** Where to go instead of an empty page: "mirror swift" -> "All Swift parts" and "Mirrors" (no counts). */
export async function searchHelp(data: DataSource, makes: MakeWithModels[], q: string): Promise<{ label: string; href: string }[]> {
  const n = q && data.namedInQuery ? await data.namedInQuery(q) : null;
  if (!n) return [];
  const out: { label: string; href: string }[] = [];
  const hit = n.modelId ? makes.flatMap((make) => make.models.filter((m) => m.id === n.modelId).map((model) => ({ make, model })))[0] : undefined;
  if (hit) {
    const here = routes.model(hit.make.slug, hit.model.slug);
    if (n.kind && n.both) out.push({ label: `${n.kind.name} for ${hit.model.name}`, href: withQuery(here, { category: n.kind.slug }) });
    out.push({ label: `All ${hit.model.name} parts`, href: here });
  }
  if (n.kind && !n.both) out.push({ label: n.kind.name, href: routes.category(n.kind.slug) });
  return out;
}

/* ---------- Duplicate rows ---------- */

/**
 * Drops rows a visitor could not tell apart: the same name with the same spec and the same "Fits ..."
 * line. The first one (the best ranked) stays. `prefer` is the car model names named first in that line.
 * `byPart`: keep rows with their own part number (the tiles show it, see tileLines).
 */
export function dropLookAlikes(items: ProductSummary[], prefer: string[] = [], byPart = false): ProductSummary[] {
  const seen = new Set<string>();
  return items.filter((p) => {
    const key = [p.name, p.keySpec ?? '', p.packLabel ?? '', p.isUniversal ? 'general' : fitSummary(p.fitments, { prefer, show: 2 }), byPart ? p.partNumber ?? '' : ''].join('|').toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * The fit line of each tile in a list, and a part number for the tiles that would still read the same
 * (garv, 23 Dec 2026: five "TVS Girling Brake Pad Kit" tiles in a row, all "Fits Swift").
 * With a car chosen (or a part for one car only) the line carries that car's years and variant.
 */
export function tileLines(items: ProductSummary[], car: { slug: string; name: string } | null): { fits: string | null; partNo: string | null }[] {
  const flat = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const lines = items.map((p) => {
    if (p.isUniversal) return GENERAL_FIT;
    const names = new Set(p.fitments.map((f) => f.model));
    const own = car ? p.fitments.filter((f) => f.modelSlug === car.slug && f.model === car.name) : names.size === 1 ? p.fitments : [];
    const detail = own.length && own[0]!.model ? fitDetail(own) : '';
    if (detail) return `Fits ${own[0]!.model} ${detail}`;
    const s = fitSummary(p.fitments, { prefer: car ? [car.name] : [], show: car ? 1 : 2 });
    return s ? `Fits ${s}` : null;
  });
  // "Fits Swift +2" and "Fits Swift +3" say the same thing to the owner of a Swift
  const keys = items.map((p, i) => [p.name, p.keySpec ?? '', p.packLabel ?? '', (lines[i] ?? p.fitNote ?? '').replace(/ \+\d+$/, '')].join('|').toLowerCase());
  const seen = new Map<string, number>();
  for (const k of keys) seen.set(k, (seen.get(k) ?? 0) + 1);
  return items.map((p, i) => ({
    fits: lines[i]!,
    partNo: p.partNumber && seen.get(keys[i]!)! > 1 && !flat(p.name).includes(flat(p.partNumber)) ? p.partNumber : null,
  }));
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

/* ---------- Category photos ---------- */

/**
 * The real photo (400 px URL) for a category or type (src/lib/category-photo.ts). Kept under the old name
 * for the pages that call it; a real `image_path` on the category (site-images bucket) always wins there.
 */
export function sampleDrawing(slug: string, parentSlug?: string | null): string {
  return categoryPhoto(slug, parentSlug);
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
