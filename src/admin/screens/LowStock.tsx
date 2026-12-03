import { useMemo, useState } from 'preact/hooks';
import { useAdmin } from '../ctx';
import { isLow, type AdminCatalogue, type AdminProduct } from '../store/types';
import { Icon, Thumb, plural } from '../ui';
import { PageHead, errText, useTitle } from './common';

/** Products at or below their "running low at" number, lowest count first. */
const lowList = (cat: AdminCatalogue): AdminProduct[] =>
  cat.products.filter(isLow).sort((a, b) => (a.qty ?? 0) - (b.qty ?? 0) || a.name.localeCompare(b.name));

export const lowStockCount = (cat: AdminCatalogue): number => cat.products.reduce((n, p) => n + (isLow(p) ? 1 : 0), 0);

export function LowStockScreen() {
  useTitle('Running low');
  const { catalogue: cat, store, reload, toast } = useAdmin();
  const list = useMemo(() => lowList(cat), [cat.products]);
  const counted = useMemo(() => cat.products.reduce((n, p) => n + (p.qty !== null ? 1 : 0), 0), [cat.products]);
  // Counts shown right away, before the reload brings the saved ones.
  const [live, setLive] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<Set<string>>(new Set());

  const mark = (id: string, on: boolean) => setBusy((cur) => { const n = new Set(cur); if (on) n.add(id); else n.delete(id); return n; });

  async function adjust(p: AdminProduct, delta: number) {
    if (busy.has(p.id)) return;
    const now = live[p.id] ?? p.qty ?? 0;
    if (now + delta < 0) return;
    setLive((l) => ({ ...l, [p.id]: now + delta }));
    mark(p.id, true);
    try {
      const qty = await store.inventory.adjust(p.id, delta);
      setLive((l) => ({ ...l, [p.id]: qty }));
      await reload();
    } catch (e) {
      toast(errText(e), 'error');
    } finally {
      setLive((l) => { const { [p.id]: _x, ...rest } = l; return rest; });
      mark(p.id, false);
    }
  }

  async function onOrder(p: AdminProduct) {
    mark(p.id, true);
    try {
      await store.products.setStock([p.id], 'on_order');
      await reload();
      toast(`${p.name} is now shown as available on order.`);
    } catch (e) { toast(errText(e), 'error'); } finally { mark(p.id, false); }
  }

  return (
    <>
      <PageHead title="Running low" sub={list.length ? `${plural(list.length, 'product')} at or below the warning number` : undefined} />
      {list.length === 0 ? (
        <div class="a-empty">
          <p>Nothing is running low. Set a count and a “Running low at” number on a product to track it here.</p>
        </div>
      ) : (
        <ul class="a-rows" role="list">
          {list.map((p) => {
            const qty = live[p.id] ?? p.qty ?? 0;
            const meta = [p.brand, p.partNumber].filter(Boolean).join('  ·  ');
            return (
              <li class="a-lowrow" key={p.id}>
                <a class="a-lowrow-main" href={`#/products/${p.id}`}>
                  <Thumb src={p.thumb} name={p.name} />
                  <span class="a-row-text">
                    <span class="a-row-name">{p.name}</span>
                    {meta && <span class="a-row-meta mono">{meta}</span>}
                    <span class="a-row-tags">
                      {p.shelf && <span class="a-mark">Shelf {p.shelf.replace(/^shelf\s+/i, '')}</span>}
                      <span class="a-mark is-low">Qty {qty} · low at {p.lowAt}</span>
                      {p.stock === 'on_order' && <span class="a-mark">On order</span>}
                    </span>
                  </span>
                </a>
                <div class="a-lowrow-act">
                  <button type="button" class="a-iconbtn is-sq" aria-label={`One less of ${p.name}`} disabled={qty <= 0 || busy.has(p.id)} onClick={() => adjust(p, -1)}><span class="a-glyph" aria-hidden="true">−</span></button>
                  <button type="button" class="a-iconbtn is-sq" aria-label={`One more of ${p.name}`} disabled={busy.has(p.id)} onClick={() => adjust(p, 1)}><Icon name="plus" size={18} /></button>
                  {p.stock !== 'on_order' && <button type="button" class="a-textbtn" disabled={busy.has(p.id)} onClick={() => onOrder(p)}>Mark on order</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div class="a-lowfoot">
        <h2 class="a-h2">Counted products</h2>
        <a class="a-textbtn" href="#/products?stock=counted">{counted ? `See all ${plural(counted, 'counted product')}` : 'No product has a count yet'}</a>
      </div>
    </>
  );
}
