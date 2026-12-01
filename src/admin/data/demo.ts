/**
 * Demo implementation: an in-memory copy of the SAMPLE catalogue. Any email and password logs in.
 * Nothing is saved: reloading the page puts everything back. Mirrors the database rules that matter
 * to the screens (unique names, two category levels, "still in use" refusals, 6 photos, 30 day bin).
 */
import {
  SAMPLE_BRANDS, SAMPLE_CATEGORIES, SAMPLE_FITMENTS, SAMPLE_IMAGES, SAMPLE_MAKES, SAMPLE_MODELS, SAMPLE_PRODUCTS, SAMPLE_SETTINGS,
} from '../../lib/data/sample-data';
import { AppError } from './errors';
import { makeDemoEnquiries } from './enquiries-demo';
import { PAGE_SIZE } from './types';
import type { AdminData, Brand, Category, ListRow, Make, Model, ProductFull, ProductInput, Settings, TapStat } from './types';
import type { NotLiveReason, Tables } from '../../lib/database.types';

type Product = Tables<'products'>;
type Image = Tables<'product_images'>;
type Fit = Tables<'product_fitments'>;

const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const uid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const dup = (what: string, name: string) => new AppError('duplicate', `A ${what} called ${name} already exists.`, '23505');
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function createDemoData(): AdminData {
  const categories: Category[] = SAMPLE_CATEGORIES.map((c) => ({ ...c }));
  const brands: Brand[] = SAMPLE_BRANDS.map((b) => ({ ...b }));
  const makes: Make[] = SAMPLE_MAKES.map((m) => ({ ...m }));
  const models: Model[] = SAMPLE_MODELS.map((m) => ({ ...m }));
  const products: Product[] = SAMPLE_PRODUCTS.map((p) => ({ ...p }));
  const images: Image[] = SAMPLE_IMAGES.map((i) => ({ ...i }));
  const fits: Fit[] = SAMPLE_FITMENTS.map((f) => ({ ...f }));
  let settings: Settings = { ...SAMPLE_SETTINGS };
  const KEY = 'rm-demo-in';
  const flag = (v?: boolean) => { try { if (v === undefined) return sessionStorage.getItem(KEY) === '1'; if (v) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch { /* ignore */ } return !!v; };
  let signedIn = flag();
  const listeners = new Set<() => void>();

  const catOf = (id: string) => categories.find((c) => c.id === id);
  const photosOf = (pid: string) => images.filter((i) => i.product_id === pid).sort((a, b) => a.sort_order - b.sort_order);

  function notLive(p: Product): NotLiveReason | null {
    if (p.deleted_at) return 'deleted';
    if (!p.is_visible) return 'hidden';
    if (photosOf(p.id).length === 0) return 'needs_photo';
    const c = catOf(p.category_id);
    const parent = c?.parent_id ? catOf(c.parent_id) : null;
    if (c && (!c.is_visible || (parent && !parent.is_visible))) return 'category_hidden';
    return null;
  }

  function toRow(p: Product): ListRow {
    const c = catOf(p.category_id);
    const parent = c?.parent_id ? catOf(c.parent_id) : null;
    const b = brands.find((x) => x.id === p.brand_id);
    const ph = photosOf(p.id);
    return {
      id: p.id, code: p.code, name: p.name, slug: p.slug, part_number: p.part_number, stock: p.stock,
      is_visible: p.is_visible, is_featured: p.is_featured, deleted_at: p.deleted_at, updated_at: p.updated_at,
      category_id: p.category_id, category_name: c?.name ?? '', parent_category_id: c?.parent_id ?? null,
      parent_category_name: parent?.name ?? null, brand_id: p.brand_id, brand_name: b?.name ?? null,
      photo_count: ph.length, last_edited_by: null, cover_thumb: ph[0]?.path_thumb ?? null, not_live_reason: notLive(p),
      search_text: p.search_text || [p.name, p.code, p.part_number, ...(p.alt_part_numbers || []), b?.name, c?.name].filter(Boolean).join(' ').toLowerCase(),
    };
  }

  function checkProduct(i: ProductInput) {
    const n = i.name.trim().length;
    if (n < 2 || n > 120) throw new AppError('invalid', 'Name must be 2 to 120 characters.', '23514');
    if (!i.category_id) throw new AppError('invalid', 'Please fill in the missing field.', '23502');
    if ((i.part_number ?? '').length > 40) throw new AppError('invalid', 'Part number can be 40 characters at most.', '23514');
    if ((i.description ?? '').length > 600) throw new AppError('invalid', 'Description can be 600 characters at most.', '23514');
    if (i.alt_part_numbers.length > 10) throw new AppError('invalid', 'You can add up to 10 other part numbers.', '23514');
  }
  const bytesNow = () => images.reduce((n, i) => n + (i.bytes ?? 0), 0);

  const demoPhotoUrl = (path: string) => (path.startsWith('blob:') || path.startsWith('data:') ? path : path.startsWith('sample/') ? '/' + path : path);

  const data: AdminData = {
    mode: 'demo',

    auth: {
      async session() { return signedIn ? { email: 'demo@example.com' } : null; },
      async signIn(email) { await wait(); signedIn = flag(true); void email; },
      async signOut() { signedIn = flag(false); },
      async isAdmin() { return signedIn; },
      async sendReset() { await wait(); },
      async setPassword() { await wait(); },
      async waitForRecoverySession() { return true; },
      onSignedOut(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    },

    products: {
      async list(q) {
        await wait(60);
        const words = q.search.toLowerCase().split(/\s+/).filter(Boolean);
        let rows = products.map(toRow).filter((r) => (q.deleted ? !!r.deleted_at : !r.deleted_at));
        rows = rows.filter((r) => words.every((w) => r.search_text.includes(w)));
        if (q.categoryIds) rows = rows.filter((r) => q.categoryIds!.includes(r.category_id));
        if (q.visibility === 'shown') rows = rows.filter((r) => r.is_visible);
        if (q.visibility === 'hidden') rows = rows.filter((r) => !r.is_visible);
        rows.sort((a, b) => (q.deleted ? b.deleted_at!.localeCompare(a.deleted_at!) : b.updated_at.localeCompare(a.updated_at)));
        const from = q.page * PAGE_SIZE;
        return { rows: rows.slice(from, from + PAGE_SIZE), total: rows.length, hasMore: from + PAGE_SIZE < rows.length };
      },
      async row(id) { const p = products.find((x) => x.id === id); return p ? toRow(p) : null; },
      async get(id): Promise<ProductFull> {
        await wait(60);
        const p = products.find((x) => x.id === id);
        if (!p) throw new AppError('notfound', 'That product no longer exists.', 'PGRST116');
        return {
          id: p.id, code: p.code, slug: p.slug, deleted_at: p.deleted_at,
          input: {
            name: p.name, category_id: p.category_id, brand_id: p.brand_id, part_number: p.part_number,
            alt_part_numbers: [...(p.alt_part_numbers ?? [])], description: p.description, stock: p.stock,
            is_universal: p.is_universal, is_featured: p.is_featured, featured_order: p.featured_order, is_visible: p.is_visible,
          },
          fitments: fits.filter((f) => f.product_id === id).map((f) => ({ make_id: f.make_id, model_id: f.model_id, year_from: f.year_from, year_to: f.year_to, note: f.note })),
          images: photosOf(id).map((i) => ({ id: i.id, path_thumb: i.path_thumb, path_full: i.path_full, sort_order: i.sort_order })),
          notLive: notLive(p),
          lastEditedBy: null,
        };
      },
      async create(input) {
        await wait();
        checkProduct(input);
        const max = Math.max(1000, ...products.map((p) => Number(p.code.slice(2)) || 0));
        const code = `RM${max + 1}`;
        let slug = slugify(input.name) || 'product';
        for (let n = 2; products.some((p) => p.slug === slug); n++) slug = `${slugify(input.name)}-${n}`;
        const p: Product = {
          specs: {}, ...input, id: uid(), code, slug, part_numbers_norm: '', search_text: '',
          created_at: nowIso(), updated_at: nowIso(), deleted_at: null,
        };
        products.push(p);
        return { id: p.id, code, slug };
      },
      async update(id, input) {
        await wait();
        checkProduct(input);
        const p = products.find((x) => x.id === id);
        if (!p) throw new AppError('denied', "Not saved. Your login doesn't have admin access.", '42501');
        Object.assign(p, input, { updated_at: nowIso(), search_text: '' });
      },
      async setFitments(id, list) {
        await wait();
        for (const f of list) {
          if (f.model_id && models.find((m) => m.id === f.model_id)?.make_id !== f.make_id) throw new AppError('inuse', "That model isn't a model of that car make.", '23503');
        }
        const keys = new Set<string>();
        for (const f of list) {
          const k = [f.make_id, f.model_id, f.year_from, f.year_to].join('|');
          if (keys.has(k)) throw new AppError('duplicate', 'That car is already in the list.', '23505');
          keys.add(k);
        }
        for (let i = fits.length - 1; i >= 0; i--) if (fits[i]?.product_id === id) fits.splice(i, 1);
        list.forEach((f) => fits.push({ id: uid(), product_id: id, ...f, created_at: nowIso() }));
      },
      async setVisible(id, visible) {
        await wait(60);
        const p = products.find((x) => x.id === id);
        if (p) { p.is_visible = visible; p.updated_at = nowIso(); }
      },
      async duplicate(id) {
        await wait();
        const p = products.find((x) => x.id === id && !x.deleted_at);
        if (!p) throw new AppError('notfound', 'That product no longer exists.', 'P0002');
        const made = await data.products.create({
          name: p.name.slice(0, 113) + ' (copy)', category_id: p.category_id, brand_id: p.brand_id, part_number: p.part_number,
          alt_part_numbers: [...p.alt_part_numbers], description: p.description, stock: p.stock, is_universal: p.is_universal,
          is_featured: false, featured_order: 0, is_visible: false,
        });
        fits.filter((f) => f.product_id === id).forEach((f) => fits.push({ ...f, id: uid(), product_id: made.id }));
        return made.id;
      },
      async trash(id) {
        await wait();
        const p = products.find((x) => x.id === id);
        if (p) { p.deleted_at = nowIso(); p.is_featured = false; }
      },
      async restore(id) {
        await wait();
        const p = products.find((x) => x.id === id);
        if (p) p.deleted_at = null;
      },
    },

    categories: {
      async list() { return categories.map((c) => ({ ...c })).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)); },
      async create(v) {
        await wait(60);
        const name = v.name.trim();
        if (!name || name.length > 60) throw new AppError('invalid', 'Category name must be 1 to 60 characters.', '23514');
        if (categories.some((c) => c.parent_id === v.parent_id && same(c.name, name))) throw dup('category', name);
        const parent = v.parent_id ? catOf(v.parent_id) : null;
        if (parent?.parent_id) throw new AppError('invalid', 'A subcategory cannot have its own subcategories. Only two levels are allowed.', '23514');
        const c: Category = { id: uid(), parent_id: v.parent_id, name, slug: slugify(name), description: v.description ?? null, image_path: null, sort_order: Math.max(0, ...categories.map((x) => x.sort_order)) + 1, is_visible: true, created_at: nowIso(), updated_at: nowIso() };
        categories.push(c);
        return { ...c };
      },
      async update(id, v) {
        await wait(60);
        const c = catOf(id);
        if (!c) return;
        if (v.name !== undefined && categories.some((x) => x.id !== id && x.parent_id === (v.parent_id ?? c.parent_id) && same(x.name, v.name!))) throw dup('category', v.name);
        if (v.parent_id) {
          if (categories.some((x) => x.parent_id === id)) throw new AppError('invalid', 'This category has subcategories, so it cannot be moved under another one.', '23514');
          if (catOf(v.parent_id)?.parent_id) throw new AppError('invalid', 'A subcategory cannot have its own subcategories. Only two levels are allowed.', '23514');
        }
        Object.assign(c, v);
      },
      async remove(id) {
        await wait(60);
        if (categories.some((c) => c.parent_id === id) || products.some((p) => p.category_id === id)) throw new AppError('inuse', 'This is still used, so it cannot be removed.', '23503');
        categories.splice(categories.findIndex((c) => c.id === id), 1);
      },
      async reorder(ids) { ids.forEach((id, i) => { const c = catOf(id); if (c) c.sort_order = i; }); },
      async productCount(id) { return products.filter((p) => p.category_id === id).length; },
    },

    brands: {
      async list() { return brands.map((b) => ({ ...b })).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)); },
      async create(v) {
        await wait(60);
        const name = v.name.trim();
        if (!name || name.length > 60) throw new AppError('invalid', 'Brand name must be 1 to 60 characters.', '23514');
        if (brands.some((b) => same(b.name, name))) throw dup('brand', name);
        const b: Brand = { id: uid(), name, slug: slugify(name), is_oem: v.is_oem ?? false, logo_path: null, sort_order: brands.length + 1, created_at: nowIso(), updated_at: nowIso() };
        brands.push(b);
        return { ...b };
      },
      async update(id, v) {
        const b = brands.find((x) => x.id === id);
        if (!b) return;
        if (v.name && brands.some((x) => x.id !== id && same(x.name, v.name!))) throw dup('brand', v.name);
        Object.assign(b, v);
      },
      async remove(id) {
        brands.splice(brands.findIndex((b) => b.id === id), 1);
        products.forEach((p) => { if (p.brand_id === id) p.brand_id = null; });
      },
      async productCount(id) { return products.filter((p) => p.brand_id === id).length; },
    },

    makes: {
      async list() { return makes.map((m) => ({ ...m })).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)); },
      async create(v) {
        await wait(60);
        const name = v.name.trim();
        if (!name || name.length > 40) throw new AppError('invalid', 'Car make name must be 1 to 40 characters.', '23514');
        if (makes.some((m) => same(m.name, name))) throw dup('car make', name);
        const m: Make = { id: uid(), name, slug: slugify(name), logo_path: null, show_on_home: false, sort_order: Math.max(0, ...makes.map((x) => x.sort_order)) + 1, created_at: nowIso(), updated_at: nowIso() };
        makes.push(m);
        return { ...m };
      },
      async update(id, v) {
        const m = makes.find((x) => x.id === id);
        if (!m) return;
        if (v.name && makes.some((x) => x.id !== id && same(x.name, v.name!))) throw dup('car make', v.name);
        Object.assign(m, v);
      },
      async remove(id) {
        if (models.some((m) => m.make_id === id) || fits.some((f) => f.make_id === id)) throw new AppError('inuse', 'This is still used, so it cannot be removed.', '23503');
        makes.splice(makes.findIndex((m) => m.id === id), 1);
      },
      async reorder(ids) { ids.forEach((id, i) => { const m = makes.find((x) => x.id === id); if (m) m.sort_order = i; }); },
      async fitmentCount(id) { return new Set(fits.filter((f) => f.make_id === id).map((f) => f.product_id)).size; },
    },

    models: {
      async list() { return models.map((m) => ({ ...m })).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)); },
      async create(v) {
        await wait(60);
        const name = v.name.trim();
        if (!name || name.length > 60) throw new AppError('invalid', 'Car model name must be 1 to 60 characters.', '23514');
        if (models.some((m) => m.make_id === v.make_id && same(m.name, name))) throw dup('model', name);
        const m: Model = { id: uid(), make_id: v.make_id, name, slug: slugify(name), year_from: v.year_from ?? null, year_to: v.year_to ?? null, sort_order: models.filter((x) => x.make_id === v.make_id).length + 1, created_at: nowIso(), updated_at: nowIso() };
        models.push(m);
        return { ...m };
      },
      async update(id, v) {
        const m = models.find((x) => x.id === id);
        if (!m) return;
        if (v.name && models.some((x) => x.id !== id && x.make_id === m.make_id && same(x.name, v.name!))) throw dup('model', v.name);
        Object.assign(m, v);
      },
      async remove(id) {
        if (fits.some((f) => f.model_id === id)) throw new AppError('inuse', 'This is still used, so it cannot be removed.', '23503');
        models.splice(models.findIndex((m) => m.id === id), 1);
      },
      async reorder(ids) { ids.forEach((id, i) => { const m = models.find((x) => x.id === id); if (m) m.sort_order = i; }); },
      async fitmentCount(id) { return new Set(fits.filter((f) => f.model_id === id).map((f) => f.product_id)).size; },
    },

    settings: {
      async get() { return { ...settings }; },
      async save(v) { await wait(); settings = { ...v }; },
    },

    stats: {
      async taps(days): Promise<TapStat[]> {
        await wait(60);
        // Made-up numbers for the demo only: they scale with the range so the screen can be judged.
        const live = products.filter((p) => !p.deleted_at).slice(0, 9);
        const k = days / 30;
        const rows: TapStat[] = live.map((p, i) => ({
          product_id: p.id, product_name: p.name, product_code: p.code,
          whatsapp_taps: Math.round((14 - i * 1.4) * k), call_taps: Math.round((6 - i * 0.6) * k),
          last_tap: new Date(Date.now() - (i + 1) * 3_600_000 * 7).toISOString(),
        })).filter((r) => r.whatsapp_taps + r.call_taps > 0);
        rows.push({ product_id: null, product_name: null, product_code: null, whatsapp_taps: Math.round(9 * k), call_taps: Math.round(5 * k), last_tap: new Date(Date.now() - 3_600_000).toISOString() });
        return rows.sort((a, b) => b.whatsapp_taps + b.call_taps - (a.whatsapp_taps + a.call_taps));
      },
      async storageBytes() { return bytesNow(); },
    },

    enquiries: makeDemoEnquiries(),

    photos: {
      async upload(productId, file, sortOrder) {
        await wait(150);
        if (photosOf(productId).length >= 6) throw new AppError('invalid', 'A product can have 6 photos at most.', '23514');
        const id = uid();
        const path_full = URL.createObjectURL(file.full);
        const path_thumb = URL.createObjectURL(file.thumb);
        images.push({ id, product_id: productId, path_full, path_thumb, width: file.width, height: file.height, bytes: file.bytes, alt: null, sort_order: sortOrder, created_at: nowIso() });
        return { id, path_thumb, path_full };
      },
      async remove(imageId) {
        const i = images.findIndex((x) => x.id === imageId);
        if (i >= 0) images.splice(i, 1);
      },
      async reorder(productId, ids) {
        ids.forEach((id, n) => { const im = images.find((x) => x.id === id && x.product_id === productId); if (im) im.sort_order = n; });
      },
      url: demoPhotoUrl,
    },
  };
  return data;
}
