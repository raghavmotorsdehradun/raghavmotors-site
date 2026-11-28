import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { Category, ListRow } from '../data/types';
import { AppError } from '../data/errors';
import { Icon, Notice, Spinner, Switch, Thumb, plural, useApp, useDebounced } from '../ui';
import { badgeFor, categoryIds, groupCategories, store } from '../lib';

interface Filters { search: string; cat: string; vis: 'all' | 'shown' | 'hidden' }
const saved = store<Filters>('rm-admin-list', { search: '', cat: '', vis: 'all' });

export function ProductList() {
  const { data, toast, go, expired, storage } = useApp();
  const [f, setF] = useState<Filters>(() => saved.get());
  const [cats, setCats] = useState<Category[]>([]);
  const [rows, setRows] = useState<ListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [busyMore, setBusyMore] = useState(false);
  const search = useDebounced(f.search);
  const seq = useRef(0);

  useEffect(() => { data.categories.list().then(setCats).catch(() => {}); }, [data]);
  useEffect(() => saved.set(f), [f]);

  const load = useCallback(async (page: number) => {
    const my = ++seq.current;
    try {
      const r = await data.products.list({
        search, categoryIds: f.cat ? categoryIds(cats, f.cat) : null, visibility: f.vis, deleted: false, page,
      });
      if (my !== seq.current) return;
      setRows((prev) => (page === 0 ? r.rows : [...prev, ...r.rows]));
      setTotal(r.total);
      setMore(r.hasMore);
      setState('ready');
    } catch (e) {
      if (my !== seq.current) return;
      const x = e as AppError;
      if (x.kind === 'expired') return expired();
      setErr(x.message);
      setState('error');
    }
  }, [data, search, f.cat, f.vis, cats]);

  useEffect(() => { setState((s) => (s === 'ready' ? s : 'loading')); load(0); }, [load]);

  async function toggle(r: ListRow) {
    const next = !r.is_visible;
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, is_visible: next, not_live_reason: next ? (x.not_live_reason === 'hidden' ? (x.photo_count ? null : 'needs_photo') : x.not_live_reason) : 'hidden' } : x)));
    try {
      await data.products.setVisible(r.id, next);
      const fresh = await data.products.row(r.id);
      if (fresh) setRows((rs) => rs.map((x) => (x.id === r.id ? fresh : x)));
      if (next && fresh?.not_live_reason === 'needs_photo') toast({ text: `${r.code} is set to shown, but it needs a photo before it appears on the site.`, ms: 7000, action: { label: 'Add photo', run: () => go(`#/products/${r.id}`) } });
    } catch (e) {
      setRows((rs) => rs.map((x) => (x.id === r.id ? r : x)));
      const x = e as AppError;
      if (x.kind === 'expired') return expired();
      toast({ text: x.message, tone: 'error', action: x.kind === 'network' ? { label: 'Retry', run: () => toggle(r) } : undefined });
    }
  }

  async function loadMore() {
    setBusyMore(true);
    await load(Math.ceil(rows.length / 30));
    setBusyMore(false);
  }

  const groups = groupCategories(cats);
  const filtered = !!(f.search || f.cat || f.vis !== 'all');
  const pct = storage ? storage.bytes / 1_000_000 / 10 : 0;

  return (
    <>
      <section class="a-filters" aria-label="Search and filter">
        <div class="a-search">
          <Icon name="search" size={18} />
          <label class="sr-only" for="ps">Search products</label>
          <input id="ps" type="search" enterKeyHint="search" placeholder="Name, RM code or part number" autoComplete="off" value={f.search} onInput={(e) => setF({ ...f, search: (e.target as HTMLInputElement).value })} />
          {f.search && <button type="button" class="a-iconbtn is-sm" aria-label="Clear search" onClick={() => setF({ ...f, search: '' })}><Icon name="close" size={16} /></button>}
        </div>
        <div class="a-filter-row">
          <div class="a-select-wrap">
            <label class="sr-only" for="pc">Category</label>
            <select id="pc" value={f.cat} onChange={(e) => setF({ ...f, cat: (e.target as HTMLSelectElement).value })}>
              <option value="">All categories</option>
              {groups.map((g) => (
                <optgroup label={g.parent.name}>
                  <option value={g.parent.id}>All of {g.parent.name}</option>
                  {g.children.map((c) => <option value={c.id}>{c.name}</option>)}
                </optgroup>
              ))}
            </select>
            <Icon name="chevron" size={16} />
          </div>
          <div class="a-pills" role="group" aria-label="Show">
            {(['all', 'shown', 'hidden'] as const).map((v) => (
              <button type="button" aria-pressed={f.vis === v} class={f.vis === v ? 'is-on' : ''} onClick={() => setF({ ...f, vis: v })}>
                {v === 'all' ? 'All' : v === 'shown' ? 'Shown' : 'Hidden'}
              </button>
            ))}
          </div>
        </div>
        <div class="a-count" aria-live="polite">{state === 'ready' ? (filtered ? `${total} ${total === 1 ? 'product matches' : 'products match'}` : plural(total, 'product')) : ' '}</div>
      </section>

      {storage && pct >= 80 && (
        <div class="a-pad"><Notice tone="warn">Photo storage is {Math.round(pct)}% full. Delete photos of parts you no longer sell. <a href="#/stats">See storage</a></Notice></div>
      )}

      {state === 'loading' && <Spinner />}
      {state === 'error' && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: () => { setState('loading'); load(0); } }}>{err}</Notice></div>}

      {state === 'ready' && rows.length === 0 && (
        <div class="a-empty">
          {filtered ? (
            <>
              <p>No products match.</p>
              <button type="button" class="a-btn" onClick={() => setF({ search: '', cat: '', vis: 'all' })}>Clear search and filters</button>
            </>
          ) : (
            <>
              <p>No products yet.</p>
              <a class="a-btn is-primary" href="#/products/new">Add the first product</a>
            </>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <ul class="a-rows" role="list">
          {rows.map((r) => (
            <li class="a-row" key={r.id}>
              <a class="a-row-main" href={`#/products/${r.id}`}>
                <Thumb src={r.cover_thumb ? data.photos.url(r.cover_thumb) : null} name={r.name} />
                <span class="a-row-text">
                  <span class="a-row-name">{r.name}</span>
                  <span class="a-row-meta mono">{r.code}{r.part_number ? ` · ${r.part_number}` : ''}</span>
                  <span class={'a-badge is-' + (r.not_live_reason ?? 'live')}>{badgeFor(r)}</span>
                </span>
              </a>
              <div class="a-row-switch">
                <Switch on={r.is_visible} onChange={() => toggle(r)} label={`${r.is_visible ? 'Shown' : 'Hidden'}: ${r.name}. Tap to ${r.is_visible ? 'hide' : 'show'}`} />
                <span aria-hidden="true">{r.is_visible ? 'Shown' : 'Hidden'}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {more && (
        <div class="a-pad a-center">
          <button type="button" class="a-btn" disabled={busyMore} onClick={loadMore}>{busyMore ? 'Loading…' : `Show 30 more (${total - rows.length} left)`}</button>
        </div>
      )}

      <div class="a-addbar"><a class="a-btn is-primary is-big" href="#/products/new"><Icon name="plus" size={22} /> Add product</a></div>
    </>
  );
}
