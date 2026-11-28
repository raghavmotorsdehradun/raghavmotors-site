import type { Category, ListRow, Make, Model } from './data/types';
import type { FitmentInput } from '../lib/database.types';

export interface CatGroup { parent: Category; children: Category[] }

export function groupCategories(all: Category[]): CatGroup[] {
  const bySort = (a: Category, b: Category) => a.sort_order - b.sort_order || a.name.localeCompare(b.name);
  return all
    .filter((c) => !c.parent_id)
    .sort(bySort)
    .map((p) => ({ parent: p, children: all.filter((c) => c.parent_id === p.id).sort(bySort) }));
}

/** ids matched by a category filter: itself plus its children when top level. */
export function categoryIds(all: Category[], id: string): string[] {
  return [id, ...all.filter((c) => c.parent_id === id).map((c) => c.id)];
}

export function categoryPath(all: Category[], id: string): string {
  const c = all.find((x) => x.id === id);
  if (!c) return '';
  const p = c.parent_id ? all.find((x) => x.id === c.parent_id) : null;
  return p ? `${p.name} › ${c.name}` : c.name;
}

export const BADGE: Record<string, string> = {
  live: 'Live',
  hidden: 'Hidden',
  needs_photo: 'Add a photo to show it',
  category_hidden: 'Category is hidden',
  deleted: 'Deleted',
};
export const badgeFor = (r: Pick<ListRow, 'not_live_reason'>) => BADGE[r.not_live_reason ?? 'live'];

export function fitLabel(f: FitmentInput, makes: Make[], models: Model[]): string {
  const mk = makes.find((m) => m.id === f.make_id)?.name.replace(/\s+Suzuki$/i, '') ?? '?';
  const md = f.model_id ? models.find((m) => m.id === f.model_id)?.name ?? '?' : null;
  const y = f.year_from && f.year_to ? (f.year_from === f.year_to ? `${f.year_from}` : `${f.year_from}–${f.year_to}`) : f.year_from ? `${f.year_from}+` : f.year_to ? `up to ${f.year_to}` : '';
  const base = md ? [md, y].filter(Boolean).join(' ') : `All ${mk}`;
  const full = md ? `${mk} ${base}` : base;
  return f.note ? `${full} (${f.note})` : full;
}

export function daysAgo(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

export function store<T>(key: string, fallback: T): { get(): T; set(v: T): void; clear(): void } {
  return {
    get() { try { const s = sessionStorage.getItem(key); return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; } },
    set(v) { try { sessionStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } },
    clear() { try { sessionStorage.removeItem(key); } catch { /* ignore */ } },
  };
}

/* ---------- product form state and rules (data-contract section 3) ---------- */
import type { ProductInput } from './data/types';

export interface FormState {
  name: string;
  category_id: string;
  brand_id: string;
  part_number: string;
  alt: string[];
  description: string;
  stock: 'in_stock' | 'on_order';
  is_universal: boolean;
  is_featured: boolean;
  featured_order: string;
  is_visible: boolean;
  fits: FitmentInput[];
}

export const EMPTY_FORM: FormState = {
  name: '', category_id: '', brand_id: '', part_number: '', alt: [], description: '', stock: 'in_stock',
  is_universal: false, is_featured: false, featured_order: '0', is_visible: true, fits: [],
};

export function toFormState(i: ProductInput, fits: FitmentInput[]): FormState {
  return {
    name: i.name, category_id: i.category_id, brand_id: i.brand_id ?? '', part_number: i.part_number ?? '',
    alt: [...i.alt_part_numbers], description: i.description ?? '', stock: i.stock, is_universal: i.is_universal,
    is_featured: i.is_featured, featured_order: String(i.featured_order ?? 0), is_visible: i.is_visible, fits: fits.map((f) => ({ ...f })),
  };
}

export function toInput(f: FormState): ProductInput {
  return {
    name: f.name.trim(),
    category_id: f.category_id,
    brand_id: f.brand_id || null,
    part_number: f.part_number.trim() || null,
    alt_part_numbers: f.alt.map((a) => a.trim()).filter(Boolean),
    description: f.description.trim() || null,
    stock: f.stock,
    is_universal: f.is_universal,
    is_featured: f.is_featured,
    featured_order: Math.max(0, Math.min(999, parseInt(f.featured_order, 10) || 0)),
    is_visible: f.is_visible,
  };
}

export type FormErrors = Partial<Record<'name' | 'category_id' | 'part_number' | 'description', string>>;

export function validateProduct(f: FormState): FormErrors {
  const e: FormErrors = {};
  const n = f.name.trim().length;
  if (n === 0) e.name = 'Type the part name.';
  else if (n < 2) e.name = 'Name needs at least 2 characters.';
  else if (n > 120) e.name = `Name is ${n - 120} too long (120 characters at most).`;
  if (!f.category_id) e.category_id = 'Choose a category.';
  if (f.part_number.trim().length > 40) e.part_number = 'Part number can be 40 characters at most.';
  if (f.description.trim().length > 600) e.description = `Description is ${f.description.trim().length - 600} too long (600 characters at most).`;
  return e;
}

/** Same make + model + years is a duplicate even when the note differs (the database refuses it). */
export const fitKey = (f: FitmentInput) => [f.make_id, f.model_id ?? '', f.year_from ?? '', f.year_to ?? ''].join('|');

export function swapAt<T>(list: T[], i: number, dir: -1 | 1): T[] {
  const next = [...list];
  const a = next[i], b = next[i + dir];
  if (a === undefined || b === undefined) return next;
  next[i] = b;
  next[i + dir] = a;
  return next;
}
