import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Brand, Category, Make, Model, ProductFull, Settings } from '../data/types';
import type { PhotoManagerHandle } from '../data/photo-types';
import { AppError } from '../data/errors';
import { Field, Icon, Notice, Segmented, Spinner, SwitchRow, useApp } from '../ui';
import { EMPTY_FORM, validateProduct, toFormState, toInput, groupCategories, badgeFor, store, type FormState, type FormErrors } from '../lib';
import { FitmentPicker } from './FitmentPicker';
import { PhotoSlot } from './PhotoSlot';

interface Draft { state: FormState }

export function ProductForm({ id }: { id: string | null }) {
  const { data, toast, confirm, go, expired } = useApp();
  const draftStore = useMemo(() => store<Draft | null>(`rm-admin-draft:${id ?? 'new'}`, null), [id]);
  const [pid, setPid] = useState<string | null>(id);
  const [loaded, setLoaded] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadErr, setLoadErr] = useState('');
  const [full, setFull] = useState<ProductFull | null>(null);
  const [base, setBase] = useState<FormState>(EMPTY_FORM);
  const [f, setF] = useState<FormState>(EMPTY_FORM);
  const [restored, setRestored] = useState(false);
  const [cats, setCats] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [makes, setMakes] = useState<Make[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<{ text: string; retry: boolean } | null>(null);
  const [newBrand, setNewBrand] = useState<string | null>(null);
  const [altText, setAltText] = useState('');
  const [altErr, setAltErr] = useState('');
  const photoRef = useRef<PhotoManagerHandle | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const dirty = JSON.stringify(f) !== JSON.stringify(base);

  async function loadAll() {
    setLoaded('loading');
    try {
      const [c, b, mk, md, st] = await Promise.all([data.categories.list(), data.brands.list(), data.makes.list(), data.models.list(), data.settings.get()]);
      setCats(c); setBrands(b); setMakes(mk); setModels(md); setSettings(st);
      let baseState = EMPTY_FORM;
      if (id) {
        const p = await data.products.get(id);
        setFull(p);
        baseState = toFormState(p.input, p.fitments);
      }
      setBase(baseState);
      const d = draftStore.get();
      if (d && JSON.stringify(d.state) !== JSON.stringify(baseState)) { setF(d.state); setRestored(true); } else setF(baseState);
      setLoaded('ready');
    } catch (e) {
      const x = e as AppError;
      if (x.kind === 'expired') return expired();
      setLoadErr(x.message);
      setLoaded('error');
    }
  }
  useEffect(() => { loadAll(); }, [id]);

  // keep what has been typed, so a lost login or a lost connection costs nothing
  useEffect(() => { if (loaded === 'ready') { if (dirty) draftStore.set({ state: f }); else draftStore.clear(); } }, [f, loaded]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setF((s) => ({ ...s, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const groups = groupCategories(cats);
  const deleted = !!full?.deleted_at;

  async function back() {
    if (dirty) {
      const ok = await confirm({ title: 'Leave without saving?', body: 'Your changes on this page will be lost.', ok: 'Leave', danger: true });
      if (!ok) return;
      draftStore.clear();
    }
    go('#/products');
  }

  async function refreshFull(productId: string) {
    const p = await data.products.get(productId);
    setFull(p);
    return p;
  }

  function firstError(e: FormErrors) {
    const order: (keyof FormErrors)[] = ['name', 'category_id', 'part_number', 'description'];
    const k = order.find((x) => e[x]);
    if (k) setTimeout(() => (document.getElementById('f-' + k) as HTMLElement | null)?.focus(), 0);
  }

  async function save(e?: Event) {
    e?.preventDefault();
    if (saving) return;
    const errs = validateProduct(f);
    setErrors(errs);
    if (Object.keys(errs).length) { firstError(errs); return; }
    setSaving(true);
    setSaveErr(null);
    let current = pid;
    let step = 'product';
    try {
      const input = toInput(f);
      if (!current) {
        const made = await data.products.create(input);
        current = made.id;
        setPid(made.id);
        setFull((x) => x ?? ({ id: made.id, code: made.code, slug: made.slug, deleted_at: null, input, fitments: [], images: [], notLive: null, lastEditedBy: null }));
      } else {
        await data.products.update(current, input);
      }
      step = 'cars';
      await data.products.setFitments(current, f.fits);
      step = 'photos';
      let photoFailed = 0;
      if (photoRef.current?.hasPending()) photoFailed = (await photoRef.current.uploadPending(current)).failed;
      const p = await refreshFull(current);
      const nb = toFormState(p.input, p.fitments);
      setBase(nb); setF(nb); setRestored(false); draftStore.clear();
      if (photoFailed) {
        setSaveErr({ text: `Saved, but ${photoFailed === 1 ? 'one photo' : photoFailed + ' photos'} did not upload. Tap Retry to upload again.`, retry: true });
        return;
      }
      const text = p.notLive === null ? `Saved. ${p.code} is live` : p.notLive === 'needs_photo' ? 'Saved, but add a photo to show it' : p.notLive === 'hidden' ? `Saved. ${p.code} is hidden` : p.notLive === 'category_hidden' ? 'Saved, but its category is hidden' : 'Saved';
      toast({ text, ms: 5000, action: !id && p.notLive === null ? { label: 'Add another', run: () => go('#/products/new') } : undefined });
      if (p.notLive === 'needs_photo') {
        if (!id) go(`#/products/${p.id}`, true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else go('#/products');
    } catch (err) {
      const x = err as AppError;
      if (x.kind === 'expired') { expired(); return; }
      const where = step === 'cars' ? 'The product was saved, but the cars were not. ' : step === 'photos' ? 'The product was saved, but the photos were not. ' : '';
      setSaveErr({ text: where + x.message, retry: x.kind === 'network' || step !== 'product' });
    } finally { setSaving(false); }
  }

  async function addBrand() {
    const name = (newBrand || '').trim();
    if (!name) return;
    try {
      const b = await data.brands.create({ name });
      setBrands((bs) => [...bs, b].sort((a, c) => a.name.localeCompare(c.name)));
      set('brand_id', b.id);
      setNewBrand(null);
    } catch (e) {
      const x = e as AppError;
      if (x.kind === 'expired') return expired();
      toast({ text: x.kind === 'duplicate' ? `A brand called ${name} already exists. Pick it from the list.` : x.message, tone: 'error' });
    }
  }

  function addAlt() {
    const v = altText.trim();
    if (!v) return;
    if (v.length > 40) return setAltErr('Each part number can be 40 characters at most.');
    if (f.alt.length >= 10) return setAltErr('You can add up to 10 other part numbers.');
    if (f.alt.some((a) => a.toLowerCase() === v.toLowerCase())) return setAltErr('That number is already in the list.');
    set('alt', [...f.alt, v]); setAltText(''); setAltErr('');
  }

  async function del() {
    if (!full) return;
    const ok = await confirm({ title: `Delete ${full.code} ${f.name || full.input.name}?`, body: 'You can restore it for 30 days.', ok: 'Delete', danger: true });
    if (!ok) return;
    try {
      await data.products.trash(full.id);
      draftStore.clear();
      toast({ text: `Deleted ${full.code}. It is in Deleted for 30 days.`, ms: 8000, action: { label: 'Undo', run: () => data.products.restore(full.id).then(() => toast({ text: `Restored ${full.code}` })).catch((e) => toast({ text: (e as AppError).message, tone: 'error' })) } });
      go('#/products');
    } catch (e) {
      const x = e as AppError;
      if (x.kind === 'expired') return expired();
      setSaveErr({ text: x.message, retry: false });
    }
  }

  async function duplicate() {
    if (!full) return;
    if (dirty) {
      const ok = await confirm({ title: 'Copy the saved version?', body: 'Your unsaved changes will not be in the copy.', ok: 'Make a copy' });
      if (!ok) return;
    }
    try {
      const nid = await data.products.duplicate(full.id);
      draftStore.clear();
      toast({ text: 'Copy made. It is hidden until you turn Shown on. Photos are not copied.', ms: 7000 });
      go(`#/products/${nid}`);
    } catch (e) {
      const x = e as AppError;
      if (x.kind === 'expired') return expired();
      toast({ text: x.message, tone: 'error' });
    }
  }

  async function restore() {
    if (!full) return;
    try { await data.products.restore(full.id); await loadAll(); toast({ text: `Restored ${full.code}` }); } catch (e) { toast({ text: (e as AppError).message, tone: 'error' }); }
  }

  const title = pid && full ? `Edit ${full.code}` : 'New product';

  return (
    <>
      <header class="a-top is-form">
        <div class="a-top-in">
          <button type="button" class="a-back" onClick={back}><Icon name="back" size={20} /> {title}</button>
          {pid && !deleted && <button type="button" class="a-hdrlink" onClick={duplicate} disabled={loaded !== 'ready'}>Duplicate</button>}
        </div>
      </header>

      {loaded === 'loading' && <Spinner />}
      {loaded === 'error' && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: loadAll }}>{loadErr}</Notice></div>}

      {loaded === 'ready' && (
        <form class="a-form" ref={formRef} onSubmit={save} noValidate>
          {deleted && <Notice tone="warn" action={{ label: 'Restore', run: restore }}>This product is deleted. Restore it to edit it.</Notice>}
          {restored && <Notice tone="info" action={{ label: 'Discard', run: () => { setF(base); setRestored(false); draftStore.clear(); } }}>Your unsaved changes were kept from last time.</Notice>}
          {full && !deleted && (
            <div class="a-status">
              <span class="mono">{full.code}</span>
              <span class={'a-badge is-' + (full.notLive ?? 'live')}>{badgeFor({ not_live_reason: full.notLive })}</span>
              {full.lastEditedBy && <span class="a-sub">Last edited by {full.lastEditedBy}</span>}
            </div>
          )}

          <fieldset class="a-fs" disabled={deleted}>
            <section aria-labelledby="h-photos">
              <h2 class="a-h" id="h-photos">Photos</h2>
              <PhotoSlot
                productId={pid}
                images={full?.images ?? []}
                store={data.photos}
                max={6}
                handleRef={photoRef}
                onChange={() => { if (pid) refreshFull(pid).catch(() => {}); }}
              />
            </section>

            <Field label="Name" id="f-name" error={errors.name} right={<span class="a-count-s">{f.name.trim().length} / 120</span>}>
              <textarea id="f-name" class="a-name" rows={2} value={f.name} autoComplete="off" enterkeyhint="next" aria-invalid={!!errors.name} aria-describedby={errors.name ? "f-name-err" : undefined} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} onInput={(e) => set('name', (e.target as HTMLTextAreaElement).value.replace(/\n/g, ' '))} />
            </Field>

            <Field label="Category" id="f-category_id" error={errors.category_id} hint="Pick the subcategory when there is one.">
              <div class="a-select-wrap">
                <select id="f-category_id" value={f.category_id} aria-invalid={!!errors.category_id} aria-describedby={errors.category_id ? 'f-category_id-err' : undefined} onChange={(e) => set('category_id', (e.target as HTMLSelectElement).value)}>
                  <option value="">Choose a category…</option>
                  {groups.map((g) => (
                    <optgroup label={g.parent.name + (g.parent.is_visible ? '' : ' (hidden)')}>
                      {g.children.length > 0 && <option value={g.parent.id}>{g.parent.name} (no subcategory)</option>}
                      {g.children.length === 0 && <option value={g.parent.id}>{g.parent.name}</option>}
                      {g.children.map((c) => <option value={c.id}>{g.parent.name} › {c.name}{c.is_visible ? '' : ' (hidden)'}</option>)}
                    </optgroup>
                  ))}
                </select>
                <Icon name="chevron" size={16} />
              </div>
            </Field>

            <Field label="Brand" id="f-brand_id">
              <div class="a-select-wrap">
                <select id="f-brand_id" value={newBrand !== null ? '__new' : f.brand_id} onChange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v === '__new') setNewBrand(''); else { setNewBrand(null); set('brand_id', v); } }}>
                  <option value="">No brand</option>
                  {brands.map((b) => <option value={b.id}>{b.name}{b.is_oem ? ' (Genuine)' : ''}</option>)}
                  <option value="__new">+ Add a new brand…</option>
                </select>
                <Icon name="chevron" size={16} />
              </div>
              {newBrand !== null && (
                <div class="a-inline">
                  <label class="sr-only" for="f-newbrand">New brand name</label>
                  <input id="f-newbrand" autoFocus maxLength={60} placeholder="New brand name" value={newBrand} onInput={(e) => setNewBrand((e.target as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addBrand(); } }} />
                  <button type="button" class="a-btn is-primary" onClick={addBrand}>Add</button>
                  <button type="button" class="a-btn" onClick={() => setNewBrand(null)}>Cancel</button>
                </div>
              )}
            </Field>

            <Field label="Part or OEM number" id="f-part_number" error={errors.part_number} hint="Optional. Shown to customers.">
              <input id="f-part_number" class="mono-input" value={f.part_number} autoComplete="off" autoCapitalize="characters" autocorrect="off" spellcheck={false} aria-invalid={!!errors.part_number} aria-describedby={errors.part_number ? 'f-part_number-err' : undefined} onInput={(e) => set('part_number', (e.target as HTMLInputElement).value)} />
            </Field>

            <div class="a-field">
              <div class="a-field-head"><label for="f-alt">Other part numbers (up to 10)</label><span class="a-count-s">{f.alt.length} / 10</span></div>
              {f.alt.length > 0 && (
                <ul class="a-chips" role="list">
                  {f.alt.map((a, i) => (
                    <li class="a-chip mono" key={a}><span>{a}</span><button type="button" aria-label={`Remove ${a}`} onClick={() => set('alt', f.alt.filter((_, j) => j !== i))}><Icon name="close" size={16} /></button></li>
                  ))}
                </ul>
              )}
              <div class="a-inline">
                <input id="f-alt" class="mono-input" value={altText} placeholder="Another number" autoComplete="off" autoCapitalize="characters" autocorrect="off" spellcheck={false} disabled={f.alt.length >= 10} onInput={(e) => { setAltText((e.target as HTMLInputElement).value); setAltErr(''); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addAlt(); } }} />
                <button type="button" class="a-btn" onClick={addAlt} disabled={f.alt.length >= 10}>Add</button>
              </div>
              {altErr && <div class="a-error" role="alert">{altErr}</div>}
            </div>

            <Field label="Short description" id="f-description" error={errors.description} right={<span class={'a-count-s' + (f.description.length > 600 ? ' is-over' : '')}>{f.description.length} / 600</span>}>
              <textarea id="f-description" rows={4} value={f.description} aria-invalid={!!errors.description} aria-describedby={errors.description ? 'f-description-err' : undefined} onInput={(e) => set('description', (e.target as HTMLTextAreaElement).value)} />
            </Field>

            <div class="a-field">
              <span class="a-label" id="f-stock-l">Stock label</span>
              <Segmented label="Stock label" value={f.stock} onChange={(v) => set('stock', v)} options={[{ value: 'in_stock', label: settings?.stock_label_in || 'In stock' }, { value: 'on_order', label: settings?.stock_label_order || 'Available on order' }]} />
            </div>

            <SwitchRow label="Fits all cars" hint="For accessories that suit any car." on={f.is_universal} onChange={(v) => set('is_universal', v)} />

            <div class="a-field">
              <span class="a-label">Fits these cars</span>
              {f.is_universal && <div class="a-hint">This part fits all cars, so listing cars is optional.</div>}
              <FitmentPicker fits={f.fits} onChange={(x) => set('fits', x)} makes={makes} models={models} />
            </div>

            <SwitchRow label="Featured on home page" on={f.is_featured} onChange={(v) => set('is_featured', v)} />
            {f.is_featured && (
              <div class="a-field">
                <label for="f-forder">Position on the home page</label>
                <input id="f-forder" type="number" inputMode="numeric" min={0} max={999} value={f.featured_order} onInput={(e) => set('featured_order', (e.target as HTMLInputElement).value)} />
                <div class="a-hint">1 shows first. The home page shows the first featured part large.</div>
              </div>
            )}
            <SwitchRow label="Shown on the website" hint="It goes live once it has at least one photo." on={f.is_visible} onChange={(v) => set('is_visible', v)} />
          </fieldset>
        </form>
      )}

      {loaded === 'ready' && !deleted && (
        <div class="a-savebar">
          {saveErr && (
            <div class="a-savebar-err" role="alert">
              <span>{saveErr.text}</span>
              {saveErr.retry && <button type="button" class="a-textbtn" onClick={() => save()}>Retry</button>}
            </div>
          )}
          <div class={'a-savebar-btns' + (pid ? '' : ' no-delete')}>
            {pid && <button type="button" class="a-btn is-danger" onClick={del}>Delete…</button>}
            <button type="button" class="a-btn is-primary is-big" disabled={saving} onClick={() => save()}>
              {saving ? 'Saving…' : 'Save product'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
