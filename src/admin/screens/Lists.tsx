import { useEffect, useState } from 'preact/hooks';
import type { Brand, Category, Make, Model } from '../data/types';
import { AppError } from '../data/errors';
import { Icon, Notice, Spinner, Switch, plural, useApp } from '../ui';
import { groupCategories, swapAt } from '../lib';

type Tab = 'categories' | 'cars' | 'brands';

export function Lists({ tab }: { tab: Tab }) {
  return (
    <>
      <div class="a-subtabs" role="tablist" aria-label="Lists">
        {([['categories', 'Categories'], ['cars', 'Cars'], ['brands', 'Brands']] as const).map(([k, l]) => (
          <a role="tab" aria-selected={tab === k} href={`#/lists/${k}`}>{l}</a>
        ))}
      </div>
      {tab === 'categories' && <Categories />}
      {tab === 'cars' && <Cars />}
      {tab === 'brands' && <Brands />}
    </>
  );
}

/* ---------- shared bits ---------- */
function useFail() {
  const { toast, expired } = useApp();
  return (e: unknown, retry?: () => void) => {
    const x = e as AppError;
    if (x.kind === 'expired') return expired();
    toast({ text: x.message || 'Something went wrong. Try again.', tone: 'error', action: x.kind === 'network' && retry ? { label: 'Retry', run: retry } : undefined });
  };
}

function Move({ i, n, name, onMove }: { i: number; n: number; name: string; onMove: (dir: -1 | 1) => void }) {
  return (
    <span class="a-move">
      <button type="button" class="a-iconbtn is-sq" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => onMove(-1)}><Icon name="up" size={18} /></button>
      <button type="button" class="a-iconbtn is-sq" aria-label={`Move ${name} down`} disabled={i === n - 1} onClick={() => onMove(1)}><Icon name="down" size={18} /></button>
    </span>
  );
}

function AddForm({ label, placeholder, onAdd, max = 60 }: { label: string; placeholder: string; onAdd: (name: string) => Promise<void>; max?: number }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function go(e: Event) {
    e.preventDefault();
    const name = v.trim();
    if (!name) return setErr('Type a name.');
    if (name.length > max) return setErr(`Name can be ${max} characters at most.`);
    setBusy(true); setErr('');
    try { await onAdd(name); setV(''); setOpen(false); } catch (x) { setErr((x as AppError).message); } finally { setBusy(false); }
  }
  if (!open) return <button type="button" class="a-btn is-outline" onClick={() => setOpen(true)}><Icon name="plus" size={18} /> {label}</button>;
  return (
    <form class="a-addform" onSubmit={go}>
      <label class="sr-only" for={'add-' + label}>{label}</label>
      <input id={'add-' + label} autoFocus placeholder={placeholder} maxLength={max + 20} value={v} onInput={(e) => { setV((e.target as HTMLInputElement).value); setErr(''); }} />
      <button class="a-btn is-primary" type="submit" disabled={busy}>Add</button>
      <button class="a-btn" type="button" onClick={() => { setOpen(false); setErr(''); setV(''); }}>Cancel</button>
      {err && <div class="a-error" role="alert">{err}</div>}
    </form>
  );
}

function RenameForm({ value, label, max, onSave, onCancel }: { value: string; label: string; max: number; onSave: (v: string) => Promise<void>; onCancel: () => void }) {
  const [v, setV] = useState(value);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function go(e: Event) {
    e.preventDefault();
    const n = v.trim();
    if (!n) return setErr('Type a name.');
    if (n.length > max) return setErr(`Name can be ${max} characters at most.`);
    if (n === value) return onCancel();
    setBusy(true);
    try { await onSave(n); } catch (x) { setErr((x as AppError).message); } finally { setBusy(false); }
  }
  return (
    <form class="a-addform" onSubmit={go}>
      <label class="sr-only" for="rn">{label}</label>
      <input id="rn" autoFocus value={v} onInput={(e) => { setV((e.target as HTMLInputElement).value); setErr(''); }} />
      <button class="a-btn is-primary" type="submit" disabled={busy}>Save</button>
      <button class="a-btn" type="button" onClick={onCancel}>Cancel</button>
      {err && <div class="a-error" role="alert">{err}</div>}
    </form>
  );
}

/* ---------- categories ---------- */
function Categories() {
  const { data, toast, confirm } = useApp();
  const fail = useFail();
  const [cats, setCats] = useState<Category[] | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [note, setNote] = useState<{ id: string; text: string } | null>(null);

  const load = async () => { try { setErr(''); setCats(await data.categories.list()); } catch (e) { setErr((e as AppError).message); } };
  useEffect(() => { load(); }, []);
  if (err) return <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice></div>;
  if (!cats) return <Spinner />;
  const groups = groupCategories(cats);

  async function move(list: Category[], i: number, dir: -1 | 1) {
    const next = swapAt(list, i, dir);
    const before = cats!;
    setCats(cats!.map((c) => { const k = next.findIndex((x) => x.id === c.id); return k >= 0 ? { ...c, sort_order: k } : c; }));
    try { await data.categories.reorder(next.map((c) => c.id)); } catch (e) { setCats(before); fail(e); }
  }
  async function add(name: string, parent_id: string | null) {
    const c = await data.categories.create({ name, parent_id });
    setCats((cs) => [...(cs || []), c]);
    if (parent_id) setOpen(parent_id);
    toast({ text: `Added ${name}` });
  }
  async function patch(c: Category, v: Partial<Category>, ok?: string) {
    await data.categories.update(c.id, v);
    setCats((cs) => (cs || []).map((x) => (x.id === c.id ? { ...x, ...v } : x)));
    if (ok) toast({ text: ok });
  }
  async function remove(c: Category) {
    const yes = await confirm({ title: `Delete ${c.name}?`, body: 'This only works when nothing uses it.', ok: 'Delete', danger: true });
    if (!yes) return;
    try {
      await data.categories.remove(c.id);
      setCats((cs) => (cs || []).filter((x) => x.id !== c.id));
      setOpen(null);
      toast({ text: `Deleted ${c.name}` });
    } catch (e) {
      const x = e as AppError;
      if (x.kind === 'inuse') {
        const subs = cats!.filter((k) => k.parent_id === c.id).length;
        let n = 0;
        try { n = await data.categories.productCount(c.id); } catch { /* keep 0 */ }
        const parts = [];
        if (subs) parts.push(`Delete or move its ${plural(subs, 'subcategory', 'subcategories')} first.`);
        if (n) parts.push(`Move or delete the ${plural(n, 'product')} in this category first (products in Deleted count too).`);
        setNote({ id: c.id, text: `Not deleted. ${parts.join(' ') || x.message} Or tap the switch to hide it from the website.` });
      } else fail(e);
    }
  }

  function row(c: Category, list: Category[], i: number, isSub: boolean, parents: Category[]) {
    const isOpen = open === c.id;
    const kids = cats!.filter((k) => k.parent_id === c.id);
    return (
      <li class={'a-lrow' + (isSub ? ' is-sub' : '')} key={c.id}>
        <div class="a-lrow-main">
          <button type="button" class="a-lrow-name" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : c.id); setNote(null); setRenaming(null); }}>
            <span>{c.name}</span>
            {!c.is_visible && <span class="a-badge is-hidden">Hidden</span>}
            {!isSub && kids.length > 0 && <span class="a-sub">{plural(kids.length, 'subcategory', 'subcategories')}</span>}
            <Icon name="chevron" size={16} />
          </button>
          <Move i={i} n={list.length} name={c.name} onMove={(d) => move(list, i, d)} />
        </div>
        {isOpen && (
          <div class="a-lpanel">
            {renaming === c.id ? (
              <RenameForm value={c.name} label="Category name" max={60} onCancel={() => setRenaming(null)} onSave={async (n) => { await patch(c, { name: n }, 'Renamed'); setRenaming(null); }} />
            ) : (
              <div class="a-lpanel-line"><button type="button" class="a-btn" onClick={() => setRenaming(c.id)}><Icon name="edit" size={16} /> Rename</button></div>
            )}
            <div class="a-lpanel-line">
              <span id={'vis-' + c.id}>Shown on the website</span>
              <Switch on={c.is_visible} label={`Shown on the website: ${c.name}`} onChange={async (v) => { try { await patch(c, { is_visible: v }, v ? `${c.name} is shown` : `${c.name} is hidden. Its products are hidden too.`); } catch (e) { fail(e); } }} />
            </div>
            {isSub && (
              <div class="a-field">
                <label for={'mv-' + c.id}>Sits under</label>
                <div class="a-select-wrap">
                  <select id={'mv-' + c.id} value={c.parent_id ?? ''} onChange={async (e) => { try { await patch(c, { parent_id: (e.target as HTMLSelectElement).value }, 'Moved'); } catch (x) { fail(x); } }}>
                    {parents.map((p) => <option value={p.id}>{p.name}</option>)}
                  </select>
                  <Icon name="chevron" size={16} />
                </div>
              </div>
            )}
            {!isSub && kids.length === 0 && parents.length > 1 && (
              <div class="a-field">
                <label for={'mv-' + c.id}>Make it a subcategory of</label>
                <div class="a-select-wrap">
                  <select id={'mv-' + c.id} value="" onChange={async (e) => { const v = (e.target as HTMLSelectElement).value; if (!v) return; try { await patch(c, { parent_id: v }, 'Moved'); setOpen(null); } catch (x) { fail(x); } }}>
                    <option value="">Keep as top level</option>
                    {parents.filter((p) => p.id !== c.id).map((p) => <option value={p.id}>{p.name}</option>)}
                  </select>
                  <Icon name="chevron" size={16} />
                </div>
              </div>
            )}
            {note?.id === c.id && <Notice tone="error">{note.text}</Notice>}
            <div class="a-lpanel-line"><button type="button" class="a-btn is-danger" onClick={() => remove(c)}>Delete {c.name}…</button></div>
          </div>
        )}
      </li>
    );
  }

  const parents = groups.map((g) => g.parent);
  return (
    <div class="a-lists">
      <p class="a-intro">Two levels: a category and its subcategories. Use the arrows to change the order on the website. Hiding a category hides its products.</p>
      <ul class="a-ltree" role="list">
        {groups.map((g, gi) => (
          <li key={g.parent.id}>
            <ul role="list">
              {row(g.parent, parents, gi, false, parents)}
              {g.children.map((c, ci) => row(c, g.children, ci, true, parents))}
            </ul>
            <div class="a-lsubadd"><AddForm label={`Add subcategory to ${g.parent.name}`} placeholder="Subcategory name" onAdd={(n) => add(n, g.parent.id)} /></div>
          </li>
        ))}
      </ul>
      <div class="a-pad"><AddForm label="Add category" placeholder="Category name" onAdd={(n) => add(n, null)} /></div>
    </div>
  );
}

/* ---------- cars ---------- */
function Cars() {
  const { data, toast, confirm } = useApp();
  const fail = useFail();
  const [makes, setMakes] = useState<Make[] | null>(null);
  const [models, setModels] = useState<Model[]>([]);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [note, setNote] = useState<{ id: string; text: string } | null>(null);

  const load = async () => { try { setErr(''); const [a, b] = await Promise.all([data.makes.list(), data.models.list()]); setMakes(a); setModels(b); } catch (e) { setErr((e as AppError).message); } };
  useEffect(() => { load(); }, []);
  if (err) return <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice></div>;
  if (!makes) return <Spinner />;

  async function moveMake(i: number, dir: -1 | 1) {
    const next = swapAt(makes!, i, dir);
    const before = makes!;
    setMakes(next.map((m, k) => ({ ...m, sort_order: k })));
    try { await data.makes.reorder(next.map((m) => m.id)); } catch (e) { setMakes(before); fail(e); }
  }
  async function moveModel(list: Model[], i: number, dir: -1 | 1) {
    const next = swapAt(list, i, dir);
    const before = models;
    setModels(models.map((m) => { const k = next.findIndex((x) => x.id === m.id); return k >= 0 ? { ...m, sort_order: k } : m; }));
    try { await data.models.reorder(next.map((m) => m.id)); } catch (e) { setModels(before); fail(e); }
  }
  async function removeMake(m: Make) {
    const yes = await confirm({ title: `Delete ${m.name}?`, body: 'This only works when it has no models and no product lists it.', ok: 'Delete', danger: true });
    if (!yes) return;
    try { await data.makes.remove(m.id); setMakes((x) => (x || []).filter((k) => k.id !== m.id)); setOpen(null); toast({ text: `Deleted ${m.name}` }); }
    catch (e) {
      if ((e as AppError).kind !== 'inuse') return fail(e);
      const nm = models.filter((k) => k.make_id === m.id).length;
      let n = 0; try { n = await data.makes.fitmentCount(m.id); } catch { /* ignore */ }
      const parts = [];
      if (nm) parts.push(`Delete its ${plural(nm, 'model')} first.`);
      if (n) parts.push(`${plural(n, 'product')} list this make. Remove it from them first.`);
      setNote({ id: m.id, text: `Not deleted. ${parts.join(' ') || (e as AppError).message}` });
    }
  }
  async function removeModel(m: Model) {
    const yes = await confirm({ title: `Delete ${m.name}?`, body: 'This only works when no product lists it.', ok: 'Delete', danger: true });
    if (!yes) return;
    try { await data.models.remove(m.id); setModels((x) => x.filter((k) => k.id !== m.id)); toast({ text: `Deleted ${m.name}` }); }
    catch (e) {
      if ((e as AppError).kind !== 'inuse') return fail(e);
      let n = 0; try { n = await data.models.fitmentCount(m.id); } catch { /* ignore */ }
      toast({ text: `Not deleted. ${n ? plural(n, 'product') + ' list this model. Remove it from them first.' : (e as AppError).message}`, tone: 'error', ms: 9000 });
    }
  }

  return (
    <div class="a-lists">
      <p class="a-intro">Car makes and their models. "On home page" picks the car brands shown on the home page.</p>
      <ul class="a-ltree" role="list">
        {makes.map((m, i) => {
          const isOpen = open === m.id;
          const ms = models.filter((x) => x.make_id === m.id).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
          return (
            <li class="a-lrow" key={m.id}>
              <div class="a-lrow-main">
                <button type="button" class="a-lrow-name" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : m.id); setNote(null); setRenaming(null); }}>
                  <span>{m.name}</span>
                  {m.show_on_home && <span class="a-badge is-live">On home</span>}
                  <span class="a-sub">{plural(ms.length, 'model')}</span>
                  <Icon name="chevron" size={16} />
                </button>
                <Move i={i} n={makes.length} name={m.name} onMove={(d) => moveMake(i, d)} />
              </div>
              {isOpen && (
                <div class="a-lpanel">
                  {renaming === m.id ? (
                    <RenameForm value={m.name} label="Make name" max={40} onCancel={() => setRenaming(null)} onSave={async (n) => { await data.makes.update(m.id, { name: n }); setMakes((x) => (x || []).map((k) => (k.id === m.id ? { ...k, name: n } : k))); setRenaming(null); toast({ text: 'Renamed' }); }} />
                  ) : (
                    <div class="a-lpanel-line"><button type="button" class="a-btn" onClick={() => setRenaming(m.id)}><Icon name="edit" size={16} /> Rename</button></div>
                  )}
                  <div class="a-lpanel-line">
                    <span>On home page</span>
                    <Switch on={m.show_on_home} label={`On home page: ${m.name}`} onChange={async (v) => { try { await data.makes.update(m.id, { show_on_home: v }); setMakes((x) => (x || []).map((k) => (k.id === m.id ? { ...k, show_on_home: v } : k))); } catch (e) { fail(e); } }} />
                  </div>
                  <h3 class="a-h">Models</h3>
                  <ul class="a-mlist" role="list">
                    {ms.map((md, k) => <ModelRow key={md.id} m={md} i={k} n={ms.length} onMove={(d) => moveModel(ms, k, d)} onRemove={() => removeModel(md)} onSaved={(v) => setModels((x) => x.map((q) => (q.id === md.id ? { ...q, ...v } : q)))} />)}
                    {ms.length === 0 && <li class="a-hint">No models yet.</li>}
                  </ul>
                  <AddModel makeId={m.id} onAdded={(md) => setModels((x) => [...x, md])} />
                  {note?.id === m.id && <Notice tone="error">{note.text}</Notice>}
                  <div class="a-lpanel-line"><button type="button" class="a-btn is-danger" onClick={() => removeMake(m)}>Delete {m.name}…</button></div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div class="a-pad"><AddForm label="Add car make" placeholder="Make name, like Maruti Suzuki" max={40} onAdd={async (n) => { const m = await data.makes.create({ name: n }); setMakes((x) => [...(x || []), m]); setOpen(m.id); toast({ text: `Added ${n}. Now add its models.` }); }} /></div>
    </div>
  );
}

function yrs(m: Model) { return m.year_from || m.year_to ? `${m.year_from ?? ''}${m.year_from && m.year_to ? '–' : ''}${m.year_to ?? (m.year_from ? '+' : '')}` : ''; }

function ModelRow({ m, i, n, onMove, onRemove, onSaved }: { m: Model; i: number; n: number; onMove: (d: -1 | 1) => void; onRemove: () => void; onSaved: (v: Partial<Model>) => void }) {
  const { data, toast } = useApp();
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(m.name);
  const [from, setFrom] = useState(m.year_from ? String(m.year_from) : '');
  const [to, setTo] = useState(m.year_to ? String(m.year_to) : '');
  const [err, setErr] = useState('');
  async function save(e: Event) {
    e.preventDefault();
    const e2 = checkModel(name, from, to);
    if (typeof e2 === 'string') return setErr(e2);
    try { await data.models.update(m.id, { name: e2.name, year_from: e2.yf, year_to: e2.yt }); onSaved({ name: e2.name, year_from: e2.yf, year_to: e2.yt }); setEdit(false); toast({ text: 'Saved' }); }
    catch (x) { setErr((x as AppError).message); }
  }
  if (edit) {
    return (
      <li class="a-mrow is-edit">
        <form onSubmit={save} class="a-modelform">
          <label class="sr-only" for={'mn' + m.id}>Model name</label>
          <input id={'mn' + m.id} value={name} onInput={(e) => { setName((e.target as HTMLInputElement).value); setErr(''); }} />
          <div class="a-grid2">
            <div><label class="sr-only" for={'mf' + m.id}>Year from</label><input id={'mf' + m.id} inputMode="numeric" maxLength={4} placeholder="Year from" value={from} onInput={(e) => setFrom((e.target as HTMLInputElement).value.replace(/\D/g, ''))} /></div>
            <div><label class="sr-only" for={'mt' + m.id}>Year to</label><input id={'mt' + m.id} inputMode="numeric" maxLength={4} placeholder="Year to" value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value.replace(/\D/g, ''))} /></div>
          </div>
          {err && <div class="a-error" role="alert">{err}</div>}
          <div class="a-fitpanel-btns"><button class="a-btn is-primary" type="submit">Save</button><button class="a-btn" type="button" onClick={() => setEdit(false)}>Cancel</button></div>
        </form>
      </li>
    );
  }
  return (
    <li class="a-mrow">
      <span class="a-mname">{m.name} {yrs(m) && <span class="a-sub">{yrs(m)}</span>}</span>
      <span class="a-mactions">
        <button type="button" class="a-iconbtn is-sq" aria-label={`Edit ${m.name}`} onClick={() => setEdit(true)}><Icon name="edit" size={18} /></button>
        <Move i={i} n={n} name={m.name} onMove={onMove} />
        <button type="button" class="a-iconbtn is-sq is-danger-text" aria-label={`Delete ${m.name}`} onClick={onRemove}><Icon name="close" size={18} /></button>
      </span>
    </li>
  );
}

function checkModel(name: string, from: string, to: string): string | { name: string; yf: number | null; yt: number | null } {
  const n = name.trim();
  if (!n) return 'Type a model name.';
  if (n.length > 60) return 'Model name can be 60 characters at most.';
  const yf = from ? Number(from) : null, yt = to ? Number(to) : null;
  for (const y of [yf, yt]) if (y !== null && (y < 1980 || y > 2100)) return 'Years must be between 1980 and 2100.';
  if (yf !== null && yt !== null && yf > yt) return '"From" year cannot be after "to" year.';
  return { name: n, yf, yt };
}

function AddModel({ makeId, onAdded }: { makeId: string; onAdded: (m: Model) => void }) {
  const { data, toast } = useApp();
  const [name, setName] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function add(e: Event) {
    e.preventDefault();
    const v = checkModel(name, from, to);
    if (typeof v === 'string') return setErr(v);
    setBusy(true);
    try { const m = await data.models.create({ make_id: makeId, name: v.name, year_from: v.yf, year_to: v.yt }); onAdded(m); setName(''); setFrom(''); setTo(''); setErr(''); toast({ text: `Added ${v.name}` }); }
    catch (x) { setErr((x as AppError).kind === 'duplicate' ? `A model called ${v.name} already exists for this make.` : (x as AppError).message); }
    finally { setBusy(false); }
  }
  return (
    <form class="a-modelform a-addmodel" onSubmit={add}>
      <label class="sr-only" for={'am' + makeId}>New model name</label>
      <input id={'am' + makeId} placeholder="Add a model, like Swift" value={name} onInput={(e) => { setName((e.target as HTMLInputElement).value); setErr(''); }} />
      <div class="a-grid3">
        <div><label class="sr-only" for={'af' + makeId}>Year from</label><input id={'af' + makeId} inputMode="numeric" maxLength={4} placeholder="From (optional)" value={from} onInput={(e) => setFrom((e.target as HTMLInputElement).value.replace(/\D/g, ''))} /></div>
        <div><label class="sr-only" for={'at' + makeId}>Year to</label><input id={'at' + makeId} inputMode="numeric" maxLength={4} placeholder="To (optional)" value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value.replace(/\D/g, ''))} /></div>
        <button class="a-btn is-primary" type="submit" disabled={busy}>Add model</button>
      </div>
      {err && <div class="a-error" role="alert">{err}</div>}
    </form>
  );
}

/* ---------- brands ---------- */
function Brands() {
  const { data, toast, confirm } = useApp();
  const fail = useFail();
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [err, setErr] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);

  const load = async () => { try { setErr(''); setBrands(await data.brands.list()); } catch (e) { setErr((e as AppError).message); } };
  useEffect(() => { load(); }, []);
  if (err) return <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice></div>;
  if (!brands) return <Spinner />;

  async function remove(b: Brand) {
    let n = 0; try { n = await data.brands.productCount(b.id); } catch { /* ignore */ }
    const yes = await confirm({ title: `Delete ${b.name}?`, body: n ? `${plural(n, 'product')} will be left with no brand.` : 'No product uses this brand.', ok: 'Delete', danger: true });
    if (!yes) return;
    try { await data.brands.remove(b.id); setBrands((x) => (x || []).filter((k) => k.id !== b.id)); toast({ text: `Deleted ${b.name}` }); } catch (e) { fail(e); }
  }

  return (
    <div class="a-lists">
      <p class="a-intro">Brands you can pick on a product. "Genuine" marks original manufacturer parts.</p>
      <ul class="a-ltree" role="list">
        {brands.map((b) => (
          <li class="a-lrow" key={b.id}>
            {renaming === b.id ? (
              <div class="a-lpanel"><RenameForm value={b.name} label="Brand name" max={60} onCancel={() => setRenaming(null)} onSave={async (n) => { await data.brands.update(b.id, { name: n }); setBrands((x) => (x || []).map((k) => (k.id === b.id ? { ...k, name: n } : k))); setRenaming(null); toast({ text: 'Renamed' }); }} /></div>
            ) : (
              <div class="a-lrow-main">
                <span class="a-lrow-name is-static"><span>{b.name}</span></span>
                <span class="a-brandctl">
                  <span class="a-oem"><span id={'oem-' + b.id} aria-hidden="true">Genuine</span><Switch on={b.is_oem} label={`Genuine parts brand: ${b.name}`} onChange={async (v) => { try { await data.brands.update(b.id, { is_oem: v }); setBrands((x) => (x || []).map((k) => (k.id === b.id ? { ...k, is_oem: v } : k))); } catch (e) { fail(e); } }} /></span>
                  <button type="button" class="a-iconbtn is-sq" aria-label={`Rename ${b.name}`} onClick={() => setRenaming(b.id)}><Icon name="edit" size={18} /></button>
                  <button type="button" class="a-iconbtn is-sq is-danger-text" aria-label={`Delete ${b.name}`} onClick={() => remove(b)}><Icon name="close" size={18} /></button>
                </span>
              </div>
            )}
          </li>
        ))}
        {brands.length === 0 && <li class="a-empty"><p>No brands yet.</p></li>}
      </ul>
      <div class="a-pad"><AddForm label="Add brand" placeholder="Brand name" onAdd={async (n) => { try { const b = await data.brands.create({ name: n }); setBrands((x) => [...(x || []), b]); toast({ text: `Added ${n}` }); } catch (e) { const x = e as AppError; throw x.kind === 'duplicate' ? new AppError('duplicate', `A brand called ${n} already exists.`) : x; } }} /></div>
    </div>
  );
}
