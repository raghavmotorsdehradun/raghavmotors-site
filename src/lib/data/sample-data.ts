/**
 * ============================================================================
 *  SAMPLE DATA. NOT THE SHOP'S REAL CATALOGUE.
 * ============================================================================
 * Mirrors supabase/sample-data.json (owned by Backend, generated from
 * supabase/seed.sql) so the site, the admin demo and the local database all show
 * the same SAMPLE catalogue. Never hard-code any of these names in pages.
 *
 * One frontend-only adjustment: the seed's photo paths (products/<id>/sample-N-1200.webp)
 * have no files, so each is mapped to a neutral SAMPLE drawing in public/sample/,
 * chosen by subcategory. Paths stay recognisable as sample/<drawing>.svg.
 * Edge cases (RM1099 long name + 10 fitments, empty "Brake fluid", hidden rows)
 * come from the seed itself.
 * ============================================================================
 */
import raw from '../../../supabase/sample-data.json';
import type {
  BrandRow,
  CarMakeRow,
  CarModelRow,
  CategoryRow,
  FitmentRow,
  ProductImageRow,
  ProductRow,
  ShopSettings,
  StockStatus,
} from './types';

type RawProduct = Omit<ProductRow, 'stock'> & { stock: string };
const json = raw as unknown as {
  shop_settings: ShopSettings;
  categories: CategoryRow[];
  brands: BrandRow[];
  car_makes: CarMakeRow[];
  car_models: CarModelRow[];
  products: RawProduct[];
  product_images: ProductImageRow[];
  product_fitments: FitmentRow[];
};

export const SAMPLE_SETTINGS: ShopSettings = { ...json.shop_settings };
export const SAMPLE_BRANDS: BrandRow[] = json.brands.map((b) => ({ ...b }));
export const SAMPLE_MAKES: CarMakeRow[] = json.car_makes.map((m) => ({ ...m }));
export const SAMPLE_MODELS: CarModelRow[] = json.car_models.map((m) => ({ ...m }));
export const SAMPLE_CATEGORIES: CategoryRow[] = json.categories.map((c) => ({ ...c }));
export const SAMPLE_PRODUCTS: ProductRow[] = json.products.map((p) => ({
  ...p,
  stock: (p.stock === 'on_order' ? 'on_order' : 'in_stock') as StockStatus,
}));
export const SAMPLE_FITMENTS: FitmentRow[] = json.product_fitments.map((f) => ({ ...f }));

/* ---------- photos -> SAMPLE drawings ---------- */
const DRAWING_BY_CATEGORY: Record<string, string[]> = {
  'brake-pads': ['brake-pads', 'brake-pads-side', 'brake-pads-pack'],
  'brake-discs': ['brake-disc'],
  'oil-filters': ['oil-filter'],
  'air-filters': ['air-filter'],
  'cabin-filters': ['cabin-filter'],
  headlamps: ['headlamp'],
  bulbs: ['bulb'],
  'fog-lamps': ['fog-lamp'],
  'shock-absorbers': ['shock'],
  'stabiliser-links-and-bushes': ['link'],
  batteries: ['battery'],
  'spark-plugs': ['spark-plug'],
  'floor-mats': ['floor-mat'],
  'seat-and-body-covers': ['seat-cover'],
  'winter-care': ['scraper'],
};
const catSlug = (id: string) => SAMPLE_CATEGORIES.find((c) => c.id === id)?.slug ?? '';

function drawingFor(productId: string, index: number): string {
  const p = SAMPLE_PRODUCTS.find((x) => x.id === productId);
  if (!p) return 'sample/part.svg';
  if (/body cover/i.test(p.name)) return 'sample/body-cover.svg';
  const set = DRAWING_BY_CATEGORY[catSlug(p.category_id)] ?? ['part'];
  return `sample/${set[Math.min(index, set.length - 1)]}.svg`;
}

export const SAMPLE_IMAGES: ProductImageRow[] = json.product_images.map((i) => {
  const path = drawingFor(i.product_id, i.sort_order);
  return { ...i, path_full: path, path_thumb: path };
});
