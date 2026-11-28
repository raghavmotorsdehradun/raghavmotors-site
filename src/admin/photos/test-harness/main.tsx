import { render } from 'preact';
import { createClient } from '@supabase/supabase-js';
import '../../../styles/tokens.css';
import { PhotoManager, type PhotoManagerHandle, type PhotoStore } from '../PhotoManager';
import type { PipelineDeps } from '../process';

/**
 * Test harness for the photo pipeline. Config arrives from the test script (window.__CFG), never from the repo:
 * { url, anon, email, password, productId }. Without it, an in-memory store is used.
 */
declare global {
  interface Window {
    __CFG?: { url: string; anon: string; email: string; password: string; productId: string };
    __t: Record<string, unknown>;
  }
}

const cfg = window.__CFG;
const traces: unknown[] = [];
const events: string[] = [];
let handle: PhotoManagerHandle | null = null;
let images: { id: string; path_thumb: string; sort_order: number }[] = [];
let productId: string | null = cfg?.productId ?? null;
let deps: PipelineDeps | undefined;
let max = 6;
let failUploads = 0;

const sb = cfg ? createClient(cfg.url, cfg.anon, { auth: { persistSession: false } }) : null;

async function refresh() {
  if (!sb || !productId) return;
  const { data, error } = await sb.from('product_images').select('id,path_thumb,sort_order').eq('product_id', productId).order('sort_order');
  if (error) throw error;
  images = data ?? [];
  draw();
}

const store: PhotoStore = {
  async upload(pid, p, _sortOrder) {
    // sort_order is NOT sent: the database trigger puts a new photo at the end (data-contract section 3).
    events.push(`upload ${p.ext} ${p.full.size}+${p.thumb.size}`);
    if (failUploads > 0) {
      failUploads--;
      events.push('upload: simulated failure');
      throw new Error('Failed to fetch');
    }
    if (!sb) throw new Error('no backend');
    const id = crypto.randomUUID();
    const base = `products/${pid}/${id}`;
    const ct = p.ext === 'webp' ? 'image/webp' : 'image/jpeg';
    const opts = { cacheControl: '31536000', upsert: false, contentType: ct };
    const a = await sb.storage.from('product-images').upload(`${base}-1200.${p.ext}`, p.full, opts);
    if (a.error) throw a.error;
    const b = await sb.storage.from('product-images').upload(`${base}-400.${p.ext}`, p.thumb, opts);
    if (b.error) {
      await sb.storage.from('product-images').remove([`${base}-1200.${p.ext}`]);
      throw b.error;
    }
    const row = { product_id: pid, path_full: `${base}-1200.${p.ext}`, path_thumb: `${base}-400.${p.ext}`, width: p.width, height: p.height, bytes: p.bytes };
    const ins = await sb.from('product_images').insert(row).select('id').single();
    if (ins.error) {
      await sb.storage.from('product-images').remove([row.path_full, row.path_thumb]);
      throw ins.error;
    }
    return { id: ins.data.id as string, path_thumb: row.path_thumb, path_full: row.path_full };
  },
  async remove(id) {
    events.push(`remove ${id}`);
    if (!sb) return;
    const { data } = await sb.from('product_images').select('path_full,path_thumb').eq('id', id).single();
    const del = await sb.from('product_images').delete().eq('id', id);
    if (del.error) throw del.error;
    if (data) await sb.storage.from('product-images').remove([data.path_full, data.path_thumb]);
  },
  async reorder(pid, ids) {
    events.push(`reorder ${ids.length}`);
    if (!sb) return;
    const { error } = await sb.rpc('reorder_product_images', { p_product: pid, p_image_ids: ids });
    if (error) throw error;
  },
  url: (p) => (cfg ? `${cfg.url}/storage/v1/object/public/product-images/${p}` : p),
};

function draw() {
  render(
    <PhotoManager
      productId={productId}
      images={images}
      store={store}
      max={max}
      deps={deps}
      handleRef={(h) => (handle = h)}
      onChange={() => void refresh()}
      onTrace={(t) => traces.push(t)}
    />,
    document.getElementById('app') as HTMLElement,
  );
}

window.__t = {
  traces,
  events,
  ready: (async () => {
    if (sb && cfg) {
      const { error } = await sb.auth.signInWithPassword({ email: cfg.email, password: cfg.password });
      if (error) throw error;
      await refresh();
    }
    draw();
    return true;
  })(),
  setDeps(d: PipelineDeps | undefined) {
    deps = d;
    draw();
  },
  setProduct(id: string | null) {
    productId = id;
    draw();
  },
  setMax(n: number) {
    max = n;
    draw();
  },
  failNextUploads(n: number) {
    failUploads = n;
  },
  uploadPending: (id: string) => handle?.uploadPending(id),
  hasPending: () => handle?.hasPending(),
  refresh,
  sb,
  cfg,
};
