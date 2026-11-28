import { useEffect, useState } from 'preact/hooks';
import type { TapStat } from '../data/types';
import { AppError } from '../data/errors';
import { Notice, Spinner, plural, useApp } from '../ui';
import { timeAgo } from '../lib';

const DAYS = [7, 30, 90] as const;
const LIMIT_MB = 1000;

export function StatsScreen() {
  const { data, expired } = useApp();
  const [days, setDays] = useState<number>(30);
  const [rows, setRows] = useState<TapStat[] | null>(null);
  const [bytes, setBytes] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [storeErr, setStoreErr] = useState('');

  async function load() {
    setErr('');
    setRows(null);
    try { setRows(await data.stats.taps(days)); } catch (e) { if ((e as AppError).kind === 'expired') return expired(); setErr((e as AppError).message); }
  }
  useEffect(() => { load(); }, [days]);
  useEffect(() => { data.stats.storageBytes().then(setBytes).catch((e) => setStoreErr((e as AppError).message)); }, []);

  const wa = (rows || []).reduce((n, r) => n + r.whatsapp_taps, 0);
  const calls = (rows || []).reduce((n, r) => n + r.call_taps, 0);
  const mb = bytes === null ? null : bytes / 1_000_000;
  const pct = mb === null ? 0 : Math.min(100, (mb / LIMIT_MB) * 100);
  const warn = pct >= 80;

  return (
    <div class="a-stats">
      <section class="a-meter-wrap" aria-labelledby="st-h">
        <h2 class="a-h" id="st-h">Photo storage</h2>
        {storeErr ? <Notice tone="error">{storeErr}</Notice> : mb === null ? <Spinner /> : (
          <>
            <div class="a-meter-line">Storage used: <strong>{mb < 10 ? mb.toFixed(1) : Math.round(mb).toLocaleString('en-IN')} MB</strong> of 1,000 MB</div>
            <div class={'a-meter' + (warn ? ' is-warn' : '')} role="meter" aria-valuemin={0} aria-valuemax={LIMIT_MB} aria-valuenow={Math.round(mb)} aria-label="Photo storage used"><span style={{ width: Math.max(pct, 0.5) + '%' }} /></div>
            {warn && <Notice tone="warn">Photo storage is {Math.round(pct)}% full. Delete photos of parts you no longer sell, or tell Raghav before it runs out.</Notice>}
          </>
        )}
      </section>

      <section aria-labelledby="tp-h">
        <div class="a-stats-head">
          <h2 class="a-h" id="tp-h">Taps on Ask on WhatsApp and Call</h2>
          <div class="a-pills" role="group" aria-label="Period">
            {DAYS.map((d) => <button type="button" aria-pressed={days === d} class={days === d ? 'is-on' : ''} onClick={() => setDays(d)}>{d} days</button>)}
          </div>
        </div>
        {err && <Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice>}
        {!rows && !err && <Spinner />}
        {rows && (
          <>
            <div class="a-totals">
              <div><span class="a-big">{wa}</span><span>WhatsApp taps</span></div>
              <div><span class="a-big">{calls}</span><span>Call taps</span></div>
            </div>
            {rows.length === 0 ? (
              <div class="a-empty"><p>No taps in the last {days} days yet.</p></div>
            ) : (
              <table class="a-table">
                <caption class="sr-only">Taps per product, last {days} days</caption>
                <thead><tr><th scope="col">Part</th><th scope="col" class="num">WhatsApp</th><th scope="col" class="num">Call</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr>
                      <th scope="row">
                        {r.product_id ? <><span class="a-row-name">{r.product_name}</span><span class="mono a-row-meta">{r.product_code}</span></> : <span class="a-row-name">Other pages and removed products</span>}
                        <span class="a-sub">Last tap {timeAgo(r.last_tap)}</span>
                      </th>
                      <td class="num">{r.whatsapp_taps}</td>
                      <td class="num">{r.call_taps}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p class="a-hint">{plural(wa + calls, 'tap')} in the last {days} days.</p>
          </>
        )}
      </section>
    </div>
  );
}
