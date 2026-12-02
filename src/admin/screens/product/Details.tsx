import { useEffect, useMemo, useState } from 'preact/hooks';
import type { AdminCatalogue } from '../../store/types';
import { Ic, MoveButtons, moveItem } from './controls';
import { keyForLabel, labelOf, uid, type Draft, type SpecUi } from './model';

interface Props { d: Draft; set: (p: Partial<Draft>) => void; catalogue: AdminCatalogue }

export function Details({ d, set, catalogue }: Props) {
  const [focus, setFocus] = useState<string | null>(null);
  const allKeys = useMemo(() => [...new Set(Object.values(catalogue.specKeys).flatMap((l) => l.map(([k]) => k)))], [catalogue.specKeys]);
  const suggested = (catalogue.specKeys[d.categoryId] ?? []).map(([k]) => k);
  const used = new Set(d.specs.map((s) => s.key.toLowerCase()));
  const chips = suggested.filter((k) => !used.has(k.toLowerCase())).slice(0, 12);
  const valuesFor = (key: string): string[] => {
    const sv = (catalogue as AdminCatalogue & { specValues?: Record<string, Record<string, string[]>> }).specValues;
    return (sv?.[d.categoryId]?.[key] ?? []).slice(0, 6);
  };

  // A row just added by the shop gets the cursor (the autofocus attribute is not reliable on iOS).
  useEffect(() => { if (focus && !d.specs.find((s) => s.id === focus)?.value) document.getElementById(`pe-sl-${focus}`)?.focus(); }, [focus === null ? null : d.specs.length]);

  const upd = (id: string, p: Partial<SpecUi>) => set({ specs: d.specs.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const add = (key = '') => {
    const row: SpecUi = { id: uid('s'), key, label: key ? labelOf(key) : '', value: '' };
    set({ specs: [...d.specs, row] });
    setFocus(row.id);
  };

  return (
    <div class="pe-stack">
      <p class="pe-hint">Facts that help tell parts apart, like capacity, grade or size. Empty rows are left out.</p>

      {chips.length > 0 && (
        <div>
          <div class="pe-label">Common for this subcategory</div>
          <div class="pe-quick">
            {chips.map((k) => (
              <button type="button" class="pe-qchip" onClick={() => add(k)}><Ic n="plus" size={14} />{labelOf(k)}</button>
            ))}
          </div>
        </div>
      )}

      <ul class="pe-rows">
        {d.specs.map((s, i) => {
          const sugg = focus === s.id ? valuesFor(s.key).filter((v) => v.toLowerCase() !== s.value.toLowerCase()) : [];
          return (
            <li class="pe-row pe-specrow">
              <div class="pe-row-fields">
                <input type="text" id={`pe-sl-${s.id}`} aria-label={`Detail ${i + 1} name`} placeholder="Name, e.g. Capacity" value={s.label} autocomplete="off" enterkeyhint="next"
                  onInput={(e) => { const label = (e.target as HTMLInputElement).value; upd(s.id, { label, key: keyForLabel(label, s, allKeys) }); }} />
                <input type="text" aria-label={`Detail ${i + 1} value`} placeholder="Value, e.g. 68 Ah" value={s.value} autocomplete="off" enterkeyhint="next"
                  onFocus={() => setFocus(s.id)}
                  onInput={(e) => upd(s.id, { value: (e.target as HTMLInputElement).value })} />
                {sugg.length > 0 && (
                  <div class="pe-quick is-values" aria-label="Values used in this subcategory">
                    {sugg.map((v) => <button type="button" class="pe-qchip" onPointerDown={(e) => e.preventDefault()} onClick={() => upd(s.id, { value: v })}>{v}</button>)}
                  </div>
                )}
              </div>
              <div class="pe-row-tools">
                <MoveButtons index={i} count={d.specs.length} what={s.label || 'detail'} onMove={(to) => set({ specs: moveItem(d.specs, i, to) })} />
                <button type="button" class="pe-iconbtn is-danger" aria-label={`Remove ${s.label || 'detail'}`} onClick={() => set({ specs: d.specs.filter((x) => x.id !== s.id) })}><Ic n="trash" size={18} /></button>
              </div>
            </li>
          );
        })}
      </ul>
      {d.specs.length === 0 && <p class="pe-empty is-left">No details yet.</p>}
      <button type="button" class="pe-btn is-outline" onClick={() => add()}><Ic n="plus" size={18} />Add a detail</button>
    </div>
  );
}
