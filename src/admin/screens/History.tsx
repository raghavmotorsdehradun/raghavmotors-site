import { useEffect, useMemo, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import type { HistoryRow } from '../store/types';
import { Notice, Spinner } from '../ui';
import { PageHead, errText, useTitle } from './common';
import { HistoryItem } from './Home';

export function HistoryScreen() {
  useTitle('History');
  const { store, catalogue } = useAdmin();
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [err, setErr] = useState('');
  const known = useMemo(() => new Set(catalogue.products.map((p) => p.id)), [catalogue.products]);

  async function load(p: number) {
    setState('loading');
    try {
      const r = await store.history.list(p);
      setRows((cur) => (p === 0 ? r.rows : [...cur, ...r.rows]));
      setMore(r.hasMore);
      setPage(p);
      setState('ok');
    } catch (e) { setErr(errText(e)); setState('error'); }
  }
  useEffect(() => { load(0); }, []);

  return (
    <>
      <PageHead title="History" sub="Newest first. Tap a product to open it." />
      {state === 'error' && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: () => load(page) }}>{err}</Notice></div>}
      {state === 'loading' && rows.length === 0 && <Spinner />}
      {state === 'ok' && rows.length === 0 && <p class="a-empty">No changes yet.</p>}
      <ul class="a-hist" role="list">{rows.map((r) => <HistoryItem key={r.id} row={r} linkable={known.has(r.entityId)} />)}</ul>
      {more && <div class="a-more"><button type="button" class="a-btn" disabled={state === 'loading'} onClick={() => load(page + 1)}>{state === 'loading' ? 'Loading…' : 'Show older changes'}</button></div>}
    </>
  );
}
