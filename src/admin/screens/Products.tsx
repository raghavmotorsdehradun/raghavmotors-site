import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import type { AdminProduct, ShopStatus } from '../store/types';
import { Icon, Sheet, StatusChip, Thumb, plural } from '../ui';
import { PageHead, readQuery, useTitle, writeQuery } from './common';

const PAGE = 50;
const STATUSES: { v: '' | ShopStatus; label: string }[] = [
  { v: '', label: 'All' },
  { v: 'published', label: 'Published' },
  { v: 'hidden', label: 'Hidden' },
  { v: 'discontinued', label: 'Discontinued' },
];

export interface Filters {
  q: string; status: '' | ShopStatus; cat: string; brand: string; make: string; model: string; photo: '' | 'has' | 'none' | 'family'; changed: boolean; sort: 'name' | 'recent'; n: number;
}

function parse(): Filters {
  const p = readQuery();
  const st = p.get('status') ?? '';
  const ph = p.get('photo') ?? '';
  return {
    q: p.get('q') ?? '',
    status: (['published', 'hidden', 'discontinued'].includes(st) ? st : '') as Filters['status'],
    cat: p.get('cat') ?? '', brand: p.get('brand') ?? '', make: p.get('make') ?? '', model: p.get('model') ?? '',
    photo: (['has', 'none', 'family'].includes(ph) ? ph : '') as Filters['photo'],
    changed: p.get('changed') === '1',
    sort: p.get('sort') === 'recent' ? 'recent' : 'name',
    n: Math.max(PAGE, parseInt(p.get('n') ?? '', 10) || PAGE),
  };
}

function serialise(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.status) p.set('status', f.status);
  if (f.cat) p.set('cat', f.cat);
  if (f.brand) p.set('brand', f.brand);
  if (f.make) p.set('make', f.make);
  if (f.model) p.set('model', f.model);
  if (f.photo) p.set('photo', f.photo);
  if (f.changed) p.set('changed', '1');
  if (f.sort !== 'name') p.set('sort', f.sort);
  if (f.n > PAGE) p.set('n', String(f.n));
  return p;
}

const activeCount = (f: Filters) => [f.cat, f.brand, f.make, f.photo, f.changed ? '1' : '', f.sort === 'recent' ? '1' : ''].filter(Boolean).length;

export function ProductsScreen() {
  useTitle('Products');
  const { catalogue: cat, store, reload, toast, confirm } = useAdmin();
  const [f, setF] = useState<Filters>(parse);
  const [sheet, setSheet] = useState(false);
  const [select, setSelect] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    const on = () => setF(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const set = (patch: Partial<Filters>) => setF((cur) => ({ ...cur, n: PAGE, ...patch }));
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    writeQuery(serialise(f));
  }, [f]);

  const catById = useMemo(() => new Map(cat.categories.map((c) => [c.id, c])), [cat.categories]);
  const catIds = useMemo(() => {
    if (!f.cat) return null;
    const c = catById.get(f.cat);
    if (!c) return null;
    return new Set(c.parentId ? [c.id] : [c.id, ...cat.categories.filter((x) => x.parentId === c.id).map((x) => x.id)]);
  }, [f.cat, cat.categories]);
  const modelIds = useMemo(() => {
    if (f.model) return new Set([f.model]);
    if (f.make) return new Set(cat.makes.find((m) => m.id === f.make)?.models.map((m) => m.id) ?? []);
    return null;
  }, [f.make, f.model, cat.makes]);

  const list = useMemo(() => {
    const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
    const out = cat.products.filter((p) => {
      if (f.status && p.status !== f.status) return false;
      if (catIds && !catIds.has(p.categoryId)) return false;
      if (f.brand && p.brand !== f.brand) return false;
      if (modelIds && !p.modelIds.some((m) => modelIds.has(m))) return false;
      if (f.photo === 'none' && p.thumb) return false;
      if (f.photo === 'has' && (!p.thumb || p.familyPhoto)) return false;
      if (f.photo === 'family' && !p.familyPhoto) return false;
      if (f.changed && !p.changed) return false;
      for (const w of words) if (!p.haystack.includes(w)) return false;
      return true;
    });
    if (f.sort === 'recent') out.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '') || a.name.localeCompare(b.name));
    else out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  }, [cat.products, f.q, f.status, f.brand, f.photo, f.changed, f.sort, catIds, modelIds]);

  const shown = list.slice(0, f.n);

  function toggle(id: string) {
    setPicked((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  function exitSelect() { setSelect(false); setPicked(new Set()); }

  async function bulk(status: ShopStatus) {
    const ids = [...picked];
    if (!ids.length) return;
    const verb = status === 'published' ? 'Publish' : status === 'hidden' ? 'Hide' : 'Discontinue';
    const body = status === 'published' ? 'They will show on the website again.' : status === 'hidden' ? 'They will disappear from the website. You can publish them again any time.' : 'They stay on the website marked as no longer made, so customers can still find the part number.';
    if (!(await confirm({ title: `${verb} ${plural(ids.length, 'product')}?`, body, ok: `${verb} ${ids.length}`, danger: status !== 'published' }))) return;
    setBusy(true);
    try {
      await store.products.setStatus(ids, status);
      await reload();
      toast(`${plural(ids.length, 'product')} ${status === 'published' ? 'published' : status === 'hidden' ? 'hidden' : 'discontinued'}.`);
      exitSelect();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally { setBusy(false); }
  }

  const nFilters = activeCount(f);
  return (
    <>
      <PageHead
        title="Products"
        sub={`${cat.products.length.toLocaleString('en-IN')} in total`}
        actions={<a class="a-btn is-primary" href="#/products/new"><Icon name="plus" size={18} />Add product</a>}
      />
      <div class="a-filters">
        <div class="a-search">
          <Icon name="search" size={20} />
          <input type="search" inputMode="search" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellcheck={false} placeholder="Search name, brand, part number or code" aria-label="Search products" value={f.q} onInput={(e) => set({ q: (e.target as HTMLInputElement).value })} />
          {f.q && <button type="button" class="a-iconbtn is-sm" aria-label="Clear search" onClick={() => set({ q: '' })}><Icon name="close" size={18} /></button>}
        </div>
        <div class="a-chiprow" role="radiogroup" aria-label="Status">
          {STATUSES.map((s) => (
            <button type="button" role="radio" aria-checked={f.status === s.v} class={'a-fchip' + (f.status === s.v ? ' is-on' : '')} onClick={() => set({ status: s.v })}>{s.label}</button>
          ))}
          <button type="button" class={'a-fchip is-more' + (nFilters ? ' is-on' : '')} onClick={() => setSheet(true)}><Icon name="filter" size={16} />Filters{nFilters ? ` (${nFilters})` : ''}</button>
        </div>
        <div class="a-listbar">
          <span class="a-count" role="status">{plural(list.length, 'product')}{f.q || f.status || nFilters ? ' match' + (list.length === 1 ? 'es' : '') : ''}</span>
          <span class="a-listbar-r">
            {(f.q || f.status || nFilters > 0) && <button type="button" class="a-textbtn" onClick={() => setF({ ...parseEmpty(), sort: f.sort })}>Clear all</button>}
            <button type="button" class={'a-textbtn' + (select ? ' is-on' : '')} onClick={() => (select ? exitSelect() : setSelect(true))}>{select ? 'Done' : 'Select'}</button>
          </span>
        </div>
      </div>

      {list.length === 0 ? (
        <div class="a-empty">
          <p>{cat.products.length === 0 ? 'There are no products yet.' : 'No products match. Try fewer words or clear the filters.'}</p>
          {cat.products.length > 0 && <button type="button" class="a-btn" onClick={() => setF(parseEmpty())}>Clear all</button>}
        </div>
      ) : (
        <ul class="a-rows" role="list">
          {shown.map((p) => <Row key={p.id} p={p} select={select} on={picked.has(p.id)} onToggle={() => toggle(p.id)} catName={catById.get(p.categoryId)?.name ?? ''} />)}
        </ul>
      )}
      {list.length > shown.length && (
        <div class="a-more">
          <button type="button" class="a-btn" onClick={() => setF((c) => ({ ...c, n: c.n + PAGE }))}>Show 50 more ({(list.length - shown.length).toLocaleString('en-IN')} left)</button>
        </div>
      )}

      {select && <div class="a-spacer" aria-hidden="true" />}
      {select && (
        <div class="a-selbar" role="region" aria-label="Selected products">
          <div class="a-selbar-top">
            <span>{picked.size === 0 ? 'Tick products to change them together' : `${picked.size} selected`}</span>
            <button type="button" class="a-textbtn" onClick={() => setPicked(new Set(shown.map((p) => p.id)))}>Tick the {shown.length} shown</button>
          </div>
          <div class="a-selbar-btns">
            <button type="button" class="a-btn is-sm" disabled={!picked.size || busy} onClick={() => bulk('published')}>Publish</button>
            <button type="button" class="a-btn is-sm" disabled={!picked.size || busy} onClick={() => bulk('hidden')}>Hide</button>
            <button type="button" class="a-btn is-sm" disabled={!picked.size || busy} onClick={() => bulk('discontinued')}>Discontinue</button>
          </div>
        </div>
      )}

      {sheet && <FilterSheet f={f} onClose={() => setSheet(false)} onApply={(patch) => { set(patch); setSheet(false); }} />}
    </>
  );

  function parseEmpty(): Filters {
    return { q: '', status: '', cat: '', brand: '', make: '', model: '', photo: '', changed: false, sort: 'name', n: PAGE };
  }
}

function Row({ p, select, on, onToggle, catName }: { p: AdminProduct; select: boolean; on: boolean; onToggle: () => void; catName: string }) {
  const meta = [p.code, p.brand, p.partNumber].filter(Boolean).join('  ·  ');
  const body = (
    <>
      <Thumb src={p.thumb} name={p.name} />
      <span class="a-row-text">
        <span class="a-row-name">{p.name}</span>
        <span class="a-row-meta mono">{meta}</span>
        <span class="a-row-tags">
          <StatusChip status={p.status} />
          {p.isNew && <span class="a-mark">Added by shop</span>}
          {!p.isNew && p.changed && <span class="a-mark">Shop edit</span>}
          {!p.thumb && <span class="a-mark is-warn">No photo</span>}
          {p.familyPhoto && <span class="a-mark">Shared photo</span>}
          <span class="a-row-cat">{catName}</span>
        </span>
      </span>
    </>
  );
  return (
    <li class={'a-prow' + (on ? ' is-on' : '')}>
      {select ? (
        <label class="a-row-main">
          <input type="checkbox" class="a-check" checked={on} onChange={onToggle} aria-label={`Select ${p.name}`} />
          {body}
        </label>
      ) : (
        <a class="a-row-main" href={`#/products/${p.id}`}>
          {body}
          <Icon name="chevron" size={18} />
        </a>
      )}
    </li>
  );
}

function FilterSheet({ f, onClose, onApply }: { f: Filters; onClose: () => void; onApply: (p: Partial<Filters>) => void }) {
  const { catalogue: cat } = useAdmin();
  const tops = cat.categories.filter((c) => !c.parentId);
  const selCat = cat.categories.find((c) => c.id === f.cat);
  const [top, setTop] = useState(selCat ? (selCat.parentId ?? selCat.id) : '');
  const [sub, setSub] = useState(selCat?.parentId ? selCat.id : '');
  const [brand, setBrand] = useState(f.brand);
  const [make, setMake] = useState(f.make);
  const [model, setModel] = useState(f.model);
  const [photo, setPhoto] = useState(f.photo);
  const [changed, setChanged] = useState(f.changed);
  const [sort, setSort] = useState(f.sort);
  const subs = cat.categories.filter((c) => c.parentId === top);
  const models = cat.makes.find((m) => m.id === make)?.models ?? [];

  const clear = () => { setTop(''); setSub(''); setBrand(''); setMake(''); setModel(''); setPhoto(''); setChanged(false); setSort('name'); };
  return (
    <Sheet
      title="Filters"
      onClose={onClose}
      foot={
        <>
          <button type="button" class="a-btn" onClick={clear}>Clear</button>
          <button type="button" class="a-btn is-primary" onClick={() => onApply({ cat: sub || top, brand, make, model: make ? model : '', photo, changed, sort })}>Apply</button>
        </>
      }
    >
      <div class="a-sheet-form">
        <Sel label="Category" value={top} onChange={(v) => { setTop(v); setSub(''); }} options={tops.map((c) => [c.id, c.name])} all="All categories" />
        {top && subs.length > 0 && <Sel label="Subcategory" value={sub} onChange={setSub} options={subs.map((c) => [c.id, c.name])} all={`All in ${cat.categories.find((c) => c.id === top)?.name ?? 'category'}`} />}
        <Sel label="Brand" value={brand} onChange={setBrand} options={cat.brands.map((b) => [b, b])} all="All brands" />
        <Sel label="Car make" value={make} onChange={(v) => { setMake(v); setModel(''); }} options={cat.makes.map((m) => [m.id, m.name])} all="All cars" />
        {make && models.length > 0 && <Sel label="Car model" value={model} onChange={setModel} options={models.map((m) => [m.id, m.name])} all="All models" />}
        <Sel label="Photo" value={photo} onChange={(v) => setPhoto(v as Filters['photo'])} options={[['has', 'Has its own photo'], ['none', 'No photo'], ['family', 'Shared photo only']]} all="Any" />
        <Sel label="Sort by" value={sort} onChange={(v) => setSort(v as Filters['sort'])} options={[['name', 'Name, A to Z'], ['recent', 'Recently changed']]} />
        <label class="a-checkrow"><input type="checkbox" class="a-check" checked={changed} onChange={(e) => setChanged((e.target as HTMLInputElement).checked)} /> Only products the shop has changed</label>
      </div>
    </Sheet>
  );
}

function Sel({ label, value, onChange, options, all }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; all?: string }) {
  const id = 'f-' + label.replace(/\s/g, '');
  return (
    <div class="a-field">
      <div class="a-field-head"><label for={id}>{label}</label></div>
      <div class="a-select-wrap">
        <select id={id} value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value)}>
          {all !== undefined && <option value="">{all}</option>}
          {options.map(([v, l]) => <option value={v}>{l}</option>)}
        </select>
        <Icon name="chevron" size={18} />
      </div>
    </div>
  );
}
