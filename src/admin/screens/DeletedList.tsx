import { useEffect, useState } from 'preact/hooks';
import type { ListRow } from '../data/types';
import { AppError } from '../data/errors';
import { Notice, Spinner, Thumb, useApp } from '../ui';
import { daysAgo } from '../lib';

export function DeletedList() {
  const { data, toast, expired } = useApp();
  const [rows, setRows] = useState<ListRow[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    try {
      setErr('');
      const r = await data.products.list({ search: '', categoryIds: null, visibility: 'all', deleted: true, page: 0 });
      setRows(r.rows);
    } catch (e) {
      if ((e as AppError).kind === 'expired') return expired();
      setErr((e as AppError).message);
    }
  }
  useEffect(() => { load(); }, []);

  async function restore(r: ListRow) {
    setBusy(r.id);
    try {
      await data.products.restore(r.id);
      setRows((rs) => (rs || []).filter((x) => x.id !== r.id));
      toast({ text: `Restored ${r.code} ${r.name}. It is hidden or shown as before. Featured is not turned back on.`, ms: 7000, action: { label: 'Open', run: () => (location.hash = `#/products/${r.id}`) } });
    } catch (e) {
      if ((e as AppError).kind === 'expired') return expired();
      toast({ text: (e as AppError).message, tone: 'error' });
    } finally { setBusy(null); }
  }

  if (err) return <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice></div>;
  if (!rows) return <Spinner />;
  return (
    <>
      <p class="a-intro">Deleted products stay here for 30 days, then they are removed for good.</p>
      {rows.length === 0 ? (
        <div class="a-empty"><p>Nothing deleted.</p></div>
      ) : (
        <ul class="a-rows" role="list">
          {rows.map((r) => {
            const left = Math.max(0, 30 - daysAgo(r.deleted_at!));
            return (
              <li class="a-row" key={r.id}>
                <div class="a-row-main">
                  <Thumb src={r.cover_thumb ? data.photos.url(r.cover_thumb) : null} name={r.name} />
                  <span class="a-row-text">
                    <span class="a-row-name">{r.name}</span>
                    <span class="a-row-meta mono">{r.code}{r.part_number ? ` · ${r.part_number}` : ''}</span>
                    <span class={'a-badge ' + (left <= 5 ? 'is-needs_photo' : 'is-live')}>{left === 0 ? 'Removed soon' : `${left} ${left === 1 ? 'day' : 'days'} left`}</span>
                  </span>
                </div>
                <button type="button" class="a-btn" disabled={busy === r.id} onClick={() => restore(r)} aria-label={`Restore ${r.code} ${r.name}`}>{busy === r.id ? '…' : 'Restore'}</button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
