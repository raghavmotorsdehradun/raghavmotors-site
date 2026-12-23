/**
 * The admin's data contract (written by the admin lead, 2026-12-02). Screens talk ONLY to AdminStore.
 * Two implementations: demo.ts (in memory, seeded from the real base catalogue, banner "Demo data,
 * nothing is saved") and supabase.ts (supabase-js v2, anon key, RLS: writes need an admin_users row).
 * Every method throws AppError (../data/errors.ts) with a plain-English message.
 *
 * Shapes of products, categories and the overlay: src/lib/data/overlay-types.ts.
 */
import type { CategoryChange, ProductChange, ProductDoc, ProductPhoto, ShopStatus } from '../../lib/data/overlay-types';
import type { ReviewCountFields } from '../../lib/review-counts';
import type { SiteTheme } from '../../lib/theme';

export type { CategoryChange, ProductChange, ProductDoc, ProductPhoto, ReviewCountFields, ShopStatus, SiteTheme };

/** The review counts to save; a missing one is left as it is. */
export interface ReviewCountPatch { google?: number; justdial?: number }

/** One row of the Products list: base merged with the overlay, every status. */
export interface AdminProduct {
  id: string;
  /** Display only ("RM1234"); shop-made products show "New". */
  code: string;
  slug: string;
  isNew: boolean;
  status: ShopStatus;
  name: string;
  brand: string | null;
  categoryId: string;
  partNumber: string | null;
  /** Site path of the cover thumb, or null (no own or family photo). */
  thumb: string | null;
  /** The cover is a shared family photo, not the product's own. */
  familyPhoto: boolean;
  /** Model ids, for the car filter. */
  modelIds: string[];
  universal: boolean;
  /** The shop changed this product (has an overlay row). */
  changed: boolean;
  updatedAt: string | null;
  /** Lower-cased name, brand, part numbers, code, shelf: for the instant search. */
  haystack: string;
  /** The stock label the site shows. */
  stock: 'in_stock' | 'on_order';
  /** Private shop stock (never on the website): shelf, count, "running low at". */
  shelf: string | null;
  qty: number | null;
  lowAt: number | null;
  /** Admin-only prices (never on the website). */
  costPrice: number | null;
  sellPrice: number | null;
}

export interface Inventory { shelf: string | null; qty: number | null; lowAt: number | null; costPrice: number | null; sellPrice: number | null }

/** Counted, with a warning number, and at or below it. */
export const isLow = (p: Pick<AdminProduct, 'qty' | 'lowAt'>): boolean => p.qty !== null && p.lowAt !== null && p.qty <= p.lowAt;

export interface AdminCategory {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  sortOrder: number;
  hidden: boolean;
  isNew: boolean;
  /** Products in it (subcategory) or in its subcategories (top level), any status. */
  productCount: number;
}

export interface AdminMake {
  id: string;
  name: string;
  models: { id: string; name: string; yearFrom: number | null; yearTo: number | null }[];
}

/** Everything the list screens need, loaded once per session and refreshed after each save. */
export interface AdminCatalogue {
  products: AdminProduct[];
  categories: AdminCategory[];
  brands: string[];
  makes: AdminMake[];
  /** subcategory id -> spec keys used there, most used first, with counts (for the editor's suggestions). */
  specKeys: Record<string, [key: string, count: number][]>;
  featured: string[];
}

export interface ProductForEdit {
  id: string;
  slug: string;
  isNew: boolean;
  status: ShopStatus;
  /** Base + change merged: what the site shows now. */
  doc: ProductDoc;
  /** The catalogue's version, null for shop-made products (for "Undo my changes"). */
  base: ProductDoc | null;
  featured: boolean;
  code: string;
  /** Private shop stock for this product. */
  inv: Inventory;
}

export interface HistoryRow {
  id: number;
  at: string;
  by: string | null;
  /** 'product' | 'category' | 'featured' | 'brand' */
  entity: string;
  entityId: string;
  /** Plain words: "Edited", "Published", "Hidden", "Discontinued", "Added", "Deleted", "Restored", "Undid changes", "Reordered" */
  action: string;
  /** Product or category name at the time, for display. */
  label: string;
}

export interface AdminStore {
  mode: 'demo' | 'supabase';

  auth: {
    session(): Promise<{ email: string } | null>;
    signIn(email: string, password: string): Promise<void>;
    signOut(): Promise<void>;
    isAdmin(): Promise<boolean>;
    sendReset(email: string): Promise<void>;
    setPassword(password: string): Promise<void>;
    waitForRecoverySession(): Promise<boolean>;
    onSignedOut(cb: () => void): () => void;
  };

  /** Base catalogue (GET /api/admin/base.json) merged with the overlay, every status. */
  load(): Promise<AdminCatalogue>;

  products: {
    get(id: string): Promise<ProductForEdit>;
    /** id null = new product (returns its new id and slug). Saves the WHOLE doc; for a base product the store keeps only fields that differ from base. */
    save(id: string | null, doc: ProductDoc, status: ShopStatus): Promise<{ id: string; slug: string }>;
    setStatus(ids: string[], status: ShopStatus): Promise<void>;
    /** The stock label (In stock / Available on order) for several products. History: "Stock changed". */
    setStock(ids: string[], stock: 'in_stock' | 'on_order'): Promise<void>;
    /** Move several products to a subcategory. History: "Moved". */
    moveCategory(ids: string[], categoryId: string): Promise<void>;
    /** Base products: drop the shop's changes (back to the catalogue version). */
    revert(id: string): Promise<void>;
    /** Shop-made products only: to Recently deleted (30 days). */
    trash(id: string): Promise<void>;
    restore(id: string): Promise<void>;
    listDeleted(): Promise<{ id: string; name: string; deletedAt: string }[]>;
  };

  /** Private shop stock (admins only, never on the website). */
  inventory: {
    set(id: string, v: Inventory): Promise<void>;
    /** Adds delta to the count (a missing count counts as 0), never below 0. Returns the new count. */
    adjust(id: string, delta: number): Promise<number>;
  };

  categories: {
    create(v: { name: string; parentId: string | null }): Promise<AdminCategory>;
    update(id: string, v: Partial<Pick<AdminCategory, 'name' | 'hidden' | 'parentId'>>): Promise<void>;
    /** Ids of one level (top level, or the children of one parent) in the new order. */
    reorder(ids: string[]): Promise<void>;
    /** Shop-made and empty only. */
    remove(id: string): Promise<void>;
  };

  brands: {
    add(name: string): Promise<void>;
  };

  featured: {
    set(ids: string[]): Promise<void>;
  };

  /** Shop-wide settings (shop_settings, one row). */
  settings: {
    /** The website look, dark or light (shop_settings.site_theme). The admin follows it too. */
    getTheme(): Promise<SiteTheme>;
    /** Saves the look; the public site shows it within about a minute. History: "Website look". */
    setTheme(theme: SiteTheme): Promise<void>;
    /** The saved Google and Justdial counts (null fields: never saved). Null: the database is not updated yet. */
    getReviewCounts(): Promise<ReviewCountFields | null>;
    /** Saves the counts given; the public site shows them within about a minute. History: "Review counts". */
    setReviewCounts(patch: ReviewCountPatch): Promise<void>;
  };

  history: {
    list(page: number): Promise<{ rows: HistoryRow[]; hasMore: boolean }>;
  };

  photos: {
    /** Upload an already processed photo pair to Storage (product-images bucket, path shop/<productId>/<uuid>-1200|400.<ext>). */
    upload(productId: string, full: Blob, thumb: Blob, ext: 'webp' | 'jpg'): Promise<ProductPhoto>;
    /** Best effort; a photo still referenced elsewhere is never removed. */
    remove(photo: ProductPhoto): Promise<void>;
  };
}
