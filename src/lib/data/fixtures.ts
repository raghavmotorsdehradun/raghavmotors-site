/**
 * SAMPLE fixture implementation of DataSource. Used when PUBLIC_SUPABASE_URL is not set.
 * Applies the same visibility rules as RLS (03_rls.sql): a product is live only when it is
 * visible, not deleted, has at least one photo and its category (and parent) is visible.
 */
import { imageUrl } from '../config';
import { carChoices, countCarParts } from './types';
import type {
  CategoryNode,
  CategoryRow,
  DataSource,
  Fitment,
  FitmentRow,
  MakeWithModels,
  ProductDetail,
  ProductQuery,
  ProductRow,
  ProductSummary,
} from './types';
import {
  SAMPLE_BRANDS,
  SAMPLE_CATEGORIES,
  SAMPLE_FITMENTS,
  SAMPLE_IMAGES,
  SAMPLE_MAKES,
  SAMPLE_MODELS,
  SAMPLE_PRODUCTS,
  SAMPLE_SETTINGS,
} from './sample-data';

const bySort = <T extends { sort_order: number; name: string }>(a: T, b: T) =>
  a.sort_order - b.sort_order || a.name.localeCompare(b.name);

const cat = (id: string) => SAMPLE_CATEGORIES.find((c) => c.id === id);
const categoryVisible = (c: CategoryRow | undefined): boolean =>
  !!c && c.is_visible && (!c.parent_id || !!cat(c.parent_id)?.is_visible);

const imagesOf = (pid: string) =>
  SAMPLE_IMAGES.filter((i) => i.product_id === pid).sort((a, b) => a.sort_order - b.sort_order);

const isLive = (p: ProductRow) => p.is_visible && imagesOf(p.id).length > 0 && categoryVisible(cat(p.category_id));
const live = () => SAMPLE_PRODUCTS.filter(isLive);

export const normPart = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

function fitment(f: FitmentRow): Fitment {
  const make = SAMPLE_MAKES.find((m) => m.id === f.make_id)!;
  const model = f.model_id ? SAMPLE_MODELS.find((m) => m.id === f.model_id) : undefined;
  return {
    make: make.name,
    makeSlug: make.slug,
    model: model?.name ?? null,
    modelSlug: model?.slug ?? null,
    yearFrom: f.year_from,
    yearTo: f.year_to,
    note: f.note,
  };
}
const fitmentsOf = (pid: string) => SAMPLE_FITMENTS.filter((f) => f.product_id === pid);

function summary(p: ProductRow): ProductSummary {
  const cover = imagesOf(p.id)[0];
  const brand = SAMPLE_BRANDS.find((b) => b.id === p.brand_id);
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    slug: p.slug,
    partNumber: p.part_number,
    stock: p.stock,
    brand: brand?.name ?? null,
    isUniversal: p.is_universal,
    thumb: cover ? { src: imageUrl(cover.path_thumb), width: 400, height: 400, alt: cover.alt || p.name } : null,
    cover: cover ? { src: imageUrl(cover.path_full), width: cover.width, height: cover.height, alt: cover.alt || p.name } : null,
    fitments: fitmentsOf(p.id).map(fitment),
  };
}

function searchText(p: ProductRow): string {
  const brand = SAMPLE_BRANDS.find((b) => b.id === p.brand_id)?.name ?? '';
  const c = cat(p.category_id);
  const pc = c?.parent_id ? cat(c.parent_id) : undefined;
  const cars = fitmentsOf(p.id)
    .map((f) => {
      const fm = fitment(f);
      return `${fm.make} ${fm.model ?? ''}`;
    })
    .join(' ');
  return [p.name, p.code, p.part_number ?? '', p.alt_part_numbers.join(' '), brand, c?.name, pc?.name, cars]
    .join(' ')
    .toLowerCase();
}

const STOP = new Set(['for', 'of', 'the', 'and', 'in', 'car']);

/** pg_trgm-style trigrams of one word: "  w " padding, as Postgres does. */
function trigrams(w: string): Set<string> {
  const padded = `  ${w} `;
  const out = new Set<string>();
  for (let i = 0; i + 3 <= padded.length; i++) out.add(padded.slice(i, i + 3));
  return out;
}

/** Approximates extensions.word_similarity(w, text): best share of w's trigrams found in one word of text. */
function wordSimilarity(w: string, text: string): number {
  const tw = trigrams(w);
  let best = 0;
  for (const token of text.split(/[^a-z0-9]+/)) {
    if (!token) continue;
    const tt = trigrams(token);
    let common = 0;
    tw.forEach((t) => { if (tt.has(t)) common++; });
    best = Math.max(best, common / tw.size);
  }
  return best;
}

/**
 * Stand-in for search_products() (supabase/migrations/*_functions.sql):
 *  - part number typed with or without dashes (4+ chars) matches part_numbers_norm
 *  - otherwise every word must appear in search_text; words WITHOUT digits may also
 *    match with small typos (word_similarity >= 0.5); words with digits must match exactly.
 * Uses the seed's own search_text / part_numbers_norm columns when present.
 */
function matches(p: ProductRow, q: string): { ok: boolean; exactPart: boolean } {
  const n = normPart(q);
  const pn = p.part_numbers_norm || normPart([p.part_number ?? '', ...p.alt_part_numbers].join(' '));
  const exactPart = n.length >= 4 && pn.includes(n);
  const words = q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2 && !STOP.has(w));
  if (words.length === 0) return { ok: true, exactPart: false };
  if (exactPart) return { ok: true, exactPart };
  const text = (p.search_text || searchText(p)).toLowerCase();
  const ok = words.every((w) => text.includes(w) || (!/[0-9]/.test(w) && wordSimilarity(w, text) >= 0.5));
  return { ok, exactPart: false };
}

function modelFilter(p: ProductRow, modelId: string): boolean {
  if (p.is_universal) return true;
  const makeOfModel = SAMPLE_MODELS.find((m) => m.id === modelId)?.make_id;
  return fitmentsOf(p.id).some((f) => f.model_id === modelId || (!f.model_id && f.make_id === makeOfModel));
}

function makesWithModels(): MakeWithModels[] {
  return [...SAMPLE_MAKES].sort(bySort).map((m) => ({
    ...m,
    models: SAMPLE_MODELS.filter((x) => x.make_id === m.id).sort(bySort),
  }));
}

function fixtureCarCounts() {
  const pairs: [string, string][] = [];
  for (const p of live()) for (const f of fitmentsOf(p.id)) if (f.model_id) pairs.push([p.id, f.model_id]);
  return countCarParts(pairs, new Map(SAMPLE_MODELS.map((m) => [m.id, m.make_id])));
}

export function createFixtureSource(): DataSource {
  return {
    mode: 'sample',
    async getSettings() {
      const { id: _id, updated_at: _u, ...pub } = SAMPLE_SETTINGS as typeof SAMPLE_SETTINGS & { id?: number; updated_at?: string };
      return pub;
    },
    async getCategoryTree(): Promise<CategoryNode[]> {
      return SAMPLE_CATEGORIES.filter((c) => !c.parent_id && c.is_visible)
        .sort(bySort)
        .map((c) => ({ ...c, children: SAMPLE_CATEGORIES.filter((x) => x.parent_id === c.id && x.is_visible).sort(bySort) }));
    },
    async getCategoryBySlug(slug) {
      const c = SAMPLE_CATEGORIES.find((x) => x.slug === slug);
      if (!c || !categoryVisible(c)) return null;
      const parent = c.parent_id ? (cat(c.parent_id) ?? null) : null;
      const top = parent ?? c;
      const children = SAMPLE_CATEGORIES.filter((x) => x.parent_id === top.id && x.is_visible).sort(bySort);
      return { category: c, parent, children };
    },
    async getBrands() {
      return [...SAMPLE_BRANDS].sort(bySort);
    },
    async getMakes() {
      return makesWithModels();
    },
    async getCarsWithParts() {
      return carChoices(makesWithModels(), fixtureCarCounts().models);
    },
    async getCarPartCounts() {
      return fixtureCarCounts();
    },
    async getHomeMakes() {
      return SAMPLE_MAKES.filter((m) => m.show_on_home).sort(bySort);
    },
    async getMakeBySlug(slug) {
      return makesWithModels().find((m) => m.slug === slug) ?? null;
    },
    async getFeatured(limit = 8) {
      return live()
        .filter((p) => p.is_featured)
        .sort((a, b) => a.featured_order - b.featured_order)
        .slice(0, limit)
        .map(summary);
    },
    async getBestsellers(limit = 12) {
      // No bestseller list in the SAMPLE data: the featured pick stands in.
      return live().filter((p) => p.is_featured).sort((a, b) => a.featured_order - b.featured_order).slice(0, limit).map(summary);
    },
    async listProducts({ q = '', categoryId, brandId, brandIds, modelId, limit = 24, offset = 0 }: ProductQuery) {
      const brandSet = brandIds?.length ? new Set(brandIds) : brandId ? new Set([brandId]) : null;
      const lim = Math.min(Math.max(limit, 1), 60);
      const rows = live()
        .map((p) => ({ p, m: matches(p, q) }))
        .filter(({ p, m }) => {
          if (!m.ok) return false;
          if (categoryId) {
            const c = cat(p.category_id);
            if (p.category_id !== categoryId && c?.parent_id !== categoryId) return false;
          }
          if (brandSet && !brandSet.has(p.brand_id ?? '')) return false;
          if (modelId && !modelFilter(p, modelId)) return false;
          return true;
        })
        .sort((a, b) => Number(b.m.exactPart) - Number(a.m.exactPart) || Number(b.p.is_featured) - Number(a.p.is_featured) || b.p.updated_at.localeCompare(a.p.updated_at));
      const page = rows.slice(offset, offset + lim + 1);
      return { items: page.slice(0, lim).map(({ p }) => summary(p)), hasMore: page.length > lim, total: rows.length };
    },
    async getFacets() {
      // Fixtures are for tests: brands without counts, no sizes, no type counts.
      return { brands: SAMPLE_BRANDS.map((b) => ({ id: b.id, count: null })), sizes: [], types: {}, tops: {} };
    },
    async getProductBySlug(slug): Promise<ProductDetail | null> {
      const p = live().find((x) => x.slug === slug);
      if (!p) return null;
      const c = cat(p.category_id)!;
      const pc = c.parent_id ? cat(c.parent_id) : undefined;
      const brand = SAMPLE_BRANDS.find((b) => b.id === p.brand_id);
      return {
        ...summary(p),
        description: p.description,
        specs: (p as { specs?: Record<string, string | number | null> }).specs ?? {},
        altPartNumbers: p.alt_part_numbers,
        brandIsOem: brand?.is_oem ?? false,
        category: { id: c.id, name: c.name, slug: c.slug },
        parentCategory: pc ? { id: pc.id, name: pc.name, slug: pc.slug } : null,
        images: imagesOf(p.id).map((i) => ({ src: imageUrl(i.path_full), width: i.width, height: i.height, alt: i.alt || p.name })),
        modelIds: fitmentsOf(p.id).map((f) => f.model_id).filter((x): x is string => !!x),
        updatedAt: p.updated_at,
      };
    },
    async getAlternatives(product, limit = 6) {
      const me = live().find((p) => p.id === product.id);
      const pool = live().filter((p) => p.id !== product.id && p.category_id === product.category.id && p.brand_id !== (me?.brand_id ?? null));
      const shared = (p: (typeof pool)[number]) => fitmentsOf(p.id).some((f) => f.model_id && product.modelIds.includes(f.model_id));
      return pool.filter((p) => !product.modelIds.length || shared(p)).slice(0, limit).map(summary);
    },
    async getRelated(product, limit = 6) {
      const pool = live().filter((p) => p.id !== product.id && p.category_id === product.category.id);
      const shared = (p: ProductRow) => fitmentsOf(p.id).some((f) => f.model_id && product.modelIds.includes(f.model_id));
      let rows = [...pool.filter(shared), ...pool.filter((p) => !shared(p))];
      if (rows.length < limit && product.parentCategory) {
        const parentId = product.parentCategory.id;
        const more = live().filter(
          (p) => p.id !== product.id && !rows.includes(p) && cat(p.category_id)?.parent_id === parentId,
        );
        rows = [...rows, ...more];
      }
      return rows.slice(0, limit).map(summary);
    },
    async listProductSlugs() {
      return live().map((p) => ({ slug: p.slug, updatedAt: p.updated_at }));
    },
  };
}
