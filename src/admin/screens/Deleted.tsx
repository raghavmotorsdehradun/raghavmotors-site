import { useEffect, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import { Notice, Spinner } from '../ui';
import { daysAgo } from '../lib';
import { PageHead, errText, useTitle } from './common';
import { BIN_DAYS } from '../store/core';

export function DeletedScreen() {
  useTitle('Recently deleted');
  const { store, reload, toast } = useAdmin();
  const [rows, setRows] = useState<{ id: string; name: string; deletedAt: string }[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    try { setErr(''); setRows(await store.products.listDeleted()); }
    catch (e) { setErr(errText(e)); setRows([]); }
  }
  useEffect(() => { load(); }, []);

  async function restore(id: string, name: string) {
    setBusy(id);
    try {
      await store.products.restore(id);
      await reload();
      toast(`${name} is back.`);
      await load();
    } catch (e) { toast(errText(e), 'error'); }
    finally { setBusy(null); }
  }

  return (
    <>
      <PageHead title="Recently deleted" sub={`Products you added and then deleted stay here for ${BIN_DAYS} days.`} />
      {err && <div class="a-pad"><Notice tone="error" action={{ label: 'Retry', run: load }}>{err}</Notice></div>}
      {rows === null ? <Spinner /> : rows.length === 0 ? (
        <p class="a-empty">Nothing here. Deleted products appear here for {BIN_DAYS} days.</p>
      ) : (
        <ul class="a-rows" role="list">
          {rows.map((r) => {
            const left = Math.max(0, BIN_DAYS - daysAgo(r.deletedAt));
            return (
              <li class="a-prow">
                <div class="a-row-main">
                  <span class="a-row-text">
                    <span class="a-row-name">{r.name}</span>
                    <span class="a-row-meta">{left === 0 ? 'Removed today' : `${left} ${left === 1 ? 'day' : 'days'} left`}</span>
                  </span>
                </div>
                <button type="button" class="a-btn is-sm" disabled={busy === r.id} onClick={() => restore(r.id, r.name)}>{busy === r.id ? 'Restoring…' : 'Restore'}</button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
