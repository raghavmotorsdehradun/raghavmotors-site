import { Field, Ic } from './controls';
import { formatMoney, parseMoney, type Draft } from './model';

interface Props { d: Draft; set: (p: Partial<Draft>) => void }

/** Private shop stock: shelf, count, "running low at". Saved with the product, never on the website. */
export function ShopStock({ d, set }: Props) {
  const num = (t: string) => { const v = parseInt(t.trim(), 10); return Number.isFinite(v) && v >= 0 ? v : null; };
  const step = (delta: number) => set({ qty: String(Math.max(0, (num(d.qty) ?? 0) + delta)) });
  const digits = (t: string) => t.replace(/[^0-9]/g, '').slice(0, 6);
  return (
    <div class="pe-stack">
      <Field label="Shelf" id="pe-shelf">
        <input id="pe-shelf" type="text" maxLength={40} value={d.shelf} autocomplete="off" autocapitalize="characters" enterkeyhint="next" placeholder="For example Rack B3" onInput={(e) => set({ shelf: (e.target as HTMLInputElement).value })} />
      </Field>
      <Field label="Count in the shop" id="pe-qty" hint="Leave empty if you do not count this part.">
        <div class="pe-stepper">
          <button type="button" class="pe-btn" aria-label="One less" disabled={num(d.qty) === null || num(d.qty) === 0} onClick={() => step(-1)}>−</button>
          <input id="pe-qty" type="text" inputMode="numeric" pattern="[0-9]*" value={d.qty} autocomplete="off" enterkeyhint="next" onInput={(e) => set({ qty: digits((e.target as HTMLInputElement).value) })} />
          <button type="button" class="pe-btn" aria-label="One more" onClick={() => step(1)}><Ic n="plus" size={18} /></button>
        </div>
      </Field>
      <Field label="Running low at" id="pe-low" hint="You are warned when the count is this number or less. Leave empty for no warning.">
        <input id="pe-low" type="text" inputMode="numeric" pattern="[0-9]*" value={d.lowAt} autocomplete="off" enterkeyhint="done" onInput={(e) => set({ lowAt: digits((e.target as HTMLInputElement).value) })} />
      </Field>
      <div class="pe-grid2">
        <Field label="Cost price" id="pe-cost" hint="What the shop pays. Only you see this.">
          <Money id="pe-cost" value={d.costPrice} onChange={(v) => set({ costPrice: v })} />
        </Field>
        <Field label="Selling price" id="pe-sell" hint="Only the admin sees prices and counts.">
          <Money id="pe-sell" value={d.sellPrice} onChange={(v) => set({ sellPrice: v })} />
        </Field>
      </div>
    </div>
  );
}

/** Rupee amount: typed freely, tidied to Indian grouping when the field is left. */
function Money({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div class="pe-money">
      <span aria-hidden="true">₹</span>
      <input id={id} type="text" inputMode="decimal" value={value} autocomplete="off" enterkeyhint="next" placeholder="Not set"
        onInput={(e) => onChange((e.target as HTMLInputElement).value.replace(/[^0-9.,]/g, '').slice(0, 14))}
        onBlur={() => { const n = parseMoney(value); onChange(n === null ? '' : formatMoney(n)); }} />
    </div>
  );
}
