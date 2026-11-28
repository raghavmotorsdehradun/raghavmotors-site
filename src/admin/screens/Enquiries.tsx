/** Enquiries: list (filter, search, CSV) and detail (photos, WhatsApp, call, status, note). Contract section 13. */
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { EnquiryQuery, EnquiryRow, EnquiryStatus, EnquiryType } from '../data/types';
import { AppError } from '../data/errors';
import { Field, Icon, Notice, Segmented, Spinner, plural, useApp, useDebounced } from '../ui';
import { store } from '../lib';
import { STATUS_LABEL, TYPE_LABEL, carOf, csvName, downloadCsv, ist, refOf, showPhone } from '../data/enquiries-lib';

interface Filters { search: string; type: EnquiryType | ''; status: EnquiryStatus | '' }
const saved = store<Filters>('rm-admin-enq', { search: '', type: '', status: '' });
const TYPES: EnquiryType[] = ['part_request', 'jump_start', 'workshop', 'product', 'other'];
const STATUSES: EnquiryStatus[] = ['new', 'contacted', 'closed'];

const StatusBadge = ({ s }: { s: EnquiryStatus }) => <span class={'a-badge is-enq-' + s}>{STATUS_LABEL[s]}</span>;

/* ------------------------------------------------------------------ list */
export function EnquiryList() {
  const { data, toast, expired } = useApp();
  const [f, setF] = useState<Filters>(() => saved.get());
  const [rows, setRows] = useState<EnquiryRow[]>([]);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [busyMore, setBusyMore] = useState(false);
  const [exporting, setExporting] = useState<'' | 'all' | 'offers'>('');
  const search = useDebounced(f.search);
  const seq = useRef(0);
  useEffect(() => saved.set(f), [f]);

  const load = useCallback(async (page: number) => {
    const my = ++seq.current;
    try {
      const r = await data.enquiries.list({ type: f.type, status: f.status, search, page });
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
  }, [data, search, f.type, f.status]);
  useEffect(() => { setState((s) => (s === 'ready' ? s : 'loading')); load(0); }, [load]);

  async function loadMore() {
    setBusyMore(true);
    await load(Math.ceil(rows.length / 50));
    setBusyMore(false);
  }

  async function exportCsv(offersOnly: boolean) {
    setExporting(offersOnly ? 'offers' : 'all');
    try {
      const q: Omit<EnquiryQuery, 'page'> = { type: f.type, status: f.status, search, offersOnly };
      const all = await data.enquiries.exportRows(q);
      if (!all.length) { toast({ text: 'Nothing to export for this filter.' }); return; }
      downloadCsv(all, csvName(offersOnly));
      toast({ text: `Downloaded ${plural(all.length, 'enquiry', 'enquiries')}. The file has personal details: keep it private.`, ms: 7000 });
    } catch (e) {
      const x = e as AppError;
      if (x.kind === 'expired') return expired();
      toast({ text: x.message, tone: 'error' });
    } finally { setExporting(''); }
  }

  const filtered = !!(f.search || f.type || f.status);

  return (
    <>
      <section class="a-filters" aria-label="Search and filter">
        <div class="a-search">
          <Icon name="search" size={18} />
          <label class="sr-only" for="es">Search by name or phone</label>
          <input id="es" type="search" enterKeyHint="search" placeholder="Name or phone number" autoComplete="off" value={f.search} onInput={(e) => setF({ ...f, search: (e.target as HTMLInputElement).value })} />
          {f.search && <button type="button" class="a-iconbtn is-sm" aria-label="Clear search" onClick={() => setF({ ...f, search: '' })}><Icon name="close" size={16} /></button>}
        </div>
        <div class="a-filter-row">
          <div class="a-select-wrap">
            <label class="sr-only" for="et">Type</label>
            <select id="et" value={f.type} onChange={(e) => setF({ ...f, type: (e.target as HTMLSelectElement).value as EnquiryType | '' })}>
              <option value="">All types</option>
              {TYPES.map((t) => <option value={t}>{TYPE_LABEL[t]}</option>)}
            </select>
            <Icon name="chevron" size={16} />
          </div>
          <div class="a-pills" role="group" aria-label="Status">
            {(['', ...STATUSES] as const).map((v) => (
              <button type="button" aria-pressed={f.status === v} class={f.status === v ? 'is-on' : ''} onClick={() => setF({ ...f, status: v })}>{v ? STATUS_LABEL[v] : 'All'}</button>
            ))}
          </div>
        </div>
        <div class="a-enq-bar">
          <div class="a-count" aria-live="polite">{state === 'ready' ? (filtered ? `${total} ${total === 1 ? 'enquiry matches' : 'enquiries match'}` : plural(total, 'enquiry', 'enquiries')) : ' '}</div>
          <div class="a-enq-export">
            <button type="button" class="a-btn is-sm" disabled={!!exporting || state !== 'ready'} onClick={() => exportCsv(false)}>{exporting === 'all' ? 'Preparing…' : 'Download CSV'}</button>
            <button type="button" class="a-btn is-sm" disabled={!!exporting || state !== 'ready'} onClick={() => exportCsv(true)} title="Name, phone and email of everyone who sent a form (the forms say details may be used to share offers)">{exporting === 'offers' ? 'Preparing…' : 'Offers list CSV'}</button>
          </div>
        </div>
      </section>

      {state === 'loading' && <Spinner />}
      {state === 'error' && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: () => { setState('loading'); load(0); } }}>{err}</Notice></div>}

      {state === 'ready' && rows.length === 0 && (
        <div class="a-empty">
          {filtered ? (
            <>
              <p>No enquiries match.</p>
              <button type="button" class="a-btn" onClick={() => setF({ search: '', type: '', status: '' })}>Clear search and filters</button>
            </>
          ) : (
            <p>No enquiries yet. They appear here when a customer sends the request, jump start or workshop form on the website.</p>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <ul class="a-rows" role="list">
          {rows.map((r) => {
            const t = ist(r.created_at);
            const car = carOf(r);
            return (
              <li class="a-enq" key={r.id}>
                <a class="a-enq-main" href={`#/enquiries/${r.id}`}>
                  <span class="a-enq-top">
                    <span class="a-enq-badges"><span class="a-badge">{TYPE_LABEL[r.type]}</span><StatusBadge s={r.status} /></span>
                    <span class="a-enq-date">{t.day} · {t.time}</span>
                  </span>
                  <span class="a-row-name">{r.name}</span>
                  {car && <span class="a-enq-car">{car}</span>}
                  {r.message && <span class="a-enq-msg">{r.message}</span>}
                </a>
                <div class="a-enq-foot">
                  <a class="a-enq-tel mono" href={`tel:+91${r.phone}`} aria-label={`Call ${r.name}`}>{showPhone(r.phone)}</a>
                  {r.email && <span class="a-enq-email">{r.email}</span>}
                  {r.photo_count > 0 && <span class="a-enq-photos"><Icon name="camera" size={16} />{plural(r.photo_count, 'photo')}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {more && (
        <div class="a-pad a-center">
          <button type="button" class="a-btn" disabled={busyMore} onClick={loadMore}>{busyMore ? 'Loading…' : `Show 50 more (${total - rows.length} left)`}</button>
        </div>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- detail */
export function EnquiryDetail({ id }: { id: string }) {
  const { data, toast, confirm, go, expired } = useApp();
  const [e, setE] = useState<EnquiryRow | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [status, setStatus] = useState<EnquiryStatus>('new');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState('');
  const [urls, setUrls] = useState<(string | null)[] | null>(null);
  const [big, setBig] = useState<number | null>(null);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const row = await data.enquiries.get(id);
      setE(row); setStatus(row.status); setNote(row.admin_note ?? ''); setState('ready');
      if (row.photo_paths.length) data.enquiries.photoUrls(row.photo_paths).then(setUrls).catch(() => setUrls(row.photo_paths.map(() => null)));
      else setUrls([]);
    } catch (x) {
      const a = x as AppError;
      if (a.kind === 'expired') return expired();
      setErr(a.kind === 'notfound' ? 'That enquiry no longer exists. It may have been deleted.' : a.message); setState('error');
    }
  }, [data, id]);
  useEffect(() => { load(); }, [load]);

  const back = () => go('#/enquiries');
  const dirty = !!e && (status !== e.status || note.trim() !== (e.admin_note ?? ''));
  const over = note.length > 1000;

  async function save() {
    if (!e || saving || over) return;
    setSaving(true); setSaveErr('');
    const clean = note.trim() || null;
    try {
      await data.enquiries.update(e.id, { status, admin_note: clean });
      setE({ ...e, status, admin_note: clean });
      setNote(clean ?? '');
      toast({ text: 'Saved.' });
    } catch (x) {
      const a = x as AppError;
      if (a.kind === 'expired') return expired();
      setSaveErr(a.message);
    } finally { setSaving(false); }
  }

  async function remove() {
    if (!e) return;
    const ok = await confirm({ title: `Delete the enquiry from ${e.name}?`, body: 'This removes the enquiry and its photos for good. It cannot be undone.', ok: 'Delete enquiry', danger: true });
    if (!ok) return;
    try {
      await data.enquiries.remove(e.id, e.photo_paths);
      toast({ text: 'Enquiry deleted.' });
      go('#/enquiries', true);
    } catch (x) {
      const a = x as AppError;
      if (a.kind === 'expired') return expired();
      toast({ text: a.message, tone: 'error' });
    }
  }

  return (
    <>
      <header class="a-top is-form">
        <div class="a-top-in">
          <button type="button" class="a-back" onClick={back}><Icon name="back" size={20} /> Enquiries</button>
          {e && <span class="a-hdrref mono">{refOf(e.id)}</span>}
        </div>
      </header>

      {state === 'loading' && <Spinner />}
      {state === 'error' && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice></div>}

      {state === 'ready' && e && (
        <div class="a-enqd">
          <div class="a-enq-top">
            <span class="a-enq-badges"><span class="a-badge">{TYPE_LABEL[e.type]}</span><StatusBadge s={e.status} /></span>
            <span class="a-enq-date">{ist(e.created_at).day} · {ist(e.created_at).time}</span>
          </div>
          <h2 class="a-enqd-name">{e.name}</h2>
          <div class="a-enqd-btns">
            <a class="a-btn is-primary" href={`tel:+91${e.phone}`}>Call {showPhone(e.phone)}</a>
            <a class="a-btn" href={`https://wa.me/91${e.phone}`} target="_blank" rel="noopener">Open in WhatsApp <Icon name="site" size={18} /></a>
            {e.location_url && <a class="a-btn" href={e.location_url} target="_blank" rel="noopener noreferrer">Open location <Icon name="site" size={18} /></a>}
          </div>

          <dl class="a-dl">
            {carOf(e) && <><dt>Car</dt><dd>{carOf(e)}</dd></>}
            {e.product_code && <><dt>Part asked about</dt><dd>{e.product_id ? <a href={`#/products/${e.product_id}`}>{e.product_name}</a> : e.product_name}<span class="mono a-dl-sub">{e.product_code}</span></dd></>}
            {e.message && <><dt>Message</dt><dd class="a-pre">{e.message}</dd></>}
            {e.location_text && <><dt>Place</dt><dd class="a-pre">{e.location_text}</dd></>}
            {e.battery_details && <><dt>Battery</dt><dd>{e.battery_details}</dd></>}
            {e.email && <><dt>Email</dt><dd class="a-wrap">{e.email}</dd></>}
            <dt>Sent from</dt><dd><span class="mono">{e.page_path}</span></dd>
          </dl>

          {e.photo_paths.length > 0 && (
            <section class="a-enqd-photos" aria-label="Customer photos">
              <h3 class="a-h">Photos ({e.photo_count})</h3>
              <div class="a-photos">
                {e.photo_paths.map((_, i) => {
                  const u = urls?.[i];
                  return u ? (
                    <button type="button" class="a-photo is-btn" onClick={() => setBig(i)} aria-label={`Enlarge photo ${i + 1}`}><img src={u} alt={`Customer photo ${i + 1}`} loading="lazy" decoding="async" /></button>
                  ) : (
                    <div class="a-photo a-photo-wait">{urls ? 'Not available' : 'Loading…'}</div>
                  );
                })}
              </div>
              <p class="a-hint">Photos are deleted on {ist(e.photos_expire_at).day}.</p>
            </section>
          )}

          <section class="a-enqd-follow" aria-label="Follow-up">
            <h3 class="a-h">Follow-up</h3>
            <Segmented<EnquiryStatus> label="Status" value={status} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} onChange={setStatus} />
            <Field label="Note (only the shop sees it)" id="en-note" error={over ? 'The note can be 1000 characters at most.' : null} right={<span class={'a-count-s' + (over ? ' is-over' : '')}>{note.length} / 1000</span>}>
              <textarea id="en-note" rows={3} value={note} onInput={(ev) => setNote((ev.target as HTMLTextAreaElement).value)} aria-invalid={over} />
            </Field>
            <button type="button" class="a-btn is-danger" onClick={remove}>Delete this enquiry</button>
          </section>
        </div>
      )}

      {state === 'ready' && e && (
        <div class="a-savebar">
          {saveErr && <div class="a-savebar-err" role="alert"><span>{saveErr}</span></div>}
          <div class="a-savebar-btns no-delete"><button type="button" class="a-btn is-primary is-big" disabled={saving || !dirty || over} onClick={save}>{saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}</button></div>
        </div>
      )}

      {big !== null && urls?.[big] && <Lightbox src={urls[big]!} n={big + 1} count={e?.photo_paths.length ?? 1} onClose={() => setBig(null)} onStep={(d) => setBig((b) => { const c = e!.photo_paths.length; return b === null ? b : (b + d + c) % c; })} />}
    </>
  );
}

function Lightbox({ src, n, count, onClose, onStep }: { src: string; n: number; count: number; onClose: () => void; onStep: (d: number) => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose(); else if (ev.key === 'ArrowRight') onStep(1); else if (ev.key === 'ArrowLeft') onStep(-1); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); prev?.focus?.(); };
  }, []);
  return (
    <div class="a-lightbox" role="dialog" aria-modal="true" aria-label={`Photo ${n} of ${count}`} onClick={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <img src={src} alt={`Customer photo ${n}`} />
      <div class="a-lightbox-bar">
        {count > 1 && <button type="button" class="a-btn is-sm" onClick={() => onStep(-1)}>Previous</button>}
        <span>{n} / {count}</span>
        {count > 1 && <button type="button" class="a-btn is-sm" onClick={() => onStep(1)}>Next</button>}
        <button type="button" class="a-btn is-sm" ref={close} onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
