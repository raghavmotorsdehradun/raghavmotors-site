/**
 * Leads: everyone who left a phone number or email (or sent a form), with what they asked.
 * Two views: People (one row per person, the marketing list) and Enquiries (one row per ask).
 * Data: src/admin/data/enquiries-api.ts (Supabase, or the in-memory demo).
 */
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { useAdmin } from '../ctx';
import { AppError } from '../data/errors';
import { leadsApi } from '../data/enquiries-api';
import {
  RANGES, RANGE_LABEL, STATUSES, STATUS_LABEL, TYPES, TYPE_LABEL, askedOf, carOf, csvName, downloadCsv, ist, refOf, showPhone, waLink,
  type EnquiryStatus, type EnquiryType, type LeadFilters, type LeadRow, type PersonRow, type Range,
} from '../data/enquiries-lib';
import { Field, Icon, Notice, Segmented, Spinner, plural, useDebounced } from '../ui';
import { store, timeAgo } from '../lib';
import { PageHead, errText, useTitle } from './common';
import './leads.css';

type View = 'people' | 'enquiries';
interface Saved { view: View; search: string; type: EnquiryType | ''; status: EnquiryStatus | ''; range: Range }
const saved = store<Saved>('rm-admin-leads', { view: 'people', search: '', type: '', status: '', range: 'all' });

export async function newLeadsCount(): Promise<number> {
  return leadsApi().newCount();
}

/* ---------- small pieces ---------- */
const GLYPH = {
  whatsapp: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mail: '<path d="M3 6h18v12H3z"/><path d="M3 7l9 7 9-7"/>',
} as const;
const Glyph = ({ name }: { name: keyof typeof GLYPH }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: GLYPH[name] }} />
);

const StatusBadge = ({ s }: { s: EnquiryStatus }) => <span class={'a-badge is-enq-' + s}>{STATUS_LABEL[s]}</span>;

/** WhatsApp (green), Call and Email: only the ones the person can be reached on. */
function Reach({ phone, email, name }: { phone: string | null; email: string | null; name: string | null }) {
  const who = name || 'this lead';
  return (
    <div class="ld-acts">
      {phone && <a class="ld-act ld-wa" href={waLink(phone)} target="_blank" rel="noopener" aria-label={`WhatsApp ${who}`}><Glyph name="whatsapp" />WhatsApp</a>}
      {phone && <a class="ld-act" href={`tel:+91${phone}`} aria-label={`Call ${who}`}><Glyph name="phone" />Call</a>}
      {email && <a class="ld-act" href={`mailto:${email}`} aria-label={`Email ${who}`}><Glyph name="mail" />Email</a>}
    </div>
  );
}

const Contact = ({ phone, email }: { phone: string | null; email: string | null }) => (
  <span class="ld-contact">
    {phone && <span class="mono">{showPhone(phone)}</span>}
    {email && <span class="ld-email">{email}</span>}
  </span>
);

/* ================================================================== list */
export function LeadsScreen() {
  useTitle('Leads');
  const { toast, confirm } = useAdmin();
  void confirm;
  const api = leadsApi();
  const [f, setF] = useState<Saved>(() => saved.get());
  const [person, setPerson] = useState<PersonRow | null>(null);
  const [people, setPeople] = useState<PersonRow[]>([]);
  const [enqs, setEnqs] = useState<LeadRow[]>([]);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [busyMore, setBusyMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showSuspect, setShowSuspect] = useState(false);
  const [suspects, setSuspects] = useState(0);
  const search = useDebounced(f.search);
  const seq = useRef(0);
  useEffect(() => saved.set(f), [f]);

  const filters = useCallback((): LeadFilters => ({
    search, type: f.type, status: f.status, range: f.range, showSuspect,
    person: person ? { phone: person.phone, email: person.email } : null,
  }), [search, f.type, f.status, f.range, showSuspect, person]);

  const load = useCallback(async (page: number) => {
    const my = ++seq.current;
    try {
      if (f.view === 'people' && !person) {
        const r = await api.people(filters(), page);
        if (my !== seq.current) return;
        setPeople((prev) => (page === 0 ? r.rows : [...prev, ...r.rows]));
        setTotal(r.total); setMore(r.hasMore);
      } else {
        const r = await api.enquiries(filters(), page);
        if (my !== seq.current) return;
        setEnqs((prev) => (page === 0 ? r.rows : [...prev, ...r.rows]));
        setTotal(r.total); setMore(r.hasMore);
      }
      setState('ready');
    } catch (e) {
      if (my !== seq.current) return;
      setErr(errText(e));
      setState('error');
    }
  }, [api, f.view, person, filters]);
  useEffect(() => { api.suspectCount().then(setSuspects).catch(() => {}); }, [api, state]);
  useEffect(() => { setState((s) => (s === 'ready' ? s : 'loading')); void load(0); }, [load]);

  const showingPeople = f.view === 'people' && !person;
  const shown = showingPeople ? people.length : enqs.length;

  async function loadMore() {
    setBusyMore(true);
    await load(Math.ceil(shown / 50));
    setBusyMore(false);
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const all = await api.exportPeople({ ...filters(), person: null });
      if (!all.length) { toast('Nothing to export for this filter.'); return; }
      downloadCsv(all, csvName());
      toast(`Downloaded ${plural(all.length, 'person', 'people')}. The file has personal details: keep it private.`);
    } catch (e) {
      toast(errText(e), 'error');
    } finally { setExporting(false); }
  }

  async function markContacted(r: LeadRow) {
    try {
      await api.update(r.id, { status: 'contacted', admin_note: r.admin_note });
      setEnqs((list) => list.map((x) => (x.id === r.id ? { ...x, status: 'contacted' } : x)));
      toast('Marked as contacted.');
    } catch (e) { toast(errText(e), 'error'); }
  }

  const filtered = !!(f.search || f.type || f.status || f.range !== 'all');
  const clear = () => setF({ ...f, search: '', type: '', status: '', range: 'all' });
  const openPerson = (p: PersonRow) => { setPerson(p); setState('loading'); };
  const set = <K extends keyof Saved>(k: K, v: Saved[K]) => { setState('loading'); setF({ ...f, [k]: v }); };

  const noun = showingPeople ? ['person', 'people'] as const : ['enquiry', 'enquiries'] as const;

  return (
    <>
      <PageHead
        title="Leads"
        actions={<button type="button" class="a-btn is-sm" disabled={exporting || state !== 'ready'} onClick={exportCsv}>{exporting ? 'Preparing…' : 'Download CSV'}</button>}
      />

      <section class="ld-filters" aria-label="Search and filter">
        <Segmented<View> label="View" value={f.view} options={[{ value: 'people', label: 'People' }, { value: 'enquiries', label: 'Enquiries' }]} onChange={(v) => { setPerson(null); setState('loading'); setF({ ...f, view: v }); }} />
        <div class="ld-search">
          <Icon name="search" size={18} />
          <label class="sr-only" for="ld-q">Search name, phone, email or product</label>
          <input id="ld-q" type="search" enterKeyHint="search" placeholder="Name, phone, email or product" autoComplete="off" value={f.search} onInput={(e) => set('search', (e.target as HTMLInputElement).value)} />
          {f.search && <button type="button" class="a-iconbtn is-sm" aria-label="Clear search" onClick={() => set('search', '')}><Icon name="close" size={16} /></button>}
        </div>
        <div class="ld-row2">
          <div class="a-select-wrap">
            <label class="sr-only" for="ld-t">Type</label>
            <select id="ld-t" value={f.type} onChange={(e) => set('type', (e.target as HTMLSelectElement).value as EnquiryType | '')}>
              <option value="">All types</option>
              {TYPES.map((t) => <option value={t}>{TYPE_LABEL[t]}</option>)}
            </select>
            <Icon name="chevron" size={16} />
          </div>
          <div class="a-select-wrap">
            <label class="sr-only" for="ld-s">Status</label>
            <select id="ld-s" value={f.status} onChange={(e) => set('status', (e.target as HTMLSelectElement).value as EnquiryStatus | '')}>
              <option value="">Any status</option>
              {STATUSES.map((v) => <option value={v}>{STATUS_LABEL[v]}</option>)}
            </select>
            <Icon name="chevron" size={16} />
          </div>
        </div>
        <div class="ld-pills" role="group" aria-label="When">
          {RANGES.map((v) => (
            <button type="button" aria-pressed={f.range === v} class={f.range === v ? 'is-on' : ''} onClick={() => set('range', v)}>{RANGE_LABEL[v]}</button>
          ))}
        </div>
        <div class="ld-count" aria-live="polite">
          {state === 'ready' ? (filtered || person ? `${total} ${total === 1 ? noun[0] : noun[1]} found` : plural(total, noun[0], noun[1])) : ' '}
        </div>
        {(suspects > 0 || showSuspect) && (
          <label class="ld-suspect">
            <input type="checkbox" checked={showSuspect} onChange={(e) => setShowSuspect((e.target as HTMLInputElement).checked)} />
            <span>Show suspected spam ({suspects})</span>
          </label>
        )}
        {person && (
          <div class="ld-chip">
            <span>Showing <strong>{person.name || (person.phone ? showPhone(person.phone) : person.email)}</strong></span>
            <button type="button" class="a-textbtn" onClick={() => { setPerson(null); setState('loading'); }}>Show everyone</button>
          </div>
        )}
      </section>

      {state === 'loading' && <Spinner />}
      {state === 'error' && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: () => { setState('loading'); void load(0); } }}>{err}</Notice></div>}

      {state === 'ready' && shown === 0 && (
        <div class="a-empty">
          {filtered || person ? (
            <>
              <p>No leads match.</p>
              <button type="button" class="a-btn" onClick={() => { setPerson(null); clear(); }}>Clear search and filters</button>
            </>
          ) : (
            <p>No leads yet. They appear here when a customer taps Get price on WhatsApp and leaves a number or email, or sends the request, jump start or workshop form.</p>
          )}
        </div>
      )}

      {state === 'ready' && showingPeople && people.length > 0 && (
        <ul class="ld-list" role="list">
          {people.map((p) => <PersonItem key={p.person_key} p={p} onOpen={() => openPerson(p)} />)}
        </ul>
      )}
      {state === 'ready' && !showingPeople && enqs.length > 0 && (
        <ul class="ld-list" role="list">
          {enqs.map((r) => <EnquiryItem key={r.id} r={r} onContacted={() => markContacted(r)} />)}
        </ul>
      )}

      {state === 'ready' && more && (
        <div class="a-pad ld-more"><button type="button" class="a-btn" disabled={busyMore} onClick={loadMore}>{busyMore ? 'Loading…' : 'Show more'}</button></div>
      )}
    </>
  );
}

function PersonItem({ p, onOpen }: { p: PersonRow; onOpen: () => void }) {
  return (
    <li class="ld-item">
      <button type="button" class="ld-main" onClick={onOpen} aria-label={`Show the enquiries of ${p.name || p.phone || p.email}`}>
        <span class="ld-top">
          <span class="ld-badges">
            <span class="a-badge">{plural(p.enquiry_count, 'enquiry', 'enquiries')}</span>
            {p.new_count > 0 && <span class="a-badge is-enq-new">{p.new_count} new</span>}
          </span>
          <span class="ld-date">{timeAgo(p.last_seen)}</span>
        </span>
        <span class="ld-name">{p.name || <span class="ld-noname">No name</span>}</span>
        <Contact phone={p.phone} email={p.email} />
        {p.last_asked && <span class="ld-ask"><span class="ld-ask-l">{TYPE_LABEL[p.last_type]}:</span> {p.last_asked}</span>}
      </button>
      <Reach phone={p.phone} email={p.email} name={p.name} />
    </li>
  );
}

function EnquiryItem({ r, onContacted }: { r: LeadRow; onContacted: () => void }) {
  const t = ist(r.created_at);
  const car = carOf(r);
  const asked = askedOf(r);
  return (
    <li class="ld-item">
      <a class="ld-main" href={`#/leads/${r.id}`}>
        <span class="ld-top">
          <span class="ld-badges"><span class="a-badge">{TYPE_LABEL[r.type]}</span><StatusBadge s={r.status} /></span>
          <span class="ld-date">{t.day} · {t.time}</span>
        </span>
        <span class="ld-name">{r.name || <span class="ld-noname">No name</span>}</span>
        <Contact phone={r.phone} email={r.email} />
        {asked && <span class="ld-ask">{asked}</span>}
        {car && <span class="ld-car">{car}</span>}
        {r.photo_count > 0 && <span class="ld-car">{plural(r.photo_count, 'photo')}</span>}
      </a>
      <div class="ld-foot">
        <Reach phone={r.phone} email={r.email} name={r.name} />
        {r.status === 'new' && <button type="button" class="ld-act ld-mark" onClick={onContacted}><Icon name="check" size={16} />Mark contacted</button>}
      </div>
    </li>
  );
}

/* ================================================================== detail */
export function LeadDetail({ id }: { id: string }) {
  const { toast, confirm, go } = useAdmin();
  const api = leadsApi();
  const [e, setE] = useState<LeadRow | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [status, setStatus] = useState<EnquiryStatus>('new');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState('');
  const [urls, setUrls] = useState<(string | null)[] | null>(null);
  const [big, setBig] = useState<number | null>(null);
  useTitle(e?.name || 'Lead');

  const load = useCallback(async () => {
    setState('loading');
    try {
      const r = await api.get(id);
      setE(r); setStatus(r.status); setNote(r.admin_note ?? ''); setState('ready');
      if (r.photo_paths.length) api.photoUrls(r.photo_paths).then(setUrls, () => setUrls(r.photo_paths.map(() => null)));
    } catch (x) { setErr(errText(x)); setState('error'); }
  }, [api, id]);
  useEffect(() => { void load(); }, [load]);

  const over = note.length > 1000;
  const dirty = !!e && (status !== e.status || note.trim() !== (e.admin_note ?? ''));

  async function save() {
    if (!e || over) return;
    setSaving(true); setSaveErr('');
    try {
      const admin_note = note.trim() || null;
      await api.update(e.id, { status, admin_note });
      setE({ ...e, status, admin_note });
      toast('Saved.');
    } catch (x) { setSaveErr(errText(x)); }
    finally { setSaving(false); }
  }

  async function remove() {
    if (!e) return;
    const ok = await confirm({ title: 'Delete this lead?', body: 'It disappears from the list and the customer list, and its photos are deleted. This cannot be undone.', ok: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api.remove(e.id, e.photo_paths);
      toast('Lead deleted.');
      go('#/leads');
    } catch (x) { toast(errText(x), 'error'); }
  }

  const carLine = e ? carOf(e) : '';
  return (
    <>
      <header class="ld-hdr">
        <button type="button" class="a-textbtn ld-back" onClick={() => go('#/leads')}><Icon name="back" size={20} />Leads</button>
        {e && <span class="ld-ref mono">{refOf(e.id)}</span>}
      </header>

      {state === 'loading' && <Spinner />}
      {state === 'error' && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice></div>}

      {state === 'ready' && e && (
        <div class="ld-detail">
          <div class="ld-top">
            <span class="ld-badges"><span class="a-badge">{TYPE_LABEL[e.type]}</span><StatusBadge s={e.status} /></span>
            <span class="ld-date">{ist(e.created_at).day} · {ist(e.created_at).time}</span>
          </div>
          <h2 class="ld-dname">{e.name || <span class="ld-noname">No name</span>}</h2>
          <Reach phone={e.phone} email={e.email} name={e.name} />

          <dl class="ld-dl">
            {e.phone && <><dt>Mobile</dt><dd class="mono">{showPhone(e.phone)}</dd></>}
            {e.email && <><dt>Email</dt><dd class="ld-wrap">{e.email}</dd></>}
            {e.product_name && (
              <><dt>Asked about</dt><dd>{e.product_ref ? <a class="a-link" href={`/part/${e.product_ref}`} target="_blank" rel="noopener">{e.product_name}</a> : e.product_name}</dd></>
            )}
            {carLine && <><dt>Car</dt><dd>{carLine}</dd></>}
            {e.message && <><dt>Message</dt><dd class="ld-pre">{e.message}</dd></>}
            {e.location_text && <><dt>Place</dt><dd class="ld-pre">{e.location_text}</dd></>}
            {e.location_url && <><dt>Location</dt><dd><a class="a-link" href={e.location_url} target="_blank" rel="noopener noreferrer">Open in Maps</a></dd></>}
            {e.battery_details && <><dt>Battery</dt><dd>{e.battery_details}</dd></>}
            <dt>Sent from</dt><dd><span class="mono">{e.page_path}</span></dd>
          </dl>

          {e.photo_paths.length > 0 && (
            <section aria-label="Customer photos" class="ld-photos-s">
              <h3 class="a-h2 ld-h">Photos ({e.photo_count})</h3>
              <div class="ld-photos">
                {e.photo_paths.map((_, i) => {
                  const u = urls?.[i];
                  return u ? (
                    <button type="button" class="ld-photo" onClick={() => setBig(i)} aria-label={`Enlarge photo ${i + 1}`}><img src={u} alt={`Customer photo ${i + 1}`} loading="lazy" decoding="async" /></button>
                  ) : (
                    <div class="ld-photo ld-photo-wait">{urls ? 'Not available' : 'Loading…'}</div>
                  );
                })}
              </div>
              <p class="a-hint">Photos are deleted on {ist(e.photos_expire_at).day}.</p>
            </section>
          )}

          <section class="ld-follow" aria-label="Follow-up">
            <h3 class="a-h2 ld-h">Follow-up</h3>
            <Segmented<EnquiryStatus> label="Status" value={status} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} onChange={setStatus} />
            <Field label="Note (only the shop sees it)" id="ld-note" error={over ? 'The note can be 1000 characters at most.' : null} right={<span class={'a-count-s' + (over ? ' is-over' : '')}>{note.length} / 1000</span>}>
              <textarea id="ld-note" rows={3} value={note} onInput={(ev) => setNote((ev.target as HTMLTextAreaElement).value)} aria-invalid={over} />
            </Field>
            <button type="button" class="a-btn is-danger" onClick={remove}>Delete this lead</button>
          </section>
        </div>
      )}

      {state === 'ready' && e && (
        <div class="a-savebar">
          {saveErr && <div class="a-savebar-err" role="alert"><span>{saveErr}</span></div>}
          <div class="a-savebar-btns no-delete"><button type="button" class="a-btn is-primary is-big" disabled={saving || !dirty || over} onClick={save}>{saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}</button></div>
        </div>
      )}

      {big !== null && urls?.[big] && (
        <Lightbox src={urls[big]!} n={big + 1} count={e?.photo_paths.length ?? 1} onClose={() => setBig(null)}
          onStep={(d) => setBig((b) => { const c = e!.photo_paths.length; return b === null ? b : (b + d + c) % c; })} />
      )}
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
  const btn = (label: string, run: () => void, child: ComponentChildren) => <button type="button" class="a-btn is-sm" aria-label={label} onClick={run}>{child}</button>;
  return (
    <div class="ld-lightbox" role="dialog" aria-modal="true" aria-label={`Photo ${n} of ${count}`} onClick={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <img src={src} alt={`Customer photo ${n}`} />
      <div class="ld-lightbox-bar">
        {count > 1 && btn('Previous photo', () => onStep(-1), <Icon name="back" size={18} />)}
        <span>{n} of {count}</span>
        {count > 1 && btn('Next photo', () => onStep(1), <span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}><Icon name="back" size={18} /></span>)}
        <button type="button" class="a-btn is-sm" ref={close} onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

// AppError is re-exported for hosts that want to narrow errors from this module.
export { AppError };
