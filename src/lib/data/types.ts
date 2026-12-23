/**
 * Types for the public data layer.
 * Row types are aliases of the backend contract (src/lib/database.types.ts, owned by Backend);
 * view models below are what pages consume.
 */
import type { Tables, Enums, EnquirySource as DbEnquirySource } from '../database.types';

export type StockStatus = Enums<'stock_status'>;
export type EnquiryChannel = Enums<'enquiry_channel'>;
export type EnquirySource = DbEnquirySource;

export type CategoryRow = Tables<'categories'>;
export type BrandRow = Tables<'brands'>;
export type CarMakeRow = Tables<'car_makes'>;
export type CarModelRow = Tables<'car_models'>;
export type ProductRow = Tables<'products'>;
export type ProductImageRow = Tables<'product_images'>;
export type FitmentRow = Tables<'product_fitments'>;
/** Public settings: the columns public pages select (no id or updated_at). */
export type ShopSettings = Omit<Tables<'shop_settings'>, 'id' | 'updated_at'>;

/* ---------- View models the pages consume ---------- */

export interface ImageRef {
  /** Absolute site URL path: /img/product-images/... or /sample/... */
  src: string;
  width: number;
  height: number;
  alt: string;
}

/** A fitment resolved to names, ready to print. */
export interface Fitment {
  make: string;
  makeSlug: string;
  model: string | null;
  modelSlug: string | null;
  yearFrom: number | null;
  yearTo: number | null;
  note: string | null;
}

/** What a list row / card needs. */
export interface ProductSummary {
  id: string;
  code: string;
  name: string;
  slug: string;
  partNumber: string | null;
  stock: StockStatus;
  brand: string | null;
  isUniversal: boolean;
  thumb: ImageRef | null;
  /** The cover photo at full size (1200), for large single-product slots. */
  cover: ImageRef | null;
  fitments: Fitment[];
  /** Pack sizes or sides of the same product, when it comes in more than one. */
  options?: { name: string; values: { label: string; partNumber: string | null }[] } | null;
  /** One plain line on choosing the right one, for parts that are not tied to a car model. */
  fitNote?: string | null;
  /** The one pack size, when there is only one (e.g. "1 L"). */
  packLabel?: string | null;
  /** A short key spec ("Front", "68 Ah", "5W-30") that tells otherwise similar parts apart. Never a part number. */
  keySpec?: string | null;
  /** Caption under the photo when it is shared by a product family (e.g. "Representative photo"). */
  photoNote?: string | null;
  /** The part type (subcategory) and its category, for the no-photo placeholder. */
  kind?: { slug: string; name: string; parentSlug: string | null } | null;
}

/** Maker's facts as a flat object: { warranty: "36 months", voltage: "12 V", ... }. Empty or null fields are
 *  not shown. Labels and display order live in src/lib/specs.ts; unknown keys still show, labelled from the key. */
export type ProductSpecs = Record<string, string | number | null>;

export interface ProductDetail extends ProductSummary {
  description: string | null;
  specs: ProductSpecs;
  altPartNumbers: string[];
  brandIsOem: boolean;
  category: { id: string; name: string; slug: string };
  parentCategory: { id: string; name: string; slug: string } | null;
  images: ImageRef[];
  /** model ids this product fits, for "related" */
  modelIds: string[];
  /** The shop stopped selling it: the page shows a notice instead of the usual enquiry blocks. */
  discontinued?: boolean;
  updatedAt: string;
}

export interface CategoryNode extends CategoryRow {
  children: CategoryRow[];
}

export interface CategoryPage {
  category: CategoryRow;
  parent: CategoryRow | null;
  /** Subcategories of the top-level category (siblings when on a subcategory). */
  children: CategoryRow[];
}

export interface MakeWithModels extends CarMakeRow {
  models: CarModelRow[];
}

/** One make on the enquiry forms, with its model names, most-stocked first. */
export interface CarChoice {
  name: string;
  models: string[];
}

/** Shared by every source: keep models with parts, most products first (ties keep sort order). */
export function carChoices(makes: MakeWithModels[], countByModelId: Map<string, number>): CarChoice[] {
  return makes
    .map((m) => ({
      name: m.name,
      models: m.models
        .map((x, i) => ({ name: x.name, n: countByModelId.get(x.id) ?? 0, i }))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n || a.i - b.i)
        .map((x) => x.name),
    }))
    .filter((m) => m.models.length > 0);
}

export interface CarPartCounts {
  models: Map<string, number>;
  makes: Map<string, number>;
}

/** Shared by every source: count parts per model and per make from (product, model) pairs. */
export function countCarParts(pairs: Iterable<[productId: string, modelId: string]>, makeOfModel: Map<string, string>): CarPartCounts {
  const models = new Map<string, number>();
  const seenModel = new Set<string>();
  const perMake = new Map<string, Set<string>>();
  for (const [pid, mid] of pairs) {
    const k = `${pid}|${mid}`;
    if (seenModel.has(k)) continue;
    seenModel.add(k);
    models.set(mid, (models.get(mid) ?? 0) + 1);
    const mk = makeOfModel.get(mid);
    if (!mk) continue;
    let set = perMake.get(mk);
    if (!set) perMake.set(mk, (set = new Set()));
    set.add(pid);
  }
  const makes = new Map([...perMake].map(([k, v]) => [k, v.size] as [string, number]));
  return { models, makes };
}

export interface ProductQuery {
  q?: string;
  categoryId?: string | null;
  brandId?: string | null;
  /** Any of these brands (listing filter, several can be ticked). Wins over brandId when non-empty. */
  brandIds?: string[];
  modelId?: string | null;
  /** Pack sizes, e.g. ["1 L", "4 L"]: products offered in any of them. */
  sizes?: string[];
  limit?: number;
  offset?: number;
}

export interface ProductPage {
  items: ProductSummary[];
  /** true when another page may exist (search_products has no count) */
  hasMore: boolean;
  /** Total matches, when the source can count them cheaply. */
  total?: number;
}

/** Counts for the listing filters. A null count means the source cannot count (show the option without a number). */
export interface Facets {
  /** Brands with parts under the other filters (brand filter left out), most parts first. */
  brands: { id: string; count: number | null }[];
  /** Pack sizes under the other filters (size filter left out), smallest first. */
  sizes: { value: string; count: number }[];
  /** Subcategory id -> parts under the other filters, for `typeParentId`'s children. */
  types: Record<string, number>;
  /** Top-level category id -> parts under the other filters (category filter left out). Empty when not counted. */
  tops: Record<string, number>;
}

export interface FacetQuery extends ProductQuery {
  /** Count `types` for the children of this top-level category (category filter replaced by it). */
  typeParentId?: string | null;
}

/** The one interface every public page talks to. */
export interface DataSource {
  readonly mode: 'supabase' | 'sample';
  getSettings(): Promise<ShopSettings>;
  /** Visible top-level categories with their visible children, in sort order. */
  getCategoryTree(): Promise<CategoryNode[]>;
  getCategoryBySlug(slug: string): Promise<CategoryPage | null>;
  getBrands(): Promise<BrandRow[]>;
  /**
   * Makes with their models. By default models with no linked part are left out (lists, filters,
   * make pages); `includeEmpty` keeps them, for resolving a model URL that shows an "Ask us" page.
   */
  getMakes(opts?: { includeEmpty?: boolean }): Promise<MakeWithModels[]>;
  getHomeMakes(): Promise<CarMakeRow[]>;
  getMakeBySlug(slug: string, opts?: { includeEmpty?: boolean }): Promise<MakeWithModels | null>;
  /**
   * Car choices for the enquiry forms (request a part, jump start): only makes and models that
   * have at least one live product linked, models ordered by how many products fit them (most
   * first). Computed from the data, so a car added in the admin appears once a part is linked.
   */
  getCarsWithParts(): Promise<CarChoice[]>;
  /**
   * Live-part counts for the shop-by-car steps: per model id, and per make id. A make counts each
   * part once, even when it fits several of that make's models.
   */
  getCarPartCounts(): Promise<CarPartCounts>;
  /**
   * Per model id, top-level category id -> live parts linked to that model (memoised, one pass).
   * Optional: a source without it simply adds no model + category URLs to the cars sitemap.
   */
  getModelCategoryCounts?(): Promise<Map<string, Record<string, number>>>;
  /**
   * The one car model a search names ("swift brake pads" -> Swift's model id), so the site can
   * remember it as the visitor's car. Null when no model or several are named. Optional: a source
   * without a query parser leaves it out and search simply does not remember the car.
   */
  carInQuery?(q: string): string | null;
  /**
   * For a search that found nothing: the car model and the kind of part its words name, and whether that
   * kind is listed for that car. Optional, like carInQuery.
   */
  namedInQuery?(q: string): Promise<{ modelId: string | null; kind: { slug: string; name: string } | null; both: boolean }>;
  getFeatured(limit?: number): Promise<ProductSummary[]>;
  /**
   * Home page "Our bestsellers": a hand-kept list of popular products (src/lib/data/bestsellers.json),
   * live ones only, in order. A source without the list returns its featured pick.
   */
  getBestsellers(limit?: number): Promise<ProductSummary[]>;
  /** search_products semantics: q '' lists everything matching the filters. */
  listProducts(query: ProductQuery): Promise<ProductPage>;
  /** Filter counts for a listing (see Facets). */
  getFacets(query: FacetQuery): Promise<Facets>;
  getProductBySlug(slug: string): Promise<ProductDetail | null>;
  getRelated(product: ProductDetail, limit?: number): Promise<ProductSummary[]>;
  /**
   * "Same part, other brands": products of the same subcategory from a different brand that fit at
   * least one of the same car models (a part with no car links: same subcategory and a different
   * brand is enough). Never the product itself, never the same brand.
   */
  getAlternatives(product: ProductDetail, limit?: number): Promise<ProductSummary[]>;
  /** Live product slugs and update times, for the sitemap. */
  listProductSlugs(): Promise<{ slug: string; updatedAt: string }[]>;
}
