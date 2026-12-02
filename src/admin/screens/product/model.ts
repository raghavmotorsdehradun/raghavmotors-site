/** Editor state, conversion to and from ProductDoc, and the plain-code checks. No UI here. */
import type { AdminCatalogue } from '../../store/types';
import type { ProductDoc, ProductFit, ProductPhoto, ShopStatus, StockLabel } from '../../../lib/data/overlay-types';
import { specRows } from '../../../lib/specs';

let n = 0;
export const uid = (p = 'k') => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;

export interface SpecUi { id: string; key: string; label: string; value: string }
export interface PendingPhoto { full: Blob; thumb: Blob; ext: 'webp' | 'jpg'; original: boolean; url: string }
export interface PhotoItem { id: string; saved?: ProductPhoto; pending?: PendingPhoto }
export interface FitUi extends ProductFit { id: string }
export interface OptionUi { id: string; label: string; partNumber: string }

export interface Draft {
  name: string;
  brand: string | null;
  categoryId: string;
  partNumber: string;
  altPartNumbers: string[];
  description: string;
  stock: StockLabel;
  specs: SpecUi[];
  hasOptions: boolean;
  optionName: string;
  optionValues: OptionUi[];
  universal: boolean;
  fits: FitUi[];
  fitNote: string;
  packLabel: string;
  photos: PhotoItem[];
  status: ShopStatus;
  featured: boolean;
}

/** Label for a spec key, the same one the site prints. Free labels come back tidied but readable. */
export function labelOf(key: string): string {
  return specRows({ [key]: 'x' })[0]?.label ?? key;
}

export function emptyDraft(): Draft {
  return {
    name: '', brand: null, categoryId: '', partNumber: '', altPartNumbers: [], description: '', stock: 'in_stock',
    specs: [], hasOptions: false, optionName: '', optionValues: [], universal: false, fits: [], fitNote: '', packLabel: '',
    photos: [], status: 'hidden', featured: false,
  };
}

export function toDraft(doc: ProductDoc, status: ShopStatus, featured: boolean): Draft {
  return {
    name: doc.name ?? '',
    brand: doc.brand ?? null,
    categoryId: doc.categoryId ?? '',
    partNumber: doc.partNumber ?? '',
    altPartNumbers: [...(doc.altPartNumbers ?? [])],
    description: doc.description ?? '',
    stock: doc.stock ?? 'in_stock',
    specs: (doc.specs ?? []).map(([key, value]) => ({ id: uid('s'), key, label: labelOf(key), value: String(value ?? '') })),
    hasOptions: !!doc.options,
    optionName: doc.options?.name ?? '',
    optionValues: (doc.options?.values ?? []).map((v) => ({ id: uid('o'), label: v.label, partNumber: v.partNumber ?? '' })),
    universal: !!doc.universal,
    fits: (doc.fits ?? []).map((f) => ({ ...f, id: uid('f') })),
    fitNote: doc.fitNote ?? '',
    packLabel: doc.packLabel ?? '',
    photos: (doc.photos ?? []).map((p) => ({ id: uid('p'), saved: p })),
    status,
    featured,
  };
}

/** A copy for "Duplicate": name + " copy", hidden, no photos, not featured. */
export function duplicateOf(doc: ProductDoc): Draft {
  const d = toDraft(doc, 'hidden', false);
  d.name = `${doc.name} copy`.trim();
  d.photos = [];
  return d;
}

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');
const orNull = (s: string) => (clean(s) ? clean(s) : null);

/** The key a typed label is stored under: a known key when the label is that key's label, else the text as typed. */
export function keyForLabel(label: string, current: SpecUi | null, known: string[]): string {
  const typed = clean(label);
  if (current && typed === current.label) return current.key;
  const hit = known.find((k) => labelOf(k).toLowerCase() === typed.toLowerCase());
  return hit ?? typed;
}

export function toDoc(d: Draft, photos: ProductPhoto[]): ProductDoc {
  const specs = d.specs
    .map((s) => [s.key, clean(s.value)] as [string, string])
    .filter(([k, v]) => clean(k) && v);
  const optionValues = d.optionValues.map((v) => ({ label: clean(v.label), partNumber: orNull(v.partNumber) })).filter((v) => v.label);
  return {
    name: clean(d.name),
    brand: orNull(d.brand ?? ''),
    categoryId: d.categoryId,
    partNumber: orNull(d.partNumber),
    altPartNumbers: d.altPartNumbers.map(clean).filter(Boolean),
    description: d.description.trim() ? d.description.trim() : null,
    stock: d.stock,
    specs,
    options: d.hasOptions && optionValues.length ? { name: clean(d.optionName) || 'Size', values: optionValues } : null,
    universal: d.universal,
    fits: d.universal ? [] : d.fits.map(({ id: _id, ...f }) => ({ modelId: f.modelId, yearFrom: f.yearFrom, yearTo: f.yearTo, note: orNull(f.note ?? '') })),
    fitNote: orNull(d.fitNote),
    packLabel: orNull(d.packLabel),
    photos,
  };
}

/** What counts as "changed": everything typed, the photo order, and any photo waiting to upload. */
export function snapshot(d: Draft): string {
  return JSON.stringify({
    ...d,
    specs: d.specs.map((s) => [s.key, s.label, s.value]),
    optionValues: d.optionValues.map((o) => [o.label, o.partNumber]),
    fits: d.fits.map(({ id: _i, ...f }) => f),
    photos: d.photos.map((p) => (p.saved ? p.saved.full : `pending:${p.id}`)),
  });
}

export const SITE_NAME_MAX = 70;

/** The name as the site shows it: the brand in front unless the name already starts with it. */
export function siteName(brand: string | null, name: string): string {
  const b = (brand ?? '').trim();
  const nm = name.trim();
  if (!b || nm.toLowerCase().startsWith(b.toLowerCase())) return nm;
  return `${b} ${nm}`.trim();
}

export interface Checks {
  errors: { name?: string; categoryId?: string };
  warnings: { id: string; text: string; link?: { href: string; label: string } }[];
}

export function runChecks(d: Draft, cat: AdminCatalogue, selfId: string | null): Checks {
  const errors: Checks['errors'] = {};
  if (!clean(d.name)) errors.name = 'Add a name.';
  if (!d.categoryId) errors.categoryId = 'Pick a category and subcategory.';
  const warnings: Checks['warnings'] = [];
  const pn = clean(d.partNumber).toLowerCase();
  if (pn) {
    const b = (d.brand ?? '').trim().toLowerCase();
    const other = cat.products.find((p) => p.id !== selfId && (p.partNumber ?? '').trim().toLowerCase() === pn && (p.brand ?? '').trim().toLowerCase() === b);
    if (other) warnings.push({ id: 'dup', text: `${other.brand ? other.brand + ' ' : ''}part number ${other.partNumber} is already used by “${other.name}”.`, link: { href: `#/products/${other.id}`, label: 'Open it' } });
  }
  if (d.status === 'published' && d.photos.length === 0) {
    const own = selfId ? cat.products.find((p) => p.id === selfId) : null;
    if (!own?.thumb) warnings.push({ id: 'nophoto', text: 'This product has no photo yet. It will show on the site without one.' });
  }
  if (siteName(d.brand, d.name).length > SITE_NAME_MAX) warnings.push({ id: 'long', text: `The name is long. The site shows only the first ${SITE_NAME_MAX} characters.` });
  return { errors, warnings };
}

export function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
