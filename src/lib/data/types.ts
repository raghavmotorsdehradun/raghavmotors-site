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
  /** Caption under the photo when it is shared by a product family (e.g. "Representative photo"). */
  photoNote?: string | null;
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

export interface ProductQuery {
  q?: string;
  categoryId?: string | null;
  brandId?: string | null;
  modelId?: string | null;
  limit?: number;
  offset?: number;
}

export interface ProductPage {
  items: ProductSummary[];
  /** true when another page may exist (search_products has no count) */
  hasMore: boolean;
}

/** The one interface every public page talks to. */
export interface DataSource {
  readonly mode: 'supabase' | 'sample';
  getSettings(): Promise<ShopSettings>;
  /** Visible top-level categories with their visible children, in sort order. */
  getCategoryTree(): Promise<CategoryNode[]>;
  getCategoryBySlug(slug: string): Promise<CategoryPage | null>;
  getBrands(): Promise<BrandRow[]>;
  getMakes(): Promise<MakeWithModels[]>;
  getHomeMakes(): Promise<CarMakeRow[]>;
  getMakeBySlug(slug: string): Promise<MakeWithModels | null>;
  getFeatured(limit?: number): Promise<ProductSummary[]>;
  /** search_products semantics: q '' lists everything matching the filters. */
  listProducts(query: ProductQuery): Promise<ProductPage>;
  getProductBySlug(slug: string): Promise<ProductDetail | null>;
  getRelated(product: ProductDetail, limit?: number): Promise<ProductSummary[]>;
  /** Live product slugs and update times, for the sitemap. */
  listProductSlugs(): Promise<{ slug: string; updatedAt: string }[]>;
}
