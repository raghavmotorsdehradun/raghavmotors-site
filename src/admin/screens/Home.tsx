import type { ComponentType } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { AdminCatalogue } from '../store/types';
import { useAdmin } from '../ctx';
import type { HistoryRow } from '../store/types';
import { Icon, Spinner } from '../ui';
import { greeting, timeAgo, todayLine } from '../lib';
import { PageHead, useTitle } from './common';

type Mod = Record<string, unknown>;
const lowMods = import.meta.glob('./LowStock.tsx') as Record<string, () => Promise<Mod>>;
const queueMods = import.meta.glob('./PhotoQueue.tsx') as Record<string, () => Promise<Mod>>;
const followMods = import.meta.glob('./followups.tsx') as Record<string, () => Promise<Mod>>;
function useMod(mods: Record<string, () => Promise<Mod>>): Mod | null {
  const [m, setM] = useState<Mod | null>(null);
  useEffect(() => { Object.values(mods)[0]?.().then(setM, () => {}); }, []);
  return m;
}

export function Home({ newLeads }: { newLeads: number | null }) {
  useTitle('Home');
  const { catalogue: cat, store } = useAdmin();
  const [recent, setRecent] = useState<HistoryRow[] | null>(null);

  useEffect(() => {
    let live = true;
    store.history.list(0).then((r) => live && setRecent(r.rows.slice(0, 8)), () => live && setRecent([]));
    return () => { live = false; };
  }, [store, cat]);

  const n = useMemo(() => {
    const c = { published: 0, hidden: 0, discontinued: 0, noPhoto: 0 };
    for (const p of cat.products) { c[p.status]++; if (!p.thumb) c.noPhoto++; }
    return c;
  }, [cat.products]);
  const lowMod = useMod(lowMods);
  const queueMod = useMod(queueMods);
  const followMod = useMod(followMods);
  const low = useMemo(() => (lowMod?.lowStockCount as ((c: AdminCatalogue) => number) | undefined)?.(cat) ?? null, [lowMod, cat]);
  const queue = useMemo(() => (queueMod?.photoQueueCount as ((c: AdminCatalogue) => number) | undefined)?.(cat) ?? null, [queueMod, cat]);
  const FollowUps = followMod?.FollowUpsCard as ComponentType | undefined;
  const known = useMemo(() => new Set(cat.products.map((p) => p.id)), [cat.products]);

  const tiles: { n: number | string; label: string; href: string; tone?: string }[] = [
    { n: n.published, label: 'Live on the website', href: '#/products?status=published' },
    { n: n.hidden, label: 'Hidden', href: '#/products?status=hidden' },
    { n: n.discontinued, label: 'Discontinued', href: '#/products?status=discontinued' },
    { n: n.noPhoto, label: 'No photo', href: '#/products?photo=none' },
  ];
  if (newLeads !== null) tiles.push({ n: newLeads, label: 'New leads', href: '#/leads', tone: newLeads > 0 ? 'is-hot' : '' });
  if (low !== null) tiles.push({ n: low, label: 'Running low', href: '#/low', tone: low > 0 ? 'is-hot' : '' });

  return (
    <>
      <PageHead title={greeting()} sub={todayLine()} />
      <div class="a-tiles" style={{ '--n': tiles.length }}>
        {tiles.map((t) => (
          <a class={'a-tile ' + (t.tone ?? '')} href={t.href}>
            <span class="a-tile-n">{typeof t.n === 'number' ? t.n.toLocaleString('en-IN') : t.n}</span>
            <span class="a-tile-l">{t.label}</span>
          </a>
        ))}
      </div>
      <div class="a-actions">
        <a class="a-btn is-primary is-big" href="#/products/new"><Icon name="plus" size={20} />Add product</a>
        <a class="a-btn is-big" href="#/reviews"><Icon name="edit" size={20} />Update review counts</a>
        {queue ? <a class="a-btn is-big" href="#/photos"><Icon name="camera" size={20} />Add photos ({queue.toLocaleString('en-IN')} to go)</a> : null}
        <a class="a-btn is-big" href="#/bestsellers"><Icon name="star" size={20} />Edit bestsellers</a>
        <a class="a-btn is-big" href="#/asked"><Icon name="trend" size={20} />Most asked</a>
        <a class="a-btn is-big" href="#/sources"><Icon name="pin" size={20} />Where enquiries come from</a>
      </div>

      {FollowUps && <FollowUps />}

      <section class="a-section" aria-labelledby="recent-h">
        <h2 class="a-h2" id="recent-h">Recent changes</h2>
        {recent === null ? <Spinner /> : recent.length === 0 ? (
          <p class="a-hint a-pad">Nothing changed yet. Changes you make appear here.</p>
        ) : (
          <ul class="a-hist" role="list">
            {recent.map((r) => <HistoryItem row={r} linkable={known.has(r.entityId)} />)}
          </ul>
        )}
        <div class="a-pad"><a class="a-link" href="#/history">See all changes</a></div>
      </section>
    </>
  );
}

export function HistoryItem({ row, linkable }: { row: HistoryRow; linkable: boolean }) {
  const inner = (
    <>
      <span class="a-hist-act">{row.action}</span>
      <span class="a-hist-label">{row.label}</span>
      <span class="a-hist-when">{timeAgo(row.at)}{row.by ? ` · ${row.by.split('@')[0]}` : ''}</span>
    </>
  );
  return (
    <li class="a-hist-row">
      {row.entity === 'product' && linkable ? <a href={`#/products/${row.entityId}`}>{inner}<Icon name="chevron" size={16} /></a> : <div>{inner}</div>}
    </li>
  );
}
