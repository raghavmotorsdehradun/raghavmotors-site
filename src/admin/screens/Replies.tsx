/** Saved replies: short WhatsApp messages the shop sends often. {name} and {part} are filled in when sent. */
import { useEffect, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import { leadsApi } from '../data/enquiries-api';
import type { SavedReply } from '../data/enquiries-lib';
import { swapAt } from '../lib';
import { Field, Icon, Notice, Sheet, Spinner } from '../ui';
import { PageHead, errText, useTitle } from './common';
import './extra.css';

type Editing = { id?: string; title: string; body: string } | null;

export function RepliesScreen() {
  useTitle('Saved replies');
  const { toast, confirm } = useAdmin();
  const api = leadsApi().replies;
  const [list, setList] = useState<SavedReply[] | null>(null);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState<Editing>(null);
  const [busy, setBusy] = useState(false);

  const load = () => { setErr(''); api.list().then(setList, (x) => setErr(errText(x))); };
  useEffect(load, []);

  async function move(i: number, dir: -1 | 1) {
    if (!list) return;
    const next = swapAt(list, i, dir).map((r, k) => ({ ...r, sort_order: k + 1 }));
    const before = list;
    setList(next);
    setBusy(true);
    try {
      for (const r of next) {
        const old = before.find((x) => x.id === r.id);
        if (old && old.sort_order !== r.sort_order) await api.save(r);
      }
    } catch (x) { toast(errText(x), 'error'); load(); }
    finally { setBusy(false); }
  }

  async function remove(r: SavedReply) {
    const ok = await confirm({ title: `Delete "${r.title}"?`, body: 'It is removed from the list of saved replies.', ok: 'Delete', danger: true });
    if (!ok) return;
    try { await api.remove(r.id); setList((l) => l && l.filter((x) => x.id !== r.id)); toast('Reply deleted.'); }
    catch (x) { toast(errText(x), 'error'); }
  }

  return (
    <div class="rp-screen">
      <PageHead title="Saved replies" sub="Short messages you send on WhatsApp again and again." />
      {err && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice></div>}
      {!list && !err && <Spinner />}
      {list && (
        <>
          <div class="rp-add"><button type="button" class="a-btn is-primary" onClick={() => setEdit({ title: '', body: '' })}><Icon name="plus" size={18} />Add a reply</button></div>
          {list.length === 0 ? (
            <div class="a-empty"><p>No saved replies yet.</p></div>
          ) : (
            <ul class="rp-list" role="list" style={{ marginTop: '12px' }}>
              {list.map((r, i) => (
                <li class="rp-item">
                  <button type="button" class="rp-main" onClick={() => setEdit({ id: r.id, title: r.title, body: r.body })} aria-label={`Edit ${r.title}`}>
                    <strong>{r.title}</strong>
                    <span>{r.body}</span>
                  </button>
                  <span class="rp-move">
                    <button type="button" class="a-iconbtn" aria-label={`Move ${r.title} up`} disabled={i === 0 || busy} onClick={() => move(i, -1)}><Icon name="up" size={18} /></button>
                    <button type="button" class="a-iconbtn" aria-label={`Move ${r.title} down`} disabled={i === list.length - 1 || busy} onClick={() => move(i, 1)}><Icon name="down" size={18} /></button>
                    <button type="button" class="a-iconbtn is-danger-text" aria-label={`Delete ${r.title}`} onClick={() => remove(r)}><Icon name="bin" size={18} /></button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {edit && list && (
        <EditSheet value={edit} onClose={() => setEdit(null)} onSaved={(row) => {
          setList((l) => (l ? (l.some((x) => x.id === row.id) ? l.map((x) => (x.id === row.id ? row : x)) : [...l, row]) : l));
          setEdit(null);
          toast('Reply saved.');
        }} nextOrder={Math.max(0, ...list.map((r) => r.sort_order)) + 1} order={list.find((r) => r.id === edit.id)?.sort_order} />
      )}
    </div>
  );
}

function EditSheet({ value, onClose, onSaved, nextOrder, order }: { value: NonNullable<Editing>; onClose: () => void; onSaved: (r: SavedReply) => void; nextOrder: number; order?: number }) {
  const [title, setTitle] = useState(value.title);
  const [body, setBody] = useState(value.body);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const t = title.trim();
  const titleErr = title.length > 40 ? 'The title can be 40 characters at most.' : null;
  const bodyErr = body.length > 1000 ? 'The reply can be 1000 characters at most.' : null;
  const ok = t.length > 0 && body.trim().length > 0 && !titleErr && !bodyErr;

  async function save() {
    if (!ok) return;
    setSaving(true); setError('');
    try {
      onSaved(await leadsApi().replies.save({ id: value.id, title: t, body, sort_order: order ?? nextOrder }));
    } catch (x) { setError(errText(x)); setSaving(false); }
  }

  return (
    <Sheet title={value.id ? 'Edit reply' : 'Add a reply'} onClose={onClose}
      foot={<button type="button" class="a-btn is-primary is-big" disabled={!ok || saving} onClick={save}>{saving ? 'Saving…' : 'Save reply'}</button>}>
      <div class="rp-form">
        <Field label="Title" id="rp-title" error={titleErr} right={<span class={'a-count-s' + (titleErr ? ' is-over' : '')}>{title.length} / 40</span>}>
          <input id="rp-title" type="text" value={title} autoComplete="off" onInput={(e) => setTitle((e.target as HTMLInputElement).value)} aria-invalid={!!titleErr} />
        </Field>
        <Field label="Message" id="rp-body" hint="{name} and {part} are filled in for you." error={bodyErr} right={<span class={'a-count-s' + (bodyErr ? ' is-over' : '')}>{body.length} / 1000</span>}>
          <textarea id="rp-body" rows={6} value={body} onInput={(e) => setBody((e.target as HTMLTextAreaElement).value)} aria-invalid={!!bodyErr} />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
      </div>
    </Sheet>
  );
}
