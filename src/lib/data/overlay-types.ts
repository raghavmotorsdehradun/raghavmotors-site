/**
 * THE CONTRACT between the admin and the public site (written by the admin lead, 2026-12-02).
 *
 * The bundled catalogue (catalogue.gen.json, rebuilt by the catalogue threads) is the BASE.
 * The shop's own changes made in the admin live in Supabase and form the OVERLAY. The site merges
 * overlay over base on every request (overlay cached ~30 s); the shop's change always wins.
 *
 * Ids are the catalogue's own string ids, never array indexes (RM codes are index based and shift
 * when the catalogue is rebuilt, so they are display only):
 *   product   raw[0], e.g. "amaron-aambl0bl400lmf"; shop-made products: "shop-<8 hex>"
 *   category  "c-<slug>" as built in catalogue.ts (top level "c-engine-oil-fluids", sub "c-engine-oil");
 *             shop-made categories: "c-<slug>" too, slug unique across base and overlay
 *   car model "md-<makeSlug>-<modelSlug>" as built in catalogue.ts
 *   brand     by display name ("Amaron"); a shop-added brand is just a new name
 *
 * Do not change this file without the admin lead: packages A (site merge), B and C (admin) and
 * D (leads) all code against it.
 */

import type { SiteTheme } from '../theme';

export type ShopStatus = 'published' | 'hidden' | 'discontinued';
export type StockLabel = 'in_stock' | 'on_order';

/** One spec row as the shop typed it. key = a known key from src/lib/specs.ts ("capacity") or a free label ("Terminal type"). */
export type SpecRow = [key: string, value: string];

export interface ProductFit {
  modelId: string;
  yearFrom: number | null;
  yearTo: number | null;
  /** "Petrol", "Diesel", "CNG", or a short note. */
  note: string | null;
}

export interface ProductPhoto {
  /** Site paths, e.g. "/img/product-images/shop/shop-1a2b3c4d/9f8e7d6c-1200.webp" */
  full: string;
  thumb: string;
  /** true when the shop chose "keep original background" for this photo */
  original?: boolean;
}

/** Every field the shop can edit. A NEW product carries all of them; a change to a catalogue product carries only edited ones. */
export interface ProductDoc {
  name: string;
  brand: string | null;
  /** Subcategory id (products always sit in a subcategory). */
  categoryId: string;
  partNumber: string | null;
  altPartNumbers: string[];
  description: string | null;
  stock: StockLabel;
  /** Ordered rows; empty values are dropped on save. Replaces the base specs entirely when present. */
  specs: SpecRow[];
  options: { name: string; values: { label: string; partNumber: string | null }[] } | null;
  /** Fits every car (wipers, oils, accessories). */
  universal: boolean;
  fits: ProductFit[];
  /** One plain line on choosing the right one, e.g. "Pick the grade in your car's manual." */
  fitNote: string | null;
  /** The one pack size when there is only one ("1 L"). */
  packLabel: string | null;
  /** Ordered; first is the cover. Present and non-empty = replaces the catalogue photo. */
  photos: ProductPhoto[];
}

export interface ProductChange {
  /** Catalogue id, or "shop-<8 hex>" for a product the shop added. */
  id: string;
  isNew: boolean;
  status: ShopStatus;
  /** Full ProductDoc when isNew; otherwise only the edited fields (may be {} for a status-only change). */
  doc: Partial<ProductDoc>;
  /** Set for new products (unique across base and overlay); base products keep their catalogue slug. */
  slug: string | null;
  updatedAt: string;
}

export interface CategoryChange {
  id: string;
  /** null = top level. A shop-made subcategory points at a base or shop top-level id. */
  parentId: string | null;
  name: string;
  slug: string;
  /** null = keep the catalogue's position; shop-made categories without one go last. */
  sortOrder: number | null;
  hidden: boolean;
  isNew: boolean;
}

/** Everything the public site needs from the overlay, as returned by the Supabase function site_overlay(). */
export interface Overlay {
  /** Changes whenever anything in the overlay changes (max updated_at); the site rebuilds its indexes only then. */
  version: string;
  products: ProductChange[];
  categories: CategoryChange[];
  /** Brands the shop added (names). */
  brands: string[];
  /** Product ids for the home page's Featured row, in order. Empty = the site's automatic pick. */
  featured: string[];
  /** The website look the shop chose (shop_settings.site_theme, added 8 Dec 2026). Optional: a database
   *  without migration 20261208000100 leaves it out, and anything but 'light' means dark. */
  siteTheme?: SiteTheme;
  /** Review counts the shop saved (shop_settings, added 23 Dec 2026). Optional: a database without
   *  migration 20261223000100 leaves it out; a null number means the site's built-in one is shown. */
  reviewCounts?: { google: number | null; googleDate: string | null; justdial: number | null; justdialDate: string | null } | null;
}

export const EMPTY_OVERLAY: Overlay = { version: '0', products: [], categories: [], brands: [], featured: [] };
