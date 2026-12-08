/**
 * Supabase implementation of DataSource (anon key, RLS returns live rows only).
 * Queries follow admin-contract.md section 8. Runs on the server only: supabase-js is
 * never shipped to public pages.
 *
 * Untested against a real project (none exists yet). Typed with the backend's Database type;
 * embedded selects are cast to local shapes.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../database.types';
import { SUPABASE_ANON_KEY, SUPABASE_URL, imageUrl } from '../config';
import { carChoices, countCarParts, type CarPartCounts } from './types';
import { asSiteTheme } from '../theme';
import type {
  BrandRow,
  CarMakeRow,
  CarModelRow,
  CategoryNode,
  CategoryRow,
  DataSource,
  Fitment,
  MakeWithModels,
  ProductDetail,
  ProductRow,
  ProductSummary,
  ShopSettings,
} from './types';

interface ImgEmbed { path_thumb: string; path_full?: string; width?: number; height?: number; alt?: string | null; sort_order: number }
interface FitEmbed {
  year_from: number | null;
  year_to: number | null;
  note: string | null;
  model_id?: string | null;
  car_makes: { name: string; slug: string } | null;
  car_models: { name: string; slug: string } | null;
}
type ListRow = ProductRow & { brands: { name: string } | null; product_images: ImgEmbed[]; product_fitments: FitEmbed[] };

// '*' rather than a column list, so a column added later (site_theme, 20261208000100) never breaks this
// read on a database that does not have it yet; id and updated_at are dropped in getSettings().
const SETTINGS_SELECT = '*';
const CATEGORY_SELECT = 'id, parent_id, name, slug, description, image_path, sort_order, is_visible';
const LIST_SELECT =
  'id, code, name, slug, category_id, brand_id, part_number, stock, is_universal, is_featured, featured_order, updated_at, brands(name), product_images(path_thumb, path_full, width, height, sort_order, alt), product_fitments(year_from, year_to, note, model_id, car_makes(name, slug), car_models(name, slug))';

function fit(f: FitEmbed): Fitment {
  return {
    make: f.car_makes?.name ?? '',
    makeSlug: f.car_makes?.slug ?? '',
    model: f.car_models?.name ?? null,
    modelSlug: f.car_models?.slug ?? null,
    yearFrom: f.year_from,
    yearTo: f.year_to,
    note: f.note,
  };
}

/*
 * SAMPLE ONLY. The seeded SAMPLE catalogue's photo paths look like products/<id>/sample-N-1200.webp
 * and have no files in storage. Pointed at a database holding that catalogue, map them to the
 * SAMPLE drawings in public/sample/ (picked from the product name) so no image is broken.
 * Real photo paths never match this pattern and go through the /img proxy as before.
 */
const SAMPLE_PHOTO = /\/sample-\d+-\d+\.webp$/;
const SAMPLE_DRAWING: [RegExp, string][] = [
  [/brake pad/i, 'brake-pads'], [/brake disc/i, 'brake-disc'], [/oil filter/i, 'oil-filter'],
  [/air filter/i, 'air-filter'], [/cabin filter/i, 'cabin-filter'], [/headlamp/i, 'headlamp'],
  [/bulb/i, 'bulb'], [/fog lamp/i, 'fog-lamp'], [/shock/i, 'shock'], [/stabiliser|bush/i, 'link'],
  [/battery/i, 'battery'], [/spark plug/i, 'spark-plug'], [/floor mat/i, 'floor-mat'],
  [/body cover/i, 'body-cover'], [/seat cover/i, 'seat-cover'], [/scraper/i, 'scraper'],
];
function photoUrl(path: string, productName: string): string {
  if (!SAMPLE_PHOTO.test(path)) return imageUrl(path);
  const hit = SAMPLE_DRAWING.find(([re]) => re.test(productName));
  return imageUrl(`sample/${hit ? hit[1] : 'part'}.svg`);
}

function toSummary(r: ListRow): ProductSummary {
  const cover = [...(r.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    slug: r.slug,
    partNumber: r.part_number,
    stock: r.stock,
    brand: r.brands?.name ?? null,
    isUniversal: r.is_universal,
    thumb: cover ? { src: photoUrl(cover.path_thumb, r.name), width: 400, height: 400, alt: cover.alt || r.name } : null,
    cover: cover?.path_full ? { src: photoUrl(cover.path_full, r.name), width: cover.width ?? 1200, height: cover.height ?? 1200, alt: cover.alt || r.name } : null,
    fitments: (r.product_fitments ?? []).map(fit),
  };
}

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`Supabase ${what}: ${res.error.message}`);
  return res.data as T;
}

const bySort = <T extends { sort_order: number; name: string }>(a: T, b: T) =>
  a.sort_order - b.sort_order || a.name.localeCompare(b.name);

export function createSupabaseSource(): DataSource {
  const db: SupabaseClient<Database> = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  async function makesWithModels(): Promise<MakeWithModels[]> {
    const [makes, models] = await Promise.all([
      db.from('car_makes').select('id, name, slug, logo_path, show_on_home, sort_order').order('sort_order'),
      db.from('car_models').select('id, make_id, name, slug, year_from, year_to, sort_order').order('sort_order'),
    ]);
    const mk = must(makes, 'car_makes') as CarMakeRow[];
    const md = must(models, 'car_models') as CarModelRow[];
    return mk.sort(bySort).map((m) => ({ ...m, models: md.filter((x) => x.make_id === m.id).sort(bySort) }));
  }

  async function carPartCounts(): Promise<CarPartCounts> {
    // RLS only returns fitments of live products, so hidden or deleted products never count.
    // PostgREST caps a response at 1000 rows: read in pages.
    const pairs: [string, string][] = [];
    const modelsRes = db.from('car_models').select('id, make_id');
    for (let from = 0; ; from += 1000) {
      const res = await db.from('product_fitments').select('product_id, model_id').not('model_id', 'is', null).order('id').range(from, from + 999);
      const rows = must(res, 'product_fitments') as { product_id: string; model_id: string | null }[];
      for (const r of rows) if (r.model_id) pairs.push([r.product_id, r.model_id]);
      if (rows.length < 1000) break;
    }
    const md = must(await modelsRes, 'car_models') as { id: string; make_id: string }[];
    return countCarParts(pairs, new Map(md.map((m) => [m.id, m.make_id])));
  }

  async function search(q: string, f: { categoryId?: string | null; brandId?: string | null; modelId?: string | null }, limit: number, offset: number) {
    const res = await db
      .rpc('search_products', {
        q,
        p_category: f.categoryId ?? null,
        p_brand: f.brandId ?? null,
        p_model: f.modelId ?? null,
        p_limit: limit,
        p_offset: offset,
      })
      .select(LIST_SELECT);
    return (must(res, 'search_products') as unknown as ListRow[]) ?? [];
  }

  return {
    mode: 'supabase',
    async getSettings() {
      const res = await db.from('shop_settings').select(SETTINGS_SELECT).eq('id', 1).single();
      const { id: _id, updated_at: _u, ...row } = must(res, 'shop_settings') as unknown as ShopSettings & { id?: number; updated_at?: string };
      return { ...row, site_theme: asSiteTheme(row.site_theme) };
    },
    async getCategoryTree(): Promise<CategoryNode[]> {
      const res = await db.from('categories').select(CATEGORY_SELECT).order('sort_order');
      const all = (must(res, 'categories') as CategoryRow[]).filter((c) => c.is_visible);
      return all
        .filter((c) => !c.parent_id)
        .sort(bySort)
        .map((c) => ({ ...c, children: all.filter((x) => x.parent_id === c.id).sort(bySort) }));
    },
    async getCategoryBySlug(slug) {
      const res = await db.from('categories').select(CATEGORY_SELECT).eq('slug', slug).eq('is_visible', true).maybeSingle();
      const c = must(res, 'category') as CategoryRow | null;
      if (!c) return null;
      let parent: CategoryRow | null = null;
      if (c.parent_id) {
        const pr = await db.from('categories').select(CATEGORY_SELECT).eq('id', c.parent_id).maybeSingle();
        parent = must(pr, 'parent category') as CategoryRow | null;
        if (!parent?.is_visible) return null;
      }
      const top = parent ?? c;
      const kids = await db.from('categories').select(CATEGORY_SELECT).eq('parent_id', top.id).eq('is_visible', true).order('sort_order');
      return { category: c, parent, children: (must(kids, 'subcategories') as CategoryRow[]).sort(bySort) };
    },
    async getBrands() {
      const res = await db.from('brands').select('id, name, slug, is_oem, logo_path, sort_order').order('sort_order');
      return (must(res, 'brands') as BrandRow[]).sort(bySort);
    },
    getMakes: makesWithModels,
    async getCarsWithParts() {
      const [makes, counts] = await Promise.all([makesWithModels(), carPartCounts()]);
      return carChoices(makes, counts.models);
    },
    getCarPartCounts: carPartCounts,
    async getHomeMakes() {
      const res = await db.from('car_makes').select('id, name, slug, logo_path, show_on_home, sort_order').eq('show_on_home', true).order('sort_order');
      return (must(res, 'car_makes') as CarMakeRow[]).sort(bySort);
    },
    async getMakeBySlug(slug) {
      return (await makesWithModels()).find((m) => m.slug === slug) ?? null;
    },
    async getFeatured(limit = 8) {
      const res = await db.from('products').select(LIST_SELECT).eq('is_featured', true).order('featured_order').limit(limit);
      return (must(res, 'featured') as unknown as ListRow[]).map(toSummary);
    },
    async getBestsellers(limit = 12) {
      // No bestseller column in the database yet: the featured pick stands in.
      const res = await db.from('products').select(LIST_SELECT).eq('is_featured', true).order('featured_order').limit(limit);
      return (must(res, 'featured') as unknown as ListRow[]).map(toSummary);
    },
    async listProducts({ q = '', categoryId, brandId, brandIds, modelId, limit = 24, offset = 0 }) {
      const lim = Math.min(Math.max(limit, 1), 59);
      const ids = brandIds?.length ? brandIds : [brandId ?? null];
      if (ids.length === 1) {
        const rows = await search(q, { categoryId, brandId: ids[0], modelId }, lim + 1, offset);
        return { items: rows.slice(0, lim).map(toSummary), hasMore: rows.length > lim };
      }
      // Several brands: search_products takes one, so read each up to this page and merge in name order.
      // (Pack-size filtering needs product options in the database: not there yet, so `sizes` is ignored.)
      const per = await Promise.all(ids.map((b) => search(q, { categoryId, brandId: b, modelId }, offset + lim + 1, 0)));
      const all = per.flat().sort((a, b) => a.name.localeCompare(b.name));
      return { items: all.slice(offset, offset + lim).map(toSummary), hasMore: all.length > offset + lim };
    },
    async getFacets() {
      // No counting RPC yet: every brand, no counts; sizes need product options in the database.
      const res = await db.from('brands').select('id').order('sort_order');
      const rows = (must(res, 'brands') as { id: string }[]) ?? [];
      return { brands: rows.map((b) => ({ id: b.id, count: null })), sizes: [], types: {}, tops: {} };
    },
    async getProductBySlug(slug): Promise<ProductDetail | null> {
      const res = await db
        .from('products')
        .select(
          'id, code, name, slug, category_id, brand_id, part_number, alt_part_numbers, description, specs, stock, is_universal, is_featured, featured_order, updated_at, brands(name, is_oem), categories(id, name, slug, parent:parent_id(id, name, slug)), product_images(path_full, path_thumb, width, height, alt, sort_order), product_fitments(year_from, year_to, note, model_id, car_makes(name, slug), car_models(name, slug))',
        )
        .eq('slug', slug)
        .maybeSingle();
      type Row = ListRow & {
        description: string | null;
        specs: Record<string, string | number | null> | null;
        alt_part_numbers: string[];
        brands: { name: string; is_oem: boolean } | null;
        categories: { id: string; name: string; slug: string; parent: { id: string; name: string; slug: string } | null };
        product_images: (ImgEmbed & { path_full: string; width: number; height: number })[];
      };
      const r = must(res, 'product') as unknown as Row | null;
      if (!r) return null;
      const imgs = [...r.product_images].sort((a, b) => a.sort_order - b.sort_order);
      return {
        ...toSummary(r),
        description: r.description,
        specs: r.specs ?? {},
        altPartNumbers: r.alt_part_numbers ?? [],
        brandIsOem: r.brands?.is_oem ?? false,
        category: { id: r.categories.id, name: r.categories.name, slug: r.categories.slug },
        parentCategory: r.categories.parent,
        images: imgs.map((i) => ({ src: photoUrl(i.path_full, r.name), width: i.width, height: i.height, alt: i.alt || r.name })),
        modelIds: r.product_fitments.map((f) => f.model_id).filter((x): x is string => !!x),
        updatedAt: r.updated_at,
      };
    },
    async getAlternatives(product, limit = 6) {
      // Same subcategory, a different brand, sharing a fitted model (any brand will do for a part with no car links).
      const res = await db.from('products').select(LIST_SELECT).eq('category_id', product.category.id).neq('id', product.id).limit(120);
      const rows = must(res, 'alternatives') as unknown as ListRow[];
      const shares = (r: ListRow) => r.product_fitments.some((f) => f.model_id && product.modelIds.includes(f.model_id));
      return rows.filter((r) => (r.brands?.name ?? null) !== product.brand && (!product.modelIds.length || shares(r))).slice(0, limit).map(toSummary);
    },
    async getRelated(product, limit = 6) {
      // Same subcategory, preferring parts that share a fitted model (admin-contract.md section 8).
      const sameCat = await db.from('products').select(LIST_SELECT).eq('category_id', product.category.id).neq('id', product.id).limit(24);
      const rows = must(sameCat, 'related') as unknown as ListRow[];
      const shares = (r: ListRow) => r.product_fitments.some((f) => f.model_id && product.modelIds.includes(f.model_id));
      let out = [...rows.filter(shares), ...rows.filter((r) => !shares(r))];
      if (out.length < limit && product.parentCategory) {
        // Fill from sibling subcategories of the same parent (same rule as the fixtures).
        const sibs = await db.from('categories').select('id').eq('parent_id', product.parentCategory.id).neq('id', product.category.id);
        const ids = (must(sibs, 'sibling categories') as { id: string }[]).map((c) => c.id);
        if (ids.length) {
          const more = await db.from('products').select(LIST_SELECT).in('category_id', ids).limit(limit - out.length);
          out = [...out, ...(must(more, 'related siblings') as unknown as ListRow[])];
        }
      }
      return out.slice(0, limit).map(toSummary);
    },
    async listProductSlugs() {
      const res = await db.from('products').select('slug, updated_at').limit(5000);
      return (must(res, 'slugs') as { slug: string; updated_at: string }[]).map((r) => ({ slug: r.slug, updatedAt: r.updated_at }));
    },
  };
}
