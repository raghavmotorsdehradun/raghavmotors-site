import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import type { AdminCatalogue, AdminProduct } from '../store/types';
import { Icon, Sheet, StatusChip, Thumb, plural } from '../ui';
import { moveTo } from '../lib';
import { PageHead, errText, useTitle } from './common';
import { useLeaveGuard } from '../leave-guard';
import BESTSELLERS from '../../lib/data/bestsellers.json';

/** The home page shows at most this many (index.astro getBestsellers(12)). */
const SHOWN = 12;

/** The saved list; with nothing saved, the list the home page shows now (bestsellers.json). */
function currentIds(cat: AdminCatalogue): string[] {
  if (cat.featured.length) return cat.featured;
  const bySlug = new Map(cat.products.map((p) => [p.slug, p]));
  return BESTSELLERS.slugs.map((s) => bySlug.get(s)).filter((p): p is AdminProduct => !!p && p.status === 'published').slice(0, SHOWN).map((p) => p.id);
}

/** How many of them the home page row shows. */
export function shownCount(cat: AdminCatalogue): number {
  const live = new Set(cat.products.filter((p) => p.status === 'published').map((p) => p.id));
  return Math.min(SHOWN, currentIds(cat).filter((id) => live.has(id)).length);
}

export function FeaturedScreen() {
  useTitle('Bestsellers');
  const { catalogue: cat, store, reload, toast } = useAdmin();
  // Nothing saved yet: the shop edits the list the home page shows now.
  const isDefault = cat.featured.length === 0;
  const saved = useMemo(() => currentIds(cat), [cat.featured, cat.products]);
  const [ids, setIds] = useState<string[]>(saved);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const dragRef = useRef<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const byId = useMemo(() => new Map(cat.products.map((p) => [p.id, p])), [cat.products]);
  const dirty = ids.join('|') !== saved.join('|');

  // Keep the draft in step with the saved list after a save, but never wipe unsaved edits.
  const lastSaved = useRef(saved.join('|'));
  useEffect(() => {
    const now = saved.join('|');
    if (now !== lastSaved.current) { if (!dirty) setIds(saved); lastSaved.current = now; }
  }, [saved]);
  useLeaveGuard(() => dirty && !busy);

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j >= 0 && j < ids.length) setIds(moveTo(ids, i, j));
  }

  /* ---- drag by the handle (pointer events: mouse, pen and touch) ---- */
  function onDown(e: PointerEvent, i: number) {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = i;
    setDrag(i);
  }
  function onMove(e: PointerEvent) {
    const cur = dragRef.current;
    if (cur === null || !listRef.current) return;
    const items = Array.from(listRef.current.children) as HTMLElement[];
    for (let j = 0; j < items.length; j++) {
      const r = items[j]!.getBoundingClientRect();
      if (e.clientY >= r.top && e.clientY <= r.bottom) {
        if (j !== cur) { setIds((list) => moveTo(list, cur, j)); dragRef.current = j; setDrag(j); }
        break;
      }
    }
    const edge = 70;
    if (e.clientY < edge) window.scrollBy(0, -12);
    else if (e.clientY > window.innerHeight - edge) window.scrollBy(0, 12);
  }
  function onUp() { dragRef.current = null; setDrag(null); }

  async function save() {
    setBusy(true);
    try { await store.featured.set(ids); await reload(); toast('Bestsellers saved. The home page shows them within a minute.'); }
    catch (e) { toast(errText(e), 'error'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHead title="Bestsellers" sub={`The "Our bestsellers" row on the home page, in this order.`} />
      <p class="a-intro">
        {ids.length === 0
          ? 'Nothing is picked, so the home page shows its own list. Add products to choose them yourself.'
          : ids.length < 4
            ? `The home page shows these ${ids.length} in a row. Add at least 4 so the row looks full.`
            : `The home page shows ${ids.length > SHOWN ? `the first ${SHOWN}` : `these ${ids.length}`} in a row, left to right. Drag the handle or use the arrows to change the order.`}
        {isDefault && ids.length > 0 && ' This is the starting list. Change it and save to make it your own.'}
      </p>

      <ul class="a-fcards" role="list" ref={listRef} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {ids.map((id, i) => {
          const p = byId.get(id);
          if (!p) return null;
          const warn = p.status !== 'published' ? `${p.status === 'hidden' ? 'Hidden' : 'Discontinued'}: it will not show on the home page.` : !p.thumb ? 'No photo yet.' : '';
          return (
            <li key={id} class={'a-fcard' + (drag === i ? ' is-drag' : '')}>
              <button type="button" class="a-handle" aria-label={`Drag ${p.name} to change its place`} onPointerDown={(e) => onDown(e, i)}><Icon name="drag" size={22} /></button>
              <span class="a-fcard-n">{i + 1}</span>
              <Thumb src={p.thumb} name={p.name} size={56} />
              <span class="a-row-text">
                <span class="a-row-name">{p.name}</span>
                <span class="a-row-meta mono">{[p.brand, p.partNumber].filter(Boolean).join('  ·  ')}</span>
                {warn && <span class="a-fwarn"><Icon name="alert" size={14} />{warn}</span>}
              </span>
              <span class="a-fcard-btns">
                <button type="button" class="a-iconbtn is-sq" aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={18} /></button>
                <button type="button" class="a-iconbtn is-sq" aria-label={`Move ${p.name} down`} disabled={i === ids.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={18} /></button>
                <button type="button" class="a-iconbtn is-sq is-danger-text" aria-label={`Remove ${p.name} from bestsellers`} onClick={() => setIds(ids.filter((x) => x !== id))}><Icon name="close" size={18} /></button>
              </span>
            </li>
          );
        })}
      </ul>

      <div class="a-pad">
        <button type="button" class="a-btn is-outline" onClick={() => setAdding(true)}><Icon name="plus" size={18} />Add a product</button>
      </div>

      {dirty && <div class="a-spacer" aria-hidden="true" />}
      <div class={'a-stickybar' + (dirty ? ' is-on' : '')} aria-hidden={!dirty}>
        <span class="a-stickybar-t">{dirty ? 'You have unsaved changes' : ''}</span>
        <button type="button" class="a-btn" disabled={busy || !dirty} onClick={() => setIds(saved)}>Discard</button>
        <button type="button" class="a-btn is-primary" disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : 'Save bestsellers'}</button>
      </div>

      {adding && <AddSheet taken={new Set(ids)} onClose={() => setAdding(false)} onPick={(p) => setIds((l) => [...l, p.id])} />}
    </>
  );
}

function AddSheet({ taken, onClose, onPick }: { taken: Set<string>; onClose: () => void; onPick: (p: AdminProduct) => void }) {
  const { catalogue: cat } = useAdmin();
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<Set<string>>(new Set());
  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const out: AdminProduct[] = [];
    for (const p of cat.products) {
      if (p.status !== 'published' || taken.has(p.id)) continue;
      if (words.every((w) => p.haystack.includes(w))) { out.push(p); if (out.length >= 40) break; }
    }
    return out;
  }, [q, cat.products, taken]);
  return (
    <Sheet title="Add to bestsellers" onClose={onClose} foot={<button type="button" class="a-btn is-primary" onClick={onClose}>Done{added.size ? ` (${added.size} added)` : ''}</button>}>
      <div class="a-search">
        <Icon name="search" size={20} />
        <input type="search" autoFocus autoComplete="off" autoCapitalize="none" spellcheck={false} placeholder="Search name, brand or part number" aria-label="Search published products" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
      </div>
      <p class="a-count" role="status">{q.trim() ? `${results.length === 40 ? '40 or more' : plural(results.length, 'product')} found. Only published products are listed.` : 'Only published products are listed.'}</p>
      <ul class="a-rows is-flush" role="list">
        {results.filter((p) => !added.has(p.id)).map((p) => (
          <li class="a-prow">
            <div class="a-row-main">
              <Thumb src={p.thumb} name={p.name} size={48} />
              <span class="a-row-text">
                <span class="a-row-name">{p.name}</span>
                <span class="a-row-meta mono">{[p.code, p.brand, p.partNumber].filter(Boolean).join('  ·  ')}</span>
                <span class="a-row-tags"><StatusChip status={p.status} />{!p.thumb && <span class="a-mark is-warn">No photo</span>}</span>
              </span>
            </div>
            <button type="button" class="a-btn is-sm" onClick={() => { onPick(p); setAdded((s) => new Set(s).add(p.id)); }}>Add</button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
