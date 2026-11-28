/**
 * The one interface the admin screens talk to. Two implementations: supabase.ts (real) and
 * demo.ts (in memory). Covers docs/data-contract.md sections 1 to 7. Every method throws AppError.
 */
import type { FitmentInput, NotLiveReason, Tables } from '../../lib/database.types';
import type { PhotoStore } from './photo-types';

export type { FitmentInput, NotLiveReason };
export type { PhotoStore };

export type Category = Tables<'categories'>;
export type Brand = Tables<'brands'>;
export type Make = Tables<'car_makes'>;
export type Model = Tables<'car_models'>;
export type Settings = Omit<Tables<'shop_settings'>, 'id' | 'updated_at'>;
export type ListRow = Tables<'admin_product_list'>;
export type Fitment = Tables<'product_fitments'>;
export type EnquiryRow = Tables<'admin_enquiry_list'>;
export type EnquiryType = EnquiryRow['type'];
export type EnquiryStatus = EnquiryRow['status'];

export interface EnquiryQuery {
  type: EnquiryType | '';
  status: EnquiryStatus | '';
  search: string;
  /** Offers list export: rows with offers_ok (every form enquiry; there is no tick box). */
  offersOnly?: boolean;
  page: number; // 0-based, 50 per page
}

export interface ListQuery {
  search: string;
  categoryIds: string[] | null; // the chosen category and, for a top-level one, its subcategories
  visibility: 'all' | 'shown' | 'hidden';
  deleted: boolean;
  page: number; // 0-based, 30 per page
}
export const PAGE_SIZE = 30;

/** The editable fields of a product (never code, slug, search columns, created_by). */
export interface ProductInput {
  name: string;
  category_id: string;
  brand_id: string | null;
  part_number: string | null;
  alt_part_numbers: string[];
  description: string | null;
  stock: 'in_stock' | 'on_order';
  is_universal: boolean;
  is_featured: boolean;
  /** Position among featured products on the home page (lower first). */
  featured_order: number;
  is_visible: boolean;
}

export interface ProductImage {
  id: string;
  path_thumb: string;
  path_full: string;
  sort_order: number;
}

export interface ProductFull {
  id: string;
  code: string;
  slug: string;
  deleted_at: string | null;
  input: ProductInput;
  fitments: FitmentInput[];
  images: ProductImage[];
  notLive: NotLiveReason | null;
  lastEditedBy: string | null;
}

export interface TapStat {
  product_id: string | null;
  product_name: string | null;
  product_code: string | null;
  whatsapp_taps: number;
  call_taps: number;
  last_tap: string;
}

export interface AdminSession {
  email: string;
}

export interface AdminData {
  mode: 'demo' | 'supabase';

  auth: {
    session(): Promise<AdminSession | null>;
    signIn(email: string, password: string): Promise<void>;
    signOut(): Promise<void>;
    /** Logged in AND listed in admin_users. */
    isAdmin(): Promise<boolean>;
    sendReset(email: string): Promise<void>;
    setPassword(password: string): Promise<void>;
    /** True when the page was opened from an invite or reset link and holds a session. */
    waitForRecoverySession(): Promise<boolean>;
    /** Called when the session is signed out elsewhere or can no longer refresh. */
    onSignedOut(cb: () => void): () => void;
  };

  products: {
    list(q: ListQuery): Promise<{ rows: ListRow[]; total: number; hasMore: boolean }>;
    row(id: string): Promise<ListRow | null>;
    get(id: string): Promise<ProductFull>;
    create(input: ProductInput): Promise<{ id: string; code: string; slug: string }>;
    update(id: string, input: ProductInput): Promise<void>;
    setFitments(id: string, fits: FitmentInput[]): Promise<void>;
    setVisible(id: string, visible: boolean): Promise<void>;
    duplicate(id: string): Promise<string>;
    trash(id: string): Promise<void>;
    restore(id: string): Promise<void>;
  };

  categories: {
    list(): Promise<Category[]>;
    create(v: { name: string; parent_id: string | null; description?: string | null }): Promise<Category>;
    update(id: string, v: Partial<Pick<Category, 'name' | 'description' | 'parent_id' | 'is_visible'>>): Promise<void>;
    remove(id: string): Promise<void>;
    reorder(ids: string[]): Promise<void>;
    productCount(id: string): Promise<number>;
  };
  brands: {
    list(): Promise<Brand[]>;
    create(v: { name: string; is_oem?: boolean }): Promise<Brand>;
    update(id: string, v: Partial<Pick<Brand, 'name' | 'is_oem'>>): Promise<void>;
    remove(id: string): Promise<void>;
    productCount(id: string): Promise<number>;
  };
  makes: {
    list(): Promise<Make[]>;
    create(v: { name: string }): Promise<Make>;
    update(id: string, v: Partial<Pick<Make, 'name' | 'show_on_home'>>): Promise<void>;
    remove(id: string): Promise<void>;
    reorder(ids: string[]): Promise<void>;
    fitmentCount(id: string): Promise<number>;
  };
  models: {
    list(): Promise<Model[]>;
    create(v: { make_id: string; name: string; year_from?: number | null; year_to?: number | null }): Promise<Model>;
    update(id: string, v: Partial<Pick<Model, 'name' | 'year_from' | 'year_to'>>): Promise<void>;
    remove(id: string): Promise<void>;
    reorder(ids: string[]): Promise<void>;
    fitmentCount(id: string): Promise<number>;
  };

  settings: {
    get(): Promise<Settings>;
    save(v: Settings): Promise<void>;
  };

  stats: {
    taps(days: number): Promise<TapStat[]>;
    storageBytes(): Promise<number>;
  };

  /** Saved enquiries (docs/data-contract.md section 13). Admins only. */
  enquiries: {
    list(q: EnquiryQuery): Promise<{ rows: EnquiryRow[]; total: number; hasMore: boolean }>;
    get(id: string): Promise<EnquiryRow>;
    /** Signed URLs (1 hour) for photo paths of the private bucket; null for one that cannot be signed. */
    photoUrls(paths: string[]): Promise<(string | null)[]>;
    update(id: string, v: { status: EnquiryStatus; admin_note: string | null }): Promise<void>;
    remove(id: string, photoPaths: string[]): Promise<void>;
    newCount(): Promise<number>;
    /** Every row of the filter (pages of 1,000 behind the scenes), for the CSV. */
    exportRows(q: Omit<EnquiryQuery, 'page'>): Promise<EnquiryRow[]>;
  };

  /** Photo storage, used by the photo component (package E). */
  photos: PhotoStore;
}
