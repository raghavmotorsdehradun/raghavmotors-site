/**
 * The admin's rules in one place, shared by the demo and the Supabase store: build the lists from
 * base + overlay, and decide what each action changes. Pure functions over `State`; the two stores
 * only differ in where the rows are kept (see make.ts).
 */
import { decodeBase, diffDoc, mergeCategories, mergeProducts } from '../../lib/data/overlay-merge';
import type { BaseCatalogue, BaseProduct, MergedProduct, RawCatalogue } from '../../lib/data/overlay-merge';
import type { CategoryChange, Overlay, ProductChange, ProductDoc, ShopStatus } from '../../lib/data/overlay-types';
import { AppError } from '../data/errors';
import type { AdminCatalogue, AdminCategory, AdminProduct, ProductForEdit } from './types';

export interface StockRow { productId: string; shelf: string | null; qty: number | null; lowAt: number | null; costPrice: number | null; sellPrice: number | null }

export type ProductRow = ProductChange & { deletedAt: string | null };

/** Everything the shop changed, as kept in the database. */
export interface Rows {
  products: ProductRow[];
  categories: CategoryChange[];
  brands: string[];
  featured: string[];
  stock: StockRow[];
}

export interface State {
  base: BaseCatalogue;
  rows: Rows;
  /** Memo of the merge; cleared by touch(). */
  memo?: { merged: MergedProduct[]; catalogue: AdminCatalogue };
}

export const BIN_DAYS = 30;

export const slugify = (t: string) => t.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const newProductId = () => 'shop-' + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
export const codeOf = (m: { isNew: boolean; index: number }) => (m.isNew ? 'New' : `RM${1001 + m.index}`);

export function decode(raw: unknown): BaseCatalogue {
  return decodeBase(raw as RawCatalogue);
}

export function touch(s: State): void {
  s.memo = undefined;
}

export function overlayOf(rows: Rows): Overlay {
  const live = rows.products.filter((p) => !p.deletedAt);
  const version = live.reduce((a, p) => (p.updatedAt > a ? p.updatedAt : a), '0');
  return {
    version,
    products: live.map(({ deletedAt: _d, ...c }) => c),
    categories: rows.categories,
    brands: rows.brands,
    featured: rows.featured,
  };
}

export function mergedProducts(s: State): MergedProduct[] {
  return (s.memo ??= build(s)).merged;
}

export function catalogueOf(s: State): AdminCatalogue {
  return (s.memo ??= build(s)).catalogue;
}

/** The ProductDoc part of a base or merged product (drops id, slug, index, status...). */
export function pickDoc(p: ProductDoc): ProductDoc {
  return {
    name: p.name, brand: p.brand, categoryId: p.categoryId, partNumber: p.partNumber, altPartNumbers: p.altPartNumbers,
    description: p.description, stock: p.stock, specs: p.specs, options: p.options, universal: p.universal, fits: p.fits,
    fitNote: p.fitNote, packLabel: p.packLabel, photos: p.photos,
  };
}

function build(s: State): { merged: MergedProduct[]; catalogue: AdminCatalogue } {
  const ov = overlayOf(s.rows);
  const merged = mergeProducts(s.base, ov);
  const cats = mergeCategories(s.base, ov);

  const stockBy = new Map(s.rows.stock.map((r) => [r.productId, r]));
  const products: AdminProduct[] = merged.map((m) => ({
    id: m.id,
    code: codeOf(m),
    slug: m.slug,
    isNew: m.isNew,
    status: m.status,
    name: m.name,
    brand: m.brand,
    categoryId: m.categoryId,
    partNumber: m.partNumber,
    thumb: m.photos?.[0]?.thumb ?? null,
    familyPhoto: m.familyPhoto,
    modelIds: [...new Set((m.fits ?? []).map((f) => f.modelId))],
    universal: m.universal,
    changed: m.changed,
    updatedAt: m.updatedAt,
    haystack: [m.name, m.brand, m.partNumber, ...(m.altPartNumbers ?? []), codeOf(m), stockBy.get(m.id)?.shelf].filter(Boolean).join(' ').toLowerCase(),
    stock: m.stock,
    shelf: stockBy.get(m.id)?.shelf ?? null,
    qty: stockBy.get(m.id)?.qty ?? null,
    lowAt: stockBy.get(m.id)?.lowAt ?? null,
    costPrice: stockBy.get(m.id)?.costPrice ?? null,
    sellPrice: stockBy.get(m.id)?.sellPrice ?? null,
  }));

  const perCat = new Map<string, number>();
  for (const p of products) perCat.set(p.categoryId, (perCat.get(p.categoryId) ?? 0) + 1);
  const byId = new Map(cats.map((c) => [c.id, c]));
  const count = (id: string): number => {
    let n = perCat.get(id) ?? 0;
    for (const c of cats) if (c.parentId === id) n += perCat.get(c.id) ?? 0;
    return n;
  };
  const categories: AdminCategory[] = cats
    .map((c) => ({ id: c.id, parentId: byId.has(c.parentId ?? '') ? c.parentId : null, name: c.name, slug: c.slug, sortOrder: c.sortOrder, hidden: c.hidden, isNew: c.isNew, productCount: count(c.id) }))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  const specKeys: AdminCatalogue['specKeys'] = {};
  const tally = new Map<string, Map<string, number>>();
  for (const m of merged) {
    if (!m.specs?.length) continue;
    let t = tally.get(m.categoryId);
    if (!t) tally.set(m.categoryId, (t = new Map()));
    for (const [k] of m.specs) t.set(k, (t.get(k) ?? 0) + 1);
  }
  for (const [cat, t] of tally) specKeys[cat] = [...t.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const brands = [...new Set([...s.base.brands, ...s.rows.brands])].sort((a, b) => a.localeCompare(b));
  const makes = s.base.makes.map((mk) => ({ id: mk.id, name: mk.name, models: mk.models.map((md) => ({ id: md.id, name: md.name, yearFrom: md.yearFrom, yearTo: md.yearTo })) }));
  const known = new Set(products.map((p) => p.id));
  const bin = new Set(s.rows.products.filter((p) => p.deletedAt).map((p) => p.id));
  const featured = s.rows.featured.filter((id) => known.has(id) && !bin.has(id));
  return { merged, catalogue: { products, categories, brands, makes, specKeys, featured } };
}

/* ---------- products ---------- */

const baseOf = (s: State, id: string): BaseProduct | undefined => s.base.products.find((p) => p.id === id);
const rowOf = (s: State, id: string) => s.rows.products.find((p) => p.id === id);
const notFound = () => new AppError('notfound', 'That product no longer exists.', 'P0002');

export const invOf = (s: State, id: string) => {
  const r = s.rows.stock.find((x) => x.productId === id);
  return { shelf: r?.shelf ?? null, qty: r?.qty ?? null, lowAt: r?.lowAt ?? null, costPrice: r?.costPrice ?? null, sellPrice: r?.sellPrice ?? null };
};

/** The cleaned private stock values; throws plain-English errors. */
export function cleanInv(v: { shelf: string | null; qty: number | null; lowAt: number | null; costPrice?: number | null; sellPrice?: number | null }) {
  const num = (n: number | null, what: string) => {
    if (n === null || n === undefined || Number.isNaN(n)) return null;
    if (!Number.isFinite(n) || n < 0 || n > 1_000_000) throw new AppError('invalid', `${what} must be a whole number from 0 up.`, '23514');
    return Math.floor(n);
  };
  const shelf = v.shelf?.trim().replace(/\s+/g, ' ') || null;
  if (shelf && shelf.length > 40) throw new AppError('invalid', 'Shelf must be 40 characters or fewer.', '23514');
  const money = (n: number | null | undefined, what: string) => {
    if (n === null || n === undefined || Number.isNaN(n)) return null;
    if (!Number.isFinite(n) || n < 0 || n > 99_999_999) throw new AppError('invalid', `${what} must be an amount from 0 up.`, '23514');
    return Math.round(n * 100) / 100;
  };
  return { shelf, qty: num(v.qty, 'The count'), lowAt: num(v.lowAt, '"Running low at"'), costPrice: money(v.costPrice, 'Cost price'), sellPrice: money(v.sellPrice, 'Selling price') };
}

/** Change fields of the merged doc (stock label, category) and keep the status. */
export function planDocPatch(s: State, id: string, patch: Partial<ProductDoc>, now: string) {
  const e = productForEdit(s, id);
  return planSave(s, id, { ...e.doc, ...patch }, e.status, now);
}

export function productForEdit(s: State, id: string): ProductForEdit {
  const m = mergedProducts(s).find((p) => p.id === id);
  if (!m) throw notFound();
  const b = m.isNew ? null : baseOf(s, id);
  return {
    id: m.id, slug: m.slug, isNew: m.isNew, status: m.status, doc: pickDoc(m), base: b ? pickDoc(b) : null,
    featured: s.rows.featured.includes(id), code: codeOf(m),
    inv: invOf(s, id),
  };
}

function uniqueSlug(s: State, wanted: string, ownId: string | null): string {
  const taken = new Set<string>();
  for (const p of s.base.products) taken.add(p.slug);
  for (const p of s.rows.products) if (p.slug && p.id !== ownId) taken.add(p.slug);
  const root = wanted || 'product';
  let slug = root;
  for (let i = 2; taken.has(slug); i++) slug = `${root}-${i}`;
  return slug;
}

export function validateDoc(doc: ProductDoc): void {
  const n = doc.name.trim().length;
  if (n < 2) throw new AppError('invalid', 'Type the part name (at least 2 characters).', '23514');
  if (n > 120) throw new AppError('invalid', 'Name must be 2 to 120 characters.', '23514');
  if (!doc.categoryId) throw new AppError('invalid', 'Choose a category.', '23502');
}

export function cleanDoc(doc: ProductDoc): ProductDoc {
  return {
    ...doc,
    name: doc.name.trim(),
    brand: doc.brand?.trim() || null,
    partNumber: doc.partNumber?.trim() || null,
    altPartNumbers: doc.altPartNumbers.map((a) => a.trim()).filter(Boolean),
    description: doc.description?.trim() || null,
    specs: doc.specs.map(([k, v]) => [k.trim(), v.trim()] as [string, string]).filter(([k, v]) => k && v),
    fitNote: doc.fitNote?.trim() || null,
    packLabel: doc.packLabel?.trim() || null,
  };
}

/** What to write for a save: the row (null = no row needed, delete it if there is one) and the product's id and slug. */
export function planSave(s: State, id: string | null, rawDoc: ProductDoc, status: ShopStatus, now: string): { row: ProductRow | null; id: string; slug: string } {
  validateDoc(rawDoc);
  const doc = cleanDoc(rawDoc);
  if (id === null) {
    const nid = newProductId();
    const slug = uniqueSlug(s, slugify([doc.brand, doc.name].filter(Boolean).join(' ')), null);
    return { row: { id: nid, isNew: true, status, doc, slug, updatedAt: now, deletedAt: null }, id: nid, slug };
  }
  const row = rowOf(s, id);
  if (row?.isNew) return { row: { ...row, status, doc, updatedAt: now }, id, slug: row.slug ?? '' };
  const b = baseOf(s, id);
  if (!b) throw notFound();
  const d = diffDoc(pickDoc(b), doc);
  if (Object.keys(d).length === 0 && status === 'published') return { row: null, id, slug: b.slug };
  return { row: { id, isNew: false, status, doc: d, slug: null, updatedAt: now, deletedAt: null }, id, slug: b.slug };
}

/** Status-only change for one product. */
export function planStatus(s: State, id: string, status: ShopStatus, now: string): ProductRow | null | 'same' {
  const row = rowOf(s, id);
  if (row) {
    if (row.status === status) return 'same';
    if (!row.isNew && Object.keys(row.doc).length === 0 && status === 'published') return null;
    return { ...row, status, updatedAt: now };
  }
  const b = baseOf(s, id);
  if (!b) throw notFound();
  if (status === 'published') return 'same';
  return { id, isNew: false, status, doc: {}, slug: null, updatedAt: now, deletedAt: null };
}

/* ---------- categories ---------- */

const dupCat = (name: string) => new AppError('duplicate', `A category called ${name} already exists here.`, '23505');

/** The row to write for a category, starting from the catalogue's own values when the shop has not changed it yet. */
function catRow(s: State, id: string): CategoryChange {
  const own = s.rows.categories.find((c) => c.id === id);
  if (own) return { ...own };
  const b = s.base.categories.find((c) => c.id === id);
  if (!b) throw new AppError('notfound', 'That category no longer exists.', 'P0002');
  return { id: b.id, parentId: b.parentId, name: b.name, slug: b.slug, sortOrder: null, hidden: false, isNew: false };
}

export function planCategoryCreate(s: State, name: string, parentId: string | null): CategoryChange {
  const nm = name.trim();
  if (!nm || nm.length > 60) throw new AppError('invalid', 'Category name must be 1 to 60 characters.', '23514');
  const cats = catalogueOf(s).categories;
  if (parentId) {
    const p = cats.find((c) => c.id === parentId);
    if (!p) throw new AppError('notfound', 'That category no longer exists.', 'P0002');
    if (p.parentId) throw new AppError('invalid', 'A subcategory cannot have its own subcategories. Only two levels are allowed.', '23514');
  }
  const sibs = cats.filter((c) => c.parentId === parentId);
  if (sibs.some((c) => c.name.toLowerCase() === nm.toLowerCase())) throw dupCat(nm);
  const slugs = new Set(cats.map((c) => c.slug));
  const root = slugify(nm) || 'category';
  let slug = root;
  for (let i = 2; slugs.has(slug); i++) slug = `${root}-${i}`;
  const sortOrder = sibs.reduce((m, c) => Math.max(m, c.sortOrder), -1) + 1;
  return { id: 'c-' + slug, parentId, name: nm, slug, sortOrder, hidden: false, isNew: true };
}

export function planCategoryUpdate(s: State, id: string, v: { name?: string; hidden?: boolean; parentId?: string | null }): CategoryChange {
  const row = catRow(s, id);
  const cats = catalogueOf(s).categories;
  const cur = cats.find((c) => c.id === id)!;
  if (v.name !== undefined) {
    const nm = v.name.trim();
    if (!nm || nm.length > 60) throw new AppError('invalid', 'Category name must be 1 to 60 characters.', '23514');
    const parentId = v.parentId !== undefined ? v.parentId : cur.parentId;
    if (cats.some((c) => c.id !== id && c.parentId === parentId && c.name.toLowerCase() === nm.toLowerCase())) throw dupCat(nm);
    row.name = nm;
  }
  if (v.hidden !== undefined) row.hidden = v.hidden;
  if (v.parentId !== undefined && v.parentId !== cur.parentId) {
    if (cats.some((c) => c.parentId === id)) throw new AppError('invalid', 'This category has subcategories, so it cannot be moved under another one.', '23514');
    if (v.parentId) {
      const p = cats.find((c) => c.id === v.parentId);
      if (!p || p.parentId) throw new AppError('invalid', 'A subcategory can only go under a main category.', '23514');
      if (cats.some((c) => c.parentId === v.parentId && c.name.toLowerCase() === (v.name ?? cur.name).toLowerCase())) throw dupCat(v.name ?? cur.name);
    }
    row.parentId = v.parentId;
    row.sortOrder = cats.filter((c) => c.parentId === v.parentId).reduce((m, c) => Math.max(m, c.sortOrder), -1) + 1;
  }
  return row;
}

export function planReorder(s: State, ids: string[]): CategoryChange[] {
  return ids.map((id, i) => ({ ...catRow(s, id), sortOrder: i }));
}

export function planCategoryRemove(s: State, id: string): void {
  const cats = catalogueOf(s).categories;
  const c = cats.find((x) => x.id === id);
  if (!c) throw new AppError('notfound', 'That category no longer exists.', 'P0002');
  if (!c.isNew) throw new AppError('inuse', 'Categories from the catalogue cannot be deleted. Hide it instead.', '23503');
  if (c.productCount > 0 || cats.some((x) => x.parentId === id)) throw new AppError('inuse', 'This category still has products or subcategories, so it cannot be deleted.', '23503');
}

/** The deleted products still inside the 30 day bin, newest first. */
export function binOf(s: State, nowMs: number): { id: string; name: string; deletedAt: string }[] {
  return s.rows.products
    .filter((p) => p.deletedAt && nowMs - new Date(p.deletedAt).getTime() < BIN_DAYS * 86_400_000)
    .map((p) => ({ id: p.id, name: (p.doc.name as string) || 'Product', deletedAt: p.deletedAt! }))
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}
