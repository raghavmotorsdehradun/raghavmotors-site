import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useAdmin } from '../../ctx';
import { useTitle } from '../common';
import { useLeaveGuard } from '../../leave-guard';
import type { Inventory, ProductPhoto, ShopStatus } from '../../store/types';
import { Basics } from './Basics';
import { Details } from './Details';
import { Fits } from './Fits';
import { Options } from './Options';
import { Photos, type PhotosApi } from './Photos';
import { ShopStock } from './ShopStock';
import { Card, Ic } from './controls';
import { duplicateOf, emptyDraft, invOfDraft, prefillDraft, runChecks, sameInv, snapshot, toDoc, toDraft, type Draft } from './model';
import './editor.css';

const DUP_KEY = 'rm-admin-duplicate';
const PREFILL_KEY = 'rm-admin-prefill';
const NO_INV: Inventory = { shelf: null, qty: null, lowAt: null, costPrice: null, sellPrice: null };
const STATUS_TEXT: Record<ShopStatus, string> = { published: 'Published', hidden: 'Hidden', discontinued: 'Discontinued' };
const STATUS_HINT: Record<ShopStatus, string> = {
  published: 'On the site',
  hidden: 'Off the site',
  discontinued: 'Page stays, marked no longer available; out of lists and search',
};

interface Meta { id: string | null; slug: string | null; isNew: boolean; code: string; loadedPhotos: ProductPhoto[]; featured: boolean; inv: Inventory }
const NEW_META: Meta = { id: null, slug: null, isNew: true, code: 'New', loadedPhotos: [], featured: false, inv: NO_INV };

const wide = () => typeof window !== 'undefined' && window.matchMedia?.('(min-width: 900px)').matches;
type SectionId = 'basics' | 'details' | 'options' | 'fits' | 'photos' | 'shop' | 'status';

export function ProductEditor({ id }: { id: string | null }) {
  const ctx = useAdmin();
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const { store, catalogue } = ctx;

  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>(id ? 'loading' : 'ready');
  const [loadErr, setLoadErr] = useState('');
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [meta, setMeta] = useState<Meta>(NEW_META);
  const [snap, setSnap] = useState('');
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const [extraBrands, setExtraBrands] = useState<string[]>([]);
  const [open, setOpen] = useState<Record<SectionId, boolean>>(() => {
    const all = wide();
    return { basics: true, details: all, options: all, fits: all, photos: all, shop: all, status: all };
  });
  const inited = useRef<string | null | undefined>(undefined);
  const bypass = useRef(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const metaRef = useRef(meta);
  metaRef.current = meta;

  // Photos picked but not yet added (being prepared, or ready) count as unsaved work too.
  const photosApi = useRef<PhotosApi | null>(null);
  const [photoJobs, setPhotoJobs] = useState(0);
  const dirty = phase === 'ready' && (snapshot(draft) !== snap || photoJobs > 0);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const init = useCallback((d: Draft, m: Meta) => {
    setDraft(d);
    setMeta(m);
    setSnap(snapshot(d));
  }, []);

  // Load the product (or start a new one, possibly a copy).
  useEffect(() => {
    if (inited.current === id) return;
    let cancelled = false;
    if (!id) {
      let d = emptyDraft();
      try {
        const raw = sessionStorage.getItem(DUP_KEY);
        if (raw) { sessionStorage.removeItem(DUP_KEY); d = duplicateOf(JSON.parse(raw)); }
        else {
          const pre = sessionStorage.getItem(PREFILL_KEY);
          if (pre) { sessionStorage.removeItem(PREFILL_KEY); d = prefillDraft(pre); }
        }
      } catch { /* a new empty product is fine */ }
      inited.current = null;
      init(d, NEW_META);
      setPhase('ready');
      return;
    }
    setPhase('loading');
    store.products.get(id).then((p) => {
      if (cancelled) return;
      inited.current = id;
      init(toDraft(p.doc, p.status, p.featured, p.inv), { id: p.id, slug: p.slug, isNew: p.isNew, code: p.code, loadedPhotos: p.doc.photos ?? [], featured: p.featured, inv: p.inv });
      setPhase('ready');
    }).catch((e) => { if (!cancelled) { setLoadErr((e as Error)?.message || 'Could not open this product.'); setPhase('error'); } });
    return () => { cancelled = true; };
  }, [id]);

  const set = useCallback((p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p })), []);

  // Leaving with unsaved work: Back / swipe back / reload (leave-guard), and links inside the admin (below, keeps history clean).
  useLeaveGuard(() => dirtyRef.current && !bypass.current);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (!dirtyRef.current || bypass.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const a = (e.target as Element)?.closest?.('a[href^="#/"]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.closest('.pe-sheet') || a.hasAttribute('data-pe-free')) return;
      const href = a.getAttribute('href')!;
      if (href === location.hash) return;
      e.preventDefault();
      e.stopPropagation();
      leave(href);
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);

  async function leave(hash: string) {
    if (dirtyRef.current && !bypass.current) {
      const ok = await ctxRef.current.confirm({ title: 'Leave without saving?', body: 'Your changes on this page will be lost.', ok: 'Leave', danger: true });
      if (!ok) return;
    }
    bypass.current = true;
    ctxRef.current.go(hash);
    setTimeout(() => (bypass.current = false), 400);
  }

  const checks = useMemo(() => runChecks(draft, catalogue, meta.id), [draft, catalogue, meta.id]);
  const hasErrors = !!(checks.errors.name || checks.errors.categoryId);
  const title = draft.name.trim() || (meta.id ? 'Product' : 'New product');
  useTitle(title);
  const ownRow = meta.id ? catalogue.products.find((p) => p.id === meta.id) : null;

  async function addBrand(name: string) {
    try {
      await store.brands.add(name);
      setExtraBrands((b) => [...b, name]);
    } catch (e) {
      ctx.toast((e as Error)?.message || 'Could not add the brand.', 'error');
      throw e;
    }
  }

  async function save(publish = false) {
    if (saving) return;
    setTried(true);
    if (hasErrors) {
      setOpen((o) => ({ ...o, basics: true }));
      ctx.toast(checks.errors.name ?? checks.errors.categoryId ?? 'Fix the marked fields first.', 'error');
      setTimeout(() => document.getElementById(checks.errors.name ? 'pe-name' : 'pe-cat')?.focus(), 50);
      return;
    }
    let d = draftRef.current;
    // Photos still being prepared: wait. Prepared ones the person did not tap "Use this" on: add them, they picked them.
    const jobs = photosApi.current?.state();
    if (jobs?.busy) {
      setOpen((o) => ({ ...o, photos: true }));
      ctx.toast(jobs.busy === 1 ? 'A photo is still being prepared. Save again when it is ready.' : `${jobs.busy} photos are still being prepared. Save again when they are ready.`, 'error');
      return;
    }
    if (jobs?.ready) {
      const added = photosApi.current!.adopt();
      d = { ...d, photos: [...d.photos, ...added] };
    }
    const status: ShopStatus = publish ? 'published' : d.status;
    setSaving(true);
    let id2 = metaRef.current.id;
    const wasNew = !id2;
    try {
      const pending = d.photos.filter((p) => p.pending);
      const savedOnly = () => d.photos.filter((p) => p.saved).map((p) => p.saved!);
      const uploadAll = async (pid: string): Promise<ProductPhoto[]> => {
        const out: ProductPhoto[] = [];
        for (const p of d.photos) {
          if (p.saved) out.push(p.saved);
          else if (p.pending) out.push({ ...(await store.photos.upload(pid, p.pending.full, p.pending.thumb, p.pending.ext)), ...(p.pending.original ? { original: true } : {}) });
        }
        return out;
      };
      if (id2) {
        const photos = pending.length ? await uploadAll(id2) : savedOnly();
        await store.products.save(id2, toDoc(d, photos), status);
      } else {
        const r = await store.products.save(null, toDoc(d, savedOnly()), pending.length ? 'hidden' : status);
        id2 = r.id;
        setMeta((m) => ({ ...m, id: r.id, slug: r.slug }));
        if (pending.length) {
          const photos = await uploadAll(r.id);
          await store.products.save(r.id, toDoc(d, photos), status);
        }
      }
      const inv = invOfDraft(d);
      if (!sameInv(inv, metaRef.current.inv)) await store.inventory.set(id2, inv);
      if (d.featured !== metaRef.current.featured) {
        const list = ctx.catalogue.featured.filter((x) => x !== id2);
        await store.featured.set(d.featured ? [...list, id2] : list);
      }
      // Photos the shop took out are removed from storage once the save is safe (best effort).
      const keep = new Set(d.photos.filter((p) => p.saved).map((p) => p.saved!.full));
      for (const old of metaRef.current.loadedPhotos) if (!keep.has(old.full)) store.photos.remove(old).catch(() => {});
      inited.current = id2;
      await ctx.reload();
      const fresh = await store.products.get(id2);
      d.photos.forEach((p) => p.pending && URL.revokeObjectURL(p.pending.url));
      init(toDraft(fresh.doc, fresh.status, fresh.featured, fresh.inv), { id: fresh.id, slug: fresh.slug, isNew: fresh.isNew, code: fresh.code, loadedPhotos: fresh.doc.photos ?? [], featured: fresh.featured, inv: fresh.inv });
      setTried(false);
      ctx.toast(status === 'published' ? 'Saved. Live on the site in about a minute.' : status === 'hidden' ? 'Saved. Hidden: not on the site.' : 'Saved. Marked as no longer available.');
      if (wasNew) { bypass.current = true; ctx.go(`#/products/${id2}`); setTimeout(() => (bypass.current = false), 400); }
    } catch (e) {
      if (id2 && !metaRef.current.id) setMeta((m) => ({ ...m, id: id2 }));
      ctx.toast((e as Error)?.message || 'Could not save. Check your connection and try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function duplicate() {
    const d = draftRef.current;
    try { sessionStorage.setItem(DUP_KEY, JSON.stringify(toDoc(d, []))); } catch { /* ignore */ }
    bypass.current = true;
    ctx.go('#/products/new');
    setTimeout(() => (bypass.current = false), 400);
  }

  async function undo() {
    const ok = await ctx.confirm({ title: 'Undo my changes?', body: 'The product goes back to the catalogue version. Your edits to it are lost.', ok: 'Undo changes', danger: true });
    if (!ok || !meta.id) return;
    try {
      await store.products.revert(meta.id);
      ctx.toast('Back to the catalogue version.');
      await ctx.reload();
      const p = await store.products.get(meta.id);
      init(toDraft(p.doc, p.status, p.featured, p.inv), { id: p.id, slug: p.slug, isNew: p.isNew, code: p.code, loadedPhotos: p.doc.photos ?? [], featured: p.featured, inv: p.inv });
    } catch (e) { ctx.toast((e as Error)?.message || 'Could not undo.', 'error'); }
  }

  async function remove() {
    const ok = await ctx.confirm({ title: 'Delete this product?', body: 'It moves to Recently deleted for 30 days. You can restore it there.', ok: 'Delete', danger: true });
    if (!ok || !meta.id) return;
    try {
      await store.products.trash(meta.id);
      ctx.toast('Moved to Recently deleted.');
      await ctx.reload();
      bypass.current = true;
      ctx.go('#/products');
    } catch (e) { ctx.toast((e as Error)?.message || 'Could not delete.', 'error'); }
  }

  const toggle = (k: SectionId) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  if (phase === 'loading') return <div class="pe"><div class="pe-state" role="status">Opening product…</div></div>;
  if (phase === 'error') {
    return (
      <div class="pe"><div class="pe-state">
        <p class="pe-error">{loadErr}</p>
        <a class="pe-btn" href="#/products">Back to products</a>
      </div></div>
    );
  }

  const shownCat = catalogue.categories.find((c) => c.id === draft.categoryId);
  const sharedThumb = ownRow && ownRow.familyPhoto ? ownRow.thumb : null;
  const specCount = draft.specs.filter((s) => s.value.trim()).length;
  const isHiddenNew = !meta.id && draft.status === 'hidden';

  return (
    <div class="pe">
      <header class="pe-top">
        <button type="button" class="pe-back" onClick={() => leave('#/products')}><Ic n="back" size={20} /><span>Back</span></button>
        <div class="pe-top-text">
          <h1>{title}</h1>
          <span>{meta.isNew && !meta.id ? 'Not saved yet' : meta.code}</span>
        </div>
        <button type="button" class={'pe-status is-' + draft.status} aria-label={`Status: ${STATUS_TEXT[draft.status]}. Change status`} onClick={() => {
          setOpen((o) => ({ ...o, status: true }));
          setTimeout(() => document.getElementById('pe-status')?.scrollIntoView({ block: 'start' }), 30);
        }}>{STATUS_TEXT[draft.status]}</button>
      </header>

      <form class="pe-form" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}
        onKeyDown={(e) => {
          const t = e.target as HTMLElement;
          if (e.key !== 'Enter' || t.tagName !== 'INPUT' || (t as HTMLInputElement).type === 'search' || (t.closest('.pe-chips'))) return;
          e.preventDefault();
          const all = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('input:not([type=file]):not([type=hidden]), textarea, button.pe-pickbtn')].filter((x) => !x.closest('.pe-sheet'));
          all[all.indexOf(t) + 1]?.focus();
        }}>
        {(tried && hasErrors) && (
          <div class="pe-notice is-error" role="alert"><Ic n="alert" size={18} /><div>Fix the marked fields to save.</div></div>
        )}
        {checks.warnings.map((w) => (
          <div class="pe-notice is-warn" role="status" key={w.id}>
            <Ic n="alert" size={18} />
            <div>{w.text}{w.link && <> <a href={w.link.href}>{w.link.label}</a></>}</div>
          </div>
        ))}

        <Card id="basics" title="Basics" summary={shownCat ? shownCat.name : undefined} open={open.basics} onToggle={() => toggle('basics')}>
          <Basics d={draft} set={set} catalogue={catalogue} extraBrands={extraBrands} addBrand={addBrand} errors={tried ? checks.errors : {}} />
        </Card>
        <Card id="details" title="Details" summary={specCount ? `${specCount} ${specCount === 1 ? 'detail' : 'details'}` : undefined} open={open.details} onToggle={() => toggle('details')}>
          <Details d={draft} set={set} catalogue={catalogue} />
        </Card>
        <Card id="options" title="Sizes or sides" summary={draft.hasOptions ? `${draft.optionValues.filter((o) => o.label.trim()).length} choices` : 'Off'} open={open.options} onToggle={() => toggle('options')}>
          <Options d={draft} set={set} />
        </Card>
        <Card id="fits" title="Fits cars" summary={draft.universal ? 'All cars' : draft.fits.length ? `${draft.fits.length} ${draft.fits.length === 1 ? 'model' : 'models'}` : undefined} open={open.fits} onToggle={() => toggle('fits')}>
          <Fits d={draft} set={set} catalogue={catalogue} />
        </Card>
        <Card id="photos" title="Photos" summary={photoJobs ? `${draft.photos.length} + ${photoJobs} new` : draft.photos.length ? `${draft.photos.length}` : sharedThumb ? 'Shared photo' : undefined} open={open.photos} onToggle={() => toggle('photos')} keepMounted>
          <Photos d={draft} set={set} sharedThumb={sharedThumb} confirm={ctx.confirm} isNew={!meta.id} apiRef={photosApi} onJobs={setPhotoJobs} />
        </Card>
        <Card id="shop" title="Shelf, stock and price" summary="Private" open={open.shop} onToggle={() => toggle('shop')}>
          <ShopStock d={draft} set={set} />
        </Card>
        <Card id="status" title="Status and placement" summary={STATUS_TEXT[draft.status]} open={open.status} onToggle={() => toggle('status')}>
          <div class="pe-stack">
            <div class="pe-statuses" role="radiogroup" aria-label="Status">
              {(['published', 'hidden', 'discontinued'] as ShopStatus[]).map((s) => (
                <button type="button" role="radio" aria-checked={draft.status === s} class={'pe-statusopt' + (draft.status === s ? ' is-on' : '')} onClick={() => set({ status: s })}>
                  <span class="pe-statusopt-t">{draft.status === s && <Ic n="check" size={16} />}{STATUS_TEXT[s]}</span>
                  <span class="pe-statusopt-h">{STATUS_HINT[s]}</span>
                </button>
              ))}
            </div>
            <div class="pe-switchrow">
              <div>
                <div class="pe-switchrow-l">In Bestsellers on the home page</div>
                <div class="pe-hint">Adds it to the end of the Bestsellers row.</div>
              </div>
              <button type="button" role="switch" aria-checked={draft.featured} aria-label="In Bestsellers on the home page" class={'pe-switch' + (draft.featured ? ' is-on' : '')} onClick={() => set({ featured: !draft.featured })}><span /></button>
            </div>
          </div>
        </Card>

        <div class="pe-footactions">
          {meta.slug && <a class="pe-btn" href={`/part/${meta.slug}`} target="_blank" rel="noopener" data-pe-free><Ic n="site" size={18} />View on site</a>}
          {meta.id && <button type="button" class="pe-btn" onClick={duplicate}>Duplicate</button>}
          {meta.id && !meta.isNew && ownRow?.changed && <button type="button" class="pe-btn" onClick={undo}>Undo my changes</button>}
          {meta.id && meta.isNew && <button type="button" class="pe-btn is-danger" onClick={remove}><Ic n="trash" size={18} />Delete</button>}
        </div>
      </form>

      <div class="pe-savebar">
        <div class="pe-savebar-in">
          <span class="pe-savebar-note" aria-live="polite">{saving ? 'Saving…' : dirty ? 'Unsaved changes' : meta.id ? 'All saved' : ''}</span>
          {isHiddenNew ? (
            <>
              <button type="button" class="pe-btn is-big" disabled={saving} onClick={() => save()}>Save as hidden</button>
              <button type="button" class="pe-btn is-primary is-big" disabled={saving} onClick={() => save(true)}>{saving ? 'Saving…' : 'Save and publish'}</button>
            </>
          ) : (
            <button type="button" class="pe-btn is-primary is-big" disabled={saving || (!!meta.id && !dirty)} onClick={() => save()}>{saving ? 'Saving…' : 'Save'}</button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductEditor;
