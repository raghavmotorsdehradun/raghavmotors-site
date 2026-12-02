/**
 * Pure merge of the shop's changes (Overlay, see overlay-types.ts) over the bundled catalogue
 * (catalogue.gen.json). No I/O. Used by the public site (catalogue.ts patches single products with
 * buildRawProduct) and by the admin (decodeBase, mergeProducts, mergeCategories, diffDoc).
 *
 * Raw shapes are the compact tuples written by catalogue/unify/export_site.py. Two optional trailing
 * elements are added here for shop changes: [16] stock ('in_stock'), [17] further photos.
 */
import type { CategoryChange, Overlay, ProductChange, ProductDoc, ProductFit, ProductPhoto, ShopStatus, SpecRow, StockLabel } from './overlay-types';

export type RawModel = [name: string, slug: string, yearFrom: number | null, yearTo: number | null, aliases: string[], count: number];
export type RawMake = [name: string, slug: string, showOnHome: number, models: RawModel[]];
export type RawCat = [name: string, slug: string, kids: [name: string, slug: string, count: number][]];
export type RawFit = [modelIndex: number, yearFrom: number | null, yearTo: number | null, note: string | null];
export type RawProduct = [
  id: string, slug: string, name: string, brandIdx: number, subIdx: number, partNumber: string | null, alts: string[],
  optionName: string | null, options: [label: string | null, partNumber: string | null][], description: string | null,
  flags: number, noteIdx: number | null, fits: RawFit[], packLabel: string | null,
  photo: [full: string, thumb: string, scope: number] | null, specs: Record<string, string> | undefined,
  stock?: StockLabel, morePhotos?: [full: string, thumb: string][],
];
export interface RawCatalogue { makes: RawMake[]; cats: RawCat[]; brands: string[]; notes: string[]; products: RawProduct[] }

/** flag bits in RawProduct[10] */
export const FLAG_ANY_CAR = 1;
export const FLAG_UNIVERSAL = 2;
export const FLAG_OEM = 4;

/* ---------------------------------------------------------------- decode */

export interface BaseProduct extends ProductDoc {
  id: string;
  slug: string;
  /** Position in the base file; the RM code is "RM" + (1001 + index). */
  index: number;
  /** The photo is a shared family photo ("Representative photo"), not this product's own. */
  familyPhoto: boolean;
  /** Catalogue flag 1: shown for any car. Kept as is for base products. */
  anyCar: boolean;
}
export interface BaseCategory { id: string; parentId: string | null; name: string; slug: string; sortOrder: number }
export interface BaseMake { id: string; name: string; slug: string; models: { id: string; name: string; slug: string; yearFrom: number | null; yearTo: number | null }[] }
export interface BaseCatalogue { products: BaseProduct[]; categories: BaseCategory[]; brands: string[]; makes: BaseMake[]; notes: string[] }

/** "c-<slug>" for a top level category; a subcategory with the same slug as its parent gets "-all". */
export const subCategoryId = (parentSlug: string, slug: string) => `c-${slug === parentSlug ? `${slug}-all` : slug}`;

export function decodeBase(raw: RawCatalogue): BaseCatalogue {
  const makes: BaseMake[] = raw.makes.map(([name, slug, , models]) => ({
    id: `mk-${slug}`, name, slug,
    models: models.map(([mn, ms, yf, yt]) => ({ id: `md-${slug}-${ms}`, name: mn, slug: ms, yearFrom: yf, yearTo: yt })),
  }));
  const modelIds = makes.flatMap((m) => m.models.map((x) => x.id));
  const categories: BaseCategory[] = [];
  const subIds: string[] = [];
  raw.cats.forEach(([name, slug, kids], i) => {
    const id = `c-${slug}`;
    categories.push({ id, parentId: null, name, slug, sortOrder: i });
    kids.forEach(([kn, ks], j) => {
      const kid = subCategoryId(slug, ks);
      subIds.push(kid);
      categories.push({ id: kid, parentId: id, name: kn, slug: kid.slice(2), sortOrder: j });
    });
  });
  const products: BaseProduct[] = raw.products.map((r, index) => ({
    id: r[0], slug: r[1], index,
    name: r[2],
    brand: raw.brands[r[3]] ?? null,
    categoryId: subIds[r[4]] ?? '',
    partNumber: r[5],
    altPartNumbers: r[6],
    description: r[9],
    stock: r[16] ?? 'on_order',
    specs: Object.entries(r[15] ?? {}).map(([k, v]) => [k, String(v)] as SpecRow),
    options: r[8].length ? { name: r[7] ?? 'Option', values: r[8].map(([label, partNumber]) => ({ label: label ?? '', partNumber })) } : null,
    universal: (r[10] & FLAG_UNIVERSAL) === FLAG_UNIVERSAL,
    fits: r[12].map(([mi, yf, yt, note]): ProductFit => ({ modelId: modelIds[mi] ?? '', yearFrom: yf, yearTo: yt, note })),
    fitNote: r[11] === null ? null : (raw.notes[r[11]] ?? null),
    packLabel: r[13],
    photos: r[14] ? [{ full: r[14][0], thumb: r[14][1] }] : [],
    familyPhoto: !!r[14] && r[14][2] === 1,
    anyCar: (r[10] & FLAG_ANY_CAR) === FLAG_ANY_CAR,
  }));
  return { products, categories, brands: raw.brands.slice(), makes, notes: raw.notes.slice() };
}

/* ---------------------------------------------------------------- merge (admin views) */

export interface MergedProduct extends BaseProduct {
  status: ShopStatus;
  isNew: boolean;
  /** The shop has a change row for it (edited, hidden or discontinued). */
  changed: boolean;
  updatedAt: string | null;
}

const EMPTY_DOC: ProductDoc = {
  name: '', brand: null, categoryId: '', partNumber: null, altPartNumbers: [], description: null, stock: 'on_order',
  specs: [], options: null, universal: false, fits: [], fitNote: null, packLabel: null, photos: [],
};

/** Fields of `doc` that apply: an empty photos list means "keep the catalogue photo". */
function applicable(doc: Partial<ProductDoc>): Partial<ProductDoc> {
  const d = { ...doc };
  if (d.photos && d.photos.length === 0) delete d.photos;
  return d;
}

/** Base order first (all statuses), then shop-made products in the overlay's order. */
export function mergeProducts(base: BaseCatalogue, ov: Overlay): MergedProduct[] {
  const changes = new Map(ov.products.map((c) => [c.id, c]));
  const out: MergedProduct[] = base.products.map((p) => {
    const c = changes.get(p.id);
    if (!c) return { ...p, status: 'published', isNew: false, changed: false, updatedAt: null };
    const d = applicable(c.doc);
    return { ...p, ...d, id: p.id, slug: p.slug, index: p.index, anyCar: p.anyCar, familyPhoto: d.photos ? false : p.familyPhoto, status: c.status, isNew: false, changed: true, updatedAt: c.updatedAt };
  });
  let n = 0;
  for (const c of ov.products) {
    if (!c.isNew) continue;
    const d = applicable(c.doc);
    const doc = { ...EMPTY_DOC, ...d };
    out.push({ ...doc, id: c.id, slug: c.slug ?? c.id, index: base.products.length + n++, familyPhoto: false, anyCar: doc.universal, status: c.status, isNew: true, changed: true, updatedAt: c.updatedAt });
  }
  return out;
}

export interface MergedCategory extends BaseCategory { hidden: boolean; isNew: boolean }

/** Top level categories in sort order, each followed by its subcategories in sort order. */
export function mergeCategories(base: BaseCatalogue, ov: Overlay): MergedCategory[] {
  const changes = new Map<string, CategoryChange>(ov.categories.map((c) => [c.id, c]));
  const all: MergedCategory[] = base.categories.map((c) => {
    const ch = changes.get(c.id);
    // a catalogue category keeps its slug and its parent; the shop may rename, reorder and hide it
    return ch ? { ...c, name: ch.name, sortOrder: ch.sortOrder ?? c.sortOrder, hidden: ch.hidden, isNew: false } : { ...c, hidden: false, isNew: false };
  });
  let last = Math.max(1000, ...base.categories.map((c) => c.sortOrder)) + 1;
  for (const ch of ov.categories) {
    if (!ch.isNew) continue;
    all.push({ id: ch.id, parentId: ch.parentId, name: ch.name, slug: ch.slug, sortOrder: ch.sortOrder ?? last++, hidden: ch.hidden, isNew: true });
  }
  const bySort = (a: MergedCategory, b: MergedCategory) => a.sortOrder - b.sortOrder;
  const tops = all.filter((c) => !c.parentId).sort(bySort);
  return tops.flatMap((t) => [t, ...all.filter((c) => c.parentId === t.id).sort(bySort)]);
}

/** Only the fields whose JSON differs from the base (what a ProductChange.doc for a catalogue product carries). */
export function diffDoc(base: ProductDoc, doc: ProductDoc): Partial<ProductDoc> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(EMPTY_DOC) as (keyof ProductDoc)[]) {
    if (JSON.stringify(base[k]) !== JSON.stringify(doc[k])) out[k] = doc[k];
  }
  return out as Partial<ProductDoc>;
}

/* ---------------------------------------------------------------- encode one product (site) */

/** Lookups that turn ids and names into the raw file's indexes. The site and applyOverlayToRaw each supply their own. */
export interface RawCtx {
  /** index into the brand list (added when new); -1 for none */
  brand(name: string | null): number;
  /** index into the flat subcategory list, undefined when the category is unknown */
  sub(categoryId: string): number | undefined;
  /** index into the flat model list, undefined when unknown */
  model(modelId: string): number | undefined;
  /** index into the notes list (added when new); null for none */
  note(text: string | null): number | null;
}

const clean = (s: string | null | undefined) => (s ?? '').trim();

/**
 * The raw tuple for a product after the shop's change: the catalogue tuple with the edited fields
 * replaced, or a fresh tuple for a shop-made product. null when the product cannot be shown
 * (its category is unknown).
 */
export function buildRawProduct(base: RawProduct | null, ch: ProductChange, ctx: RawCtx): RawProduct | null {
  const d = applicable(ch.doc);
  let r: RawProduct;
  if (base) r = [...base] as RawProduct;
  else {
    const sub = d.categoryId ? ctx.sub(d.categoryId) : undefined;
    if (sub === undefined) return null;
    r = [ch.id, ch.slug ?? ch.id, '', -1, sub, null, [], null, [], null, 0, null, [], null, null, undefined];
  }
  if (d.name !== undefined) r[2] = clean(d.name);
  if (d.brand !== undefined) r[3] = ctx.brand(clean(d.brand) || null);
  if (d.categoryId !== undefined) {
    const sub = ctx.sub(d.categoryId);
    if (sub === undefined) return null;
    r[4] = sub;
  }
  if (d.partNumber !== undefined) r[5] = clean(d.partNumber) || null;
  if (d.altPartNumbers !== undefined) r[6] = d.altPartNumbers.map(clean).filter(Boolean);
  if (d.description !== undefined) r[9] = clean(d.description) || null;
  if (d.stock !== undefined) r[16] = d.stock;
  if (d.specs !== undefined) {
    const o: Record<string, string> = {};
    for (const [k, v] of d.specs) if (clean(k) && clean(v)) o[clean(k)] = clean(v);
    r[15] = Object.keys(o).length ? o : undefined;
  }
  if (d.options !== undefined) {
    r[7] = d.options ? clean(d.options.name) || null : null;
    r[8] = d.options ? d.options.values.map((v) => [clean(v.label) || null, clean(v.partNumber) || null] as [string | null, string | null]) : [];
  }
  if (d.universal !== undefined) {
    // a new product has no catalogue "any car" flag, so its anyCar follows universal; a catalogue one keeps flag 1
    if (!base) r[10] = d.universal ? FLAG_ANY_CAR | FLAG_UNIVERSAL : 0;
    else r[10] = d.universal ? r[10] | FLAG_UNIVERSAL : r[10] & ~FLAG_UNIVERSAL;
  }
  if (d.fits !== undefined) {
    r[12] = [];
    for (const f of d.fits) {
      const mi = ctx.model(f.modelId);
      if (mi !== undefined) r[12].push([mi, f.yearFrom, f.yearTo, f.note]);
    }
  }
  if (d.fitNote !== undefined) r[11] = ctx.note(clean(d.fitNote) || null);
  if (d.packLabel !== undefined) r[13] = clean(d.packLabel) || null;
  if (d.photos) {
    const [first, ...rest] = d.photos as ProductPhoto[];
    r[14] = [first!.full, first!.thumb, 0];
    r[17] = rest.length ? rest.map((p) => [p.full, p.thumb] as [string, string]) : undefined;
  }
  return r;
}

/* ---------------------------------------------------------------- whole catalogue (admin, tests) */

export interface OverlaidCatalogue extends RawCatalogue {
  shop: {
    status: Record<string, ShopStatus>;
    /** category ids hidden by the shop, including the subcategories of a hidden top level one */
    hiddenCategoryIds: string[];
    featured: string[];
  };
}

/**
 * Rebuilds the whole raw catalogue with the overlay applied (new products appended, new categories
 * added, product tuples patched). The site itself patches in place (catalogue.ts) because this
 * touches every product; use this one in the admin and in tests.
 */
export function applyOverlayToRaw(raw: RawCatalogue, ov: Overlay): OverlaidCatalogue {
  const catChange = new Map(ov.categories.map((c) => [c.id, c]));
  type Kid = { id: string; tuple: [string, string, number]; sort: number; oldIdx: number; hidden: boolean };
  type Top = { id: string; name: string; slug: string; sort: number; hidden: boolean; kids: Kid[] };
  const tops: Top[] = [];
  let oldIdx = 0;
  raw.cats.forEach(([name, slug, kids], i) => {
    const id = `c-${slug}`;
    const ch = catChange.get(id);
    tops.push({
      id, name: ch?.name ?? name, slug, sort: ch?.sortOrder ?? i, hidden: ch?.hidden ?? false,
      kids: kids.map(([kn, ks, count], j) => {
        const kid = subCategoryId(slug, ks);
        const kc = catChange.get(kid);
        return { id: kid, tuple: [kc?.name ?? kn, ks, count], sort: kc?.sortOrder ?? j, oldIdx: oldIdx++, hidden: kc?.hidden ?? false };
      }),
    });
  });
  let last = raw.cats.length + 1000;
  for (const c of ov.categories) if (c.isNew && !c.parentId) tops.push({ id: c.id, name: c.name, slug: c.slug, sort: c.sortOrder ?? last++, hidden: c.hidden, kids: [] });
  for (const c of ov.categories) {
    if (!c.isNew || !c.parentId) continue;
    const t = tops.find((x) => x.id === c.parentId);
    t?.kids.push({ id: c.id, tuple: [c.name, c.slug, 0], sort: c.sortOrder ?? last++, oldIdx: -1, hidden: c.hidden });
  }
  tops.sort((a, b) => a.sort - b.sort);
  const subIdxById = new Map<string, number>();
  const oldToNew = new Map<number, number>();
  const hiddenCategoryIds: string[] = [];
  const cats: RawCat[] = tops.map((t) => {
    if (t.hidden) hiddenCategoryIds.push(t.id);
    t.kids.sort((a, b) => a.sort - b.sort);
    return [t.name, t.slug, t.kids.map((k) => {
      const n = subIdxById.size;
      subIdxById.set(k.id, n);
      if (k.oldIdx >= 0) oldToNew.set(k.oldIdx, n);
      if (k.hidden || t.hidden) hiddenCategoryIds.push(k.id);
      return k.tuple;
    })];
  });

  const brands = raw.brands.slice();
  const notes = raw.notes.slice();
  for (const b of ov.brands) if (!brands.includes(b)) brands.push(b);
  const modelIdx = new Map<string, number>();
  let mi = 0;
  for (const mk of raw.makes) for (const m of mk[3]) modelIdx.set(`md-${mk[1]}-${m[1]}`, mi++);
  const ctx: RawCtx = {
    brand: (name) => {
      if (!name) return -1;
      let i = brands.indexOf(name);
      if (i < 0) { brands.push(name); i = brands.length - 1; }
      return i;
    },
    sub: (id) => subIdxById.get(id),
    model: (id) => modelIdx.get(id),
    note: (text) => {
      if (!text) return null;
      let i = notes.indexOf(text);
      if (i < 0) { notes.push(text); i = notes.length - 1; }
      return i;
    },
  };

  const changes = new Map(ov.products.map((c) => [c.id, c]));
  const status: Record<string, ShopStatus> = {};
  const products: RawProduct[] = raw.products.map((p) => {
    const moved = [...p] as RawProduct;
    moved[4] = oldToNew.get(p[4]) ?? p[4];
    const c = changes.get(p[0]);
    if (!c) return moved;
    status[p[0]] = c.status;
    // move the tuple to the new category numbering first, then patch it (a patched categoryId is resolved by ctx.sub)
    return buildRawProduct(moved, c, ctx) ?? moved;
  });
  for (const c of ov.products) {
    if (!c.isNew) continue;
    const r = buildRawProduct(null, c, ctx);
    status[c.id] = c.status;
    if (r) products.push(r);
  }
  return { ...raw, cats, brands, notes, products, shop: { status, hiddenCategoryIds, featured: ov.featured.slice() } };
}
