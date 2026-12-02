import { useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import type { AdminCategory } from '../store/types';
import { Icon, Switch, plural } from '../ui';
import { moveTo } from '../lib';
import { PageHead, errText, useTitle } from './common';

export function CategoriesScreen() {
  useTitle('Categories');
  const { catalogue: cat, store, reload, toast, confirm } = useAdmin();
  // A main category and one of its subcategories can be open together (the subcategory list lives inside the main one).
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const toggleOpen = (id: string) => setOpenIds((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const closeOpen = (id: string) => setOpenIds((cur) => { const n = new Set(cur); n.delete(id); return n; });
  const [adding, setAdding] = useState<string | 'top' | null>(null);
  const [busy, setBusy] = useState(false);

  const tops = cat.categories.filter((c) => !c.parentId);
  const subsOf = (id: string) => cat.categories.filter((c) => c.parentId === id);

  /** Run a change, refresh, and say what happened. */
  async function act(fn: () => Promise<unknown>, done?: string): Promise<boolean> {
    setBusy(true);
    try { await fn(); await reload(); if (done) toast(done); return true; }
    catch (e) { toast(errText(e), 'error'); return false; }
    finally { setBusy(false); }
  }

  const move = (level: AdminCategory[], i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= level.length) return;
    return act(() => store.categories.reorder(moveTo(level.map((c) => c.id), i, j).map((x) => x)));
  };

  async function toggleHidden(c: AdminCategory, hidden: boolean) {
    if (hidden) {
      const ok = await confirm({
        title: `Hide ${c.name}?`,
        body: `${c.parentId ? 'Its' : 'It and its subcategories, and their'} ${plural(c.productCount, 'product')} will disappear from the website until you show it again. Nothing is deleted.`,
        ok: 'Hide', danger: true,
      });
      if (!ok) return;
    }
    await act(() => store.categories.update(c.id, { hidden }), hidden ? `${c.name} is hidden.` : `${c.name} is showing again.`);
  }

  async function remove(c: AdminCategory) {
    if (!(await confirm({ title: `Delete ${c.name}?`, body: 'It has no products. This cannot be undone.', ok: 'Delete', danger: true }))) return;
    if (await act(() => store.categories.remove(c.id), `${c.name} deleted.`)) closeOpen(c.id);
  }

  const panel = (c: AdminCategory, parent: AdminCategory | null) => (
    <div class="a-cpanel">
      <RenameLine c={c} busy={busy} onSave={(name) => act(() => store.categories.update(c.id, { name }), 'Renamed.')} />
      <div class="a-cpanel-line">
        <div>
          <div class="a-switchrow-l">{c.hidden ? 'Hidden from the website' : 'Showing on the website'}</div>
          <div class="a-hint">{c.parentId ? 'Hiding it hides its products.' : 'Hiding it hides its subcategories and all their products.'}</div>
        </div>
        <Switch on={!c.hidden} onChange={(on) => toggleHidden(c, !on)} label={`Show ${c.name} on the website`} disabled={busy} />
      </div>
      {parent && (
        <div class="a-field">
          <div class="a-field-head"><label for={'mv-' + c.id}>Move to another main category</label></div>
          <div class="a-select-wrap">
            <select id={'mv-' + c.id} value={parent.id} disabled={busy} onChange={async (e) => {
              const to = (e.target as HTMLSelectElement).value;
              const target = tops.find((t) => t.id === to);
              if (target && to !== parent.id && await confirm({ title: `Move ${c.name}?`, body: `It will go under ${target.name}, with its ${plural(c.productCount, 'product')}.`, ok: 'Move' })) {
                if (await act(() => store.categories.update(c.id, { parentId: to }), `Moved to ${target.name}.`)) closeOpen(c.id);
              } else (e.target as HTMLSelectElement).value = parent.id;
            }}>
              {tops.map((t) => <option value={t.id}>{t.name}</option>)}
            </select>
            <Icon name="chevron" size={18} />
          </div>
        </div>
      )}
      {!parent && (
        adding === c.id
          ? <AddLine placeholder="New subcategory name" onCancel={() => setAdding(null)} onAdd={async (name) => { if (await act(() => store.categories.create({ name, parentId: c.id }), `${name} added.`)) setAdding(null); }} />
          : <button type="button" class="a-btn is-outline" onClick={() => setAdding(c.id)}><Icon name="plus" size={18} />Add a subcategory</button>
      )}
      {c.isNew && c.productCount === 0 && subsOf(c.id).length === 0 && (
        <button type="button" class="a-btn is-danger" disabled={busy} onClick={() => remove(c)}>Delete this category</button>
      )}
      {!c.isNew && <p class="a-hint">From the catalogue: its web address stays the same and it cannot be deleted. You can hide it.</p>}
    </div>
  );

  const row = (c: AdminCategory, level: AdminCategory[], i: number, parent: AdminCategory | null) => {
    const isOpen = openIds.has(c.id);
    return (
      <li class={'a-crow' + (parent ? ' is-sub' : '')}>
        <div class="a-crow-main">
          <button type="button" class="a-crow-name" aria-expanded={isOpen} onClick={() => toggleOpen(c.id)}>
            <span class="a-crow-title">{c.name}</span>
            <span class="a-crow-meta">{plural(c.productCount, 'product')}{c.hidden ? ' · ' : ''}{c.hidden && <b class="a-mark is-warn">Hidden</b>}{c.isNew ? ' · ' : ''}{c.isNew && <b class="a-mark">Added by shop</b>}</span>
            <Icon name="chevron" size={18} />
          </button>
          <span class="a-move">
            <button type="button" class="a-iconbtn is-sq" aria-label={`Move ${c.name} up`} disabled={busy || i === 0} onClick={() => move(level, i, -1)}><Icon name="up" size={18} /></button>
            <button type="button" class="a-iconbtn is-sq" aria-label={`Move ${c.name} down`} disabled={busy || i === level.length - 1} onClick={() => move(level, i, 1)}><Icon name="down" size={18} /></button>
          </span>
        </div>
        {isOpen && panel(c, parent)}
        {isOpen && !parent && subsOf(c.id).length > 0 && (
          <ul class="a-csubs" role="list">
            {subsOf(c.id).map((s, j, arr) => row(s, arr, j, c))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <>
      <PageHead title="Categories" sub="Tap a category to rename it, hide it or add subcategories. Arrows change the order on the website." />
      <ul class="a-ctree" role="list">{tops.map((c, i) => row(c, tops, i, null))}</ul>
      <div class="a-pad">
        {adding === 'top'
          ? <AddLine placeholder="New main category name" onCancel={() => setAdding(null)} onAdd={async (name) => { if (await act(() => store.categories.create({ name, parentId: null }), `${name} added.`)) setAdding(null); }} />
          : <button type="button" class="a-btn is-outline" onClick={() => setAdding('top')}><Icon name="plus" size={18} />Add a main category</button>}
      </div>
    </>
  );
}

function RenameLine({ c, busy, onSave }: { c: AdminCategory; busy: boolean; onSave: (name: string) => void }) {
  const [v, setV] = useState(c.name);
  const dirty = v.trim() !== c.name && v.trim().length > 0;
  return (
    <form class="a-addform" onSubmit={(e) => { e.preventDefault(); if (dirty) onSave(v.trim()); }}>
      <label class="sr-only" for={'rn-' + c.id}>Name</label>
      <input id={'rn-' + c.id} value={v} maxLength={60} onInput={(e) => setV((e.target as HTMLInputElement).value)} />
      <button type="submit" class="a-btn" disabled={!dirty || busy}>Rename</button>
    </form>
  );
}

function AddLine({ placeholder, onAdd, onCancel }: { placeholder: string; onAdd: (name: string) => Promise<void>; onCancel: () => void }) {
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form class="a-addform" onSubmit={async (e) => { e.preventDefault(); if (!v.trim()) return; setBusy(true); await onAdd(v.trim()); setBusy(false); }}>
      <label class="sr-only" for="add-cat">{placeholder}</label>
      <input id="add-cat" autoFocus placeholder={placeholder} maxLength={60} value={v} onInput={(e) => setV((e.target as HTMLInputElement).value)} />
      <button type="submit" class="a-btn is-primary" disabled={busy || !v.trim()}>Add</button>
      <button type="button" class="a-btn" onClick={onCancel}>Cancel</button>
    </form>
  );
}
