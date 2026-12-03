/** Most asked: which products customers ask about, and the parts they ask for by request. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import { leadsApi, seedDemo } from '../data/enquiries-api';
import { carOf, ist, type LeadRow, type MostAskedRow } from '../data/enquiries-lib';
import { Notice, Segmented, Spinner, Thumb, plural } from '../ui';
import { store } from '../lib';
import { PageHead, errText, useTitle } from './common';
import './extra.css';

type Span = '30' | '90' | 'all';
const SPANS: { value: Span; label: string }[] = [{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'all', label: 'All' }];
const saved = store<Span>('rm-admin-asked', '30');

export const sinceOfSpan = (s: Span) => (s === 'all' ? '1970-01-01T00:00:00.000Z' : new Date(Date.now() - Number(s) * 86_400_000).toISOString());

/** A short product name from a customer's message: the first sentence, 80 characters at most. */
export function shortName(msg: string): string {
  const flat = msg.replace(/\s+/g, ' ').trim();
  const first = flat.split(/[.!?]\s|\n/)[0] ?? flat;
  const s = first.length >= 8 ? first : flat;
  const cut = s.length <= 80 ? s : s.slice(0, 80).replace(/\s+\S*$/, '');
  return cut.replace(/[.\s]+$/, '');
}

const day = (iso: string) => ist(iso).day;

export function AskedScreen() {
  useTitle('Most asked');
  const { catalogue, go } = useAdmin();
  const api = leadsApi();
  const [span, setSpan] = useState<Span>(() => saved.get());
  const [asked, setAsked] = useState<MostAskedRow[] | null>(null);
  const [reqs, setReqs] = useState<LeadRow[] | null>(null);
  const [err, setErr] = useState('');
  const bySlug = useMemo(() => new Map(catalogue.products.map((p) => [p.slug, p])), [catalogue.products]);

  useEffect(() => { seedDemo(catalogue.products); }, [catalogue.products]);
  const load = () => {
    setErr(''); setAsked(null); setReqs(null);
    const since = sinceOfSpan(span);
    Promise.all([api.mostAsked(since), api.partRequests(since)]).then(([a, r]) => { setAsked(a); setReqs(r); }, (x) => setErr(errText(x)));
  };
  useEffect(() => { saved.set(span); load(); }, [span, catalogue.products.length]);

  function addAsProduct(r: LeadRow) {
    const msg = r.message ?? '';
    try { sessionStorage.setItem('rm-admin-prefill', JSON.stringify({ name: shortName(msg), note: msg })); } catch { /* private mode */ }
    go('#/products/new');
  }

  return (
    <div class="as-screen">
      <PageHead title="Most asked" sub="What customers ask about, so you know what to keep photographed and in the catalogue." />
      <div class="as-bar"><Segmented<Span> label="Time" value={span} options={SPANS} onChange={setSpan} /></div>
      {err && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice></div>}
      {!err && (!asked || !reqs) && <Spinner />}

      {asked && reqs && (
        <>
          <section class="as-sec" aria-labelledby="as-h1">
            <h2 class="a-h2" id="as-h1">Products customers asked about</h2>
            {asked.length === 0 ? <p class="a-hint a-pad">No product enquiries in this time.</p> : (
              <ul class="as-list" role="list">
                {asked.map((a) => {
                  const p = bySlug.get(a.product_ref);
                  const name = p?.name ?? a.product_name ?? a.product_ref;
                  const inner = (
                    <>
                      <span class="as-name">{name}</span>
                      <span class="as-meta">
                        <span class="as-n">{plural(a.asks, 'ask')} · {plural(a.people, 'person', 'people')}</span>
                        {p && !p.thumb && <span class="a-mark is-warn">No photo</span>}
                        {!p && <span class="a-mark">Not in the catalogue</span>}
                      </span>
                    </>
                  );
                  return (
                    <li class="as-row">
                      {p ? <Thumb src={p.thumb} name={name} size={56} /> : <Thumb src={null} name={name} size={56} />}
                      {p ? <a class="as-main" href={`#/products/${p.id}`}>{inner}</a> : <span class="as-main">{inner}</span>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section class="as-sec" aria-labelledby="as-h2">
            <h2 class="a-h2" id="as-h2">Parts asked for by request</h2>
            {reqs.length === 0 ? <p class="a-hint a-pad">No part requests in this time.</p> : (
              <ul class="as-list" role="list">
                {reqs.map((r) => {
                  const car = carOf(r);
                  return (
                    <li class="as-req">
                      <a class="as-msg" href={`#/leads/${r.id}`}>{r.message || 'No message'}</a>
                      <div class="as-req-foot">
                        <span class="as-meta">{[car, day(r.created_at)].filter(Boolean).join(' · ')}</span>
                        <button type="button" class="a-btn is-sm" disabled={!r.message} onClick={() => addAsProduct(r)}>Add as product</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
