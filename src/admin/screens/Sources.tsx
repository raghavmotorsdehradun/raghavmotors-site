/** Analytics (#/analytics, also #/sources): WhatsApp taps, call taps and saved leads, by page, button, town and time of day. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import { sourcesApi } from '../data/sources-api';
import {
  KIND_LABEL, PERIODS, WEEKDAYS, WEEKDAYS_SHORT, change, cleanPath, dailyFor, hourLabel, kindOf, namesOf, pageName, summarise, taps,
  type Count, type Days, type RawSources, type Row, type Summary,
} from '../data/sources-lib';
import { Icon, Notice, Segmented, Spinner, plural } from '../ui';
import { store } from '../lib';
import { PageHead, errText, readQuery, useTitle } from './common';
import './extra.css';
import './sources.css';

const saved = store<string>('rm-admin-sources', '30');
const num = (n: number) => n.toLocaleString('en-IN');

function useQueryPage(): string | null {
  const [p, setP] = useState(() => readQuery().get('page'));
  useEffect(() => {
    const on = () => setP(readQuery().get('page'));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return p && p.startsWith('/') ? cleanPath(p) : null;
}

export function SourcesScreen() {
  useTitle('Analytics');
  const { catalogue } = useAdmin();
  const api = sourcesApi();
  const [days, setDays] = useState<Days>(() => (['7', '30', '90'].includes(saved.get()) ? (Number(saved.get()) as Days) : 30));
  const [raw, setRaw] = useState<RawSources | null>(null);
  const [err, setErr] = useState('');
  const page = useQueryPage();
  const names = useMemo(() => namesOf(catalogue), [catalogue]);

  useEffect(() => { api.demoSeed?.(catalogue.products.filter((p) => p.status === 'published').slice(0, 8).map((p) => p.slug)); }, [catalogue.products]);

  const load = (force = false) => {
    setErr(''); setRaw(null);
    let live = true;
    api.load(days, force).then((r) => live && setRaw(r), (x) => live && setErr(errText(x)));
    return () => { live = false; };
  };
  useEffect(() => { saved.set(String(days)); return load(); }, [days]);

  const sum = useMemo(() => (raw ? summarise(raw, names) : null), [raw, names]);

  const head = <PageHead title="Analytics" sub="Taps on WhatsApp and Call, not confirmed messages." />;
  if (err) return <div class="sr-screen">{head}<div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: () => load(true) }}>{err}</Notice></div></div>;
  if (!raw || !sum) return <div class="sr-screen">{head}<Spinner /></div>;
  if (page) return <Drill raw={raw} path={page} name={pageName(page, names)} />;

  return (
    <div class="sr-screen">
      {head}
      <div class="sr-bar"><Segmented<string> label="Time" value={String(days)} options={PERIODS} onChange={(v) => setDays(Number(v) as Days)} /></div>
      {raw.tapsCapped && (
        <div class="a-pad"><Notice tone="warn">Showing the latest {num(raw.taps.length)} taps{sum.partial ? `, back to ${new Date(raw.tapsFrom).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}. There are more than this screen can hold.</Notice></div>
      )}
      <Totals s={sum} />
      {sum.allTaps === 0 && sum.totals.cur.leads === 0
        ? <p class="a-hint a-pad sr-empty">No taps or leads in these {days} days yet. When visitors tap WhatsApp or Call on the website, they appear here.</p>
        : (
          <>
            <Pages rows={sum.pages} />
            <Towns rows={sum.towns} />
            <Fold title="By button">
              <Bars note="Which button was tapped. Leads are not counted here." rows={sum.buttons.filter((r) => taps(r) > 0)} />
            </Fold>
            <Fold title="By kind of page">
              <Bars note="Which parts of the website get the most taps." rows={sum.kinds} />
            </Fold>
            <Fold title="When people ask"><When s={sum} /></Fold>
          </>
        )}
    </div>
  );
}

/* ---------- totals ---------- */
function Totals({ s }: { s: Summary }) {
  const t = s.totals;
  const tiles: { label: string; n: number; p: number }[] = [
    { label: 'WhatsApp taps', n: t.cur.wa, p: t.prev.wa },
    { label: 'Call taps', n: t.cur.call, p: t.prev.call },
    { label: 'Saved leads', n: t.cur.leads, p: t.prev.leads },
  ];
  return (
    <div class="sr-tiles">
      {tiles.map((x) => {
        const c = change(x.n, x.p);
        return (
          <div class="sr-tile">
            <span class="sr-tile-n">{num(x.n)}</span>
            <span class="sr-tile-l">{x.label}</span>
            {t.prevOk
              ? <span class={'sr-chg is-' + c.dir} title={c.text}><span class="sr-arrow" aria-hidden="true">{c.dir === 'up' ? '↑' : c.dir === 'down' ? '↓' : '='}</span><span>{c.dir === 'same' ? `Same (${x.p})` : `${c.dir === 'up' ? 'Up' : 'Down'} ${Math.abs(x.n - x.p)}`}</span><span class="sr-was">{c.dir === 'same' ? '' : ` from ${num(x.p)}`}</span></span>
              : <span class="sr-chg">No earlier numbers</span>}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- bars ---------- */
function Bar({ r, max }: { r: Count; max: number }) {
  const w = max ? (taps(r) / max) * 100 : 0;
  return (
    <span class="sr-bar-track" aria-hidden="true">
      <span class="sr-seg is-wa" style={{ width: `${max ? (r.wa / max) * 100 : 0}%` }} />
      <span class="sr-seg is-call" style={{ width: `${max ? (r.call / max) * 100 : 0}%` }} />
      {w === 0 && r.leads > 0 && <span class="sr-seg is-lead" style={{ width: '2px' }} />}
    </span>
  );
}
const split = (r: Count) => `${num(r.wa)} WhatsApp · ${num(r.call)} call${r.leads ? ` · ${plural(r.leads, 'lead')}` : ''}`;
const Legend = () => (
  <p class="sr-legend a-hint a-pad"><span class="sr-key is-wa" />WhatsApp taps <span class="sr-key is-call" />Call taps</p>
);

function Pages({ rows }: { rows: Row[] }) {
  const [all, setAll] = useState(false);
  const list = all ? rows : rows.slice(0, 8);
  const max = Math.max(1, ...rows.map(taps));
  return (
    <section class="sr-sec" aria-labelledby="sr-h-pages">
      <h2 class="a-h2" id="sr-h-pages">Top pages</h2>
      <p class="sr-note a-hint a-pad">Pages where people tapped WhatsApp or Call. Tap a page to see it day by day.</p>
      <Legend />
      <ul class="sr-list" role="list">
        {list.map((r) => (
          <li>
            <a class="sr-row is-link" href={`#/analytics?page=${encodeURIComponent(r.key)}`}>
              <span class="sr-name">{r.name}</span>
              <span class="sr-num">{num(taps(r))}</span>
              <Bar r={r} max={max} />
              <span class="sr-sub">{split(r)}</span>
              <Icon name="chevron" size={16} />
            </a>
          </li>
        ))}
      </ul>
      {rows.length > 8 && <div class="a-pad"><button type="button" class="a-btn is-sm" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length} pages`}</button></div>}
    </section>
  );
}

/** A closed-by-default part of the page (native disclosure). */
function Fold({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <details class="sr-fold">
      <summary><h2>{title}</h2><Icon name="chevron" size={18} /></summary>
      {children}
    </details>
  );
}

function Bars({ note, rows }: { note: string; rows: Row[] }) {
  const max = Math.max(1, ...rows.map(taps));
  if (!rows.length) return <p class="a-hint a-pad">No taps in this time.</p>;
  return (
    <>
      <p class="sr-note a-hint a-pad">{note}</p>
      <ul class="sr-list" role="list">
        {rows.map((r) => (
          <li class="sr-row">
            <span class="sr-name">{r.name}</span>
            <span class="sr-num">{num(taps(r))}</span>
            <Bar r={r} max={max} />
            <span class="sr-sub">{split(r)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Towns({ rows }: { rows: Row[] }) {
  const max = Math.max(1, ...rows.map(taps));
  return (
    <section class="sr-sec" aria-labelledby="sr-h-town">
      <h2 class="a-h2" id="sr-h-town">By town</h2>
      <p class="sr-note a-hint a-pad">This counts the taps and leads on each town's own delivery page (for example the Mussoorie page). It is not where the visitor really is.</p>
      {rows.length === 0 ? <p class="a-hint a-pad">No taps on town pages in this time.</p> : (
        <ul class="sr-list" role="list">
          {rows.map((r) => (
            <li>
              <a class="sr-row is-link" href={`#/analytics?page=${encodeURIComponent(r.path ?? '')}`}>
                <span class="sr-name">{r.name}</span>
                <span class="sr-num">{num(taps(r))}</span>
                <Bar r={r} max={max} />
                <span class="sr-sub">{split(r)}</span>
                <Icon name="chevron" size={16} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------- when ---------- */
function When({ s }: { s: Summary }) {
  const maxH = Math.max(1, ...s.hours), maxD = Math.max(1, ...s.weekdays);
  const late = s.allTaps ? Math.round((s.lateTaps / s.allTaps) * 100) : 0;
  return (
    <>
      <p class="sr-note a-hint a-pad">Times are India time.
        {s.busiestHour !== null && s.busiestDay !== null && <> Most taps come around {hourLabel(s.busiestHour)}, and the busiest day is {WEEKDAYS[s.busiestDay]}.</>}
        {s.allTaps > 0 && <> {late}% of taps were after the shop closed (8 pm) or before it opened (10 am).</>}</p>
      <div class="sr-hours" role="img" aria-label={`Taps by hour of day. Busiest: ${s.busiestHour === null ? 'none' : hourLabel(s.busiestHour)}.`}>
        {s.hours.map((n, h) => (
          <span class="sr-hcol" title={`${hourLabel(h)}: ${n}`}>
            <span class={'sr-hbar' + (h >= 10 && h < 20 ? ' is-open' : '')} style={{ height: `${Math.max(n ? 4 : 0, (n / maxH) * 100)}%` }} />
          </span>
        ))}
      </div>
      <div class="sr-haxis" aria-hidden="true"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>12 am</span></div>
      <p class="sr-legend a-hint a-pad"><span class="sr-key is-open" />Shop open (10 am to 8 pm) <span class="sr-key is-shut" />Shop closed</p>
      <p class="sr-sub-h">Taps by day of the week</p>
      <ul class="sr-list sr-days" role="list">
        {s.weekdays.map((n, d) => (
          <li class="sr-drow">
            <span class="sr-dname">{WEEKDAYS_SHORT[d]}</span>
            <span class="sr-bar-track" aria-hidden="true"><span class="sr-seg is-wa" style={{ width: `${(n / maxD) * 100}%` }} /></span>
            <span class="sr-num">{num(n)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ---------- one page, day by day ---------- */
function Drill({ raw, path, name }: { raw: RawSources; path: string; name: string }) {
  const rows = useMemo(() => dailyFor(raw, path), [raw, path]);
  const total = rows.reduce((a, r) => ({ wa: a.wa + r.wa, call: a.call + r.call, leads: a.leads + r.leads }), { wa: 0, call: 0, leads: 0 });
  const max = Math.max(1, ...rows.map((r) => r.wa + r.call));
  const fmt = (k: string) => new Date(k + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const best = rows.reduce((b, r) => (r.wa + r.call > b.wa + b.call ? r : b), rows[0]!);
  return (
    <div class="sr-screen">
      <div class="a-pad"><a class="a-link sr-back" href="#/analytics">Back to all pages</a></div>
      <PageHead title={name} sub={`${KIND_LABEL[kindOf(path)]}. Last ${raw.days} days, India time.`} />
      <div class="sr-tiles">
        <div class="sr-tile"><span class="sr-tile-n">{num(total.wa)}</span><span class="sr-tile-l">WhatsApp taps</span></div>
        <div class="sr-tile"><span class="sr-tile-n">{num(total.call)}</span><span class="sr-tile-l">Call taps</span></div>
        <div class="sr-tile"><span class="sr-tile-n">{num(total.leads)}</span><span class="sr-tile-l">Saved leads</span></div>
      </div>
      {total.wa + total.call + total.leads === 0 ? <p class="a-hint a-pad sr-empty">Nothing on this page in these {raw.days} days.</p> : (
        <>
          <h2 class="a-h2">Taps each day</h2>
          <div class="sr-daily" role="img" aria-label={`Taps each day. Busiest day ${fmt(best.day)} with ${best.wa + best.call}.`}>
            {rows.map((r) => (
              <span class="sr-dcol" title={`${fmt(r.day)}: ${r.wa} WhatsApp, ${r.call} call, ${r.leads} leads`}>
                <span class="sr-dstack" style={{ height: `${((r.wa + r.call) / max) * 100}%` }}>
                  <span class="is-call" style={{ flex: r.call }} /><span class="is-wa" style={{ flex: r.wa }} />
                </span>
              </span>
            ))}
          </div>
          <div class="sr-haxis sr-daxis" aria-hidden="true"><span>{fmt(rows[0]!.day)}</span><span>{fmt(rows[rows.length - 1]!.day)}</span></div>
          <p class="sr-legend a-hint a-pad"><span class="sr-key is-wa" />WhatsApp taps <span class="sr-key is-call" />Call taps</p>
          <h2 class="a-h2">Day by day</h2>
          <ul class="sr-list" role="list">
            {[...rows].reverse().filter((r) => r.wa + r.call + r.leads > 0).slice(0, 31).map((r) => (
              <li class="sr-drow2"><span>{fmt(r.day)}</span><span class="sr-sub">{split(r)}</span></li>
            ))}
          </ul>
          <p class="sr-note a-hint a-pad">The latest days that had taps are listed (up to 31).</p>
        </>
      )}
    </div>
  );
}
