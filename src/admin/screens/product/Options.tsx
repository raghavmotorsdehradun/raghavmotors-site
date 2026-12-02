import type { Draft, OptionUi } from './model';
import { uid } from './model';
import { Field, Ic, MoveButtons, SwitchRow, moveItem } from './controls';

interface Props { d: Draft; set: (p: Partial<Draft>) => void }
const NAMES = ['Pack size', 'Side', 'Size'];

export function Options({ d, set }: Props) {
  const upd = (id: string, p: Partial<OptionUi>) => set({ optionValues: d.optionValues.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  return (
    <div class="pe-stack">
      <SwitchRow label="Sold in sizes or sides" hint="Turn on when one product page covers several, like 1 L and 4 L, or left and right." on={d.hasOptions}
        onChange={(on) => set({ hasOptions: on, optionName: on && !d.optionName ? 'Pack size' : d.optionName, optionValues: on && d.optionValues.length === 0 ? [{ id: uid('o'), label: '', partNumber: '' }, { id: uid('o'), label: '', partNumber: '' }] : d.optionValues })} />
      {d.hasOptions && (
        <>
          <Field label="What do people choose?" id="pe-optname">
            <input id="pe-optname" type="text" value={d.optionName} autocomplete="off" enterkeyhint="next" onInput={(e) => set({ optionName: (e.target as HTMLInputElement).value })} />
            <div class="pe-quick">
              {NAMES.filter((n) => n !== d.optionName).map((n) => <button type="button" class="pe-qchip" onClick={() => set({ optionName: n })}>{n}</button>)}
            </div>
          </Field>
          <ul class="pe-rows">
            {d.optionValues.map((o, i) => (
              <li class="pe-row">
                <div class="pe-row-fields is-two">
                  <input type="text" aria-label={`Choice ${i + 1}`} placeholder="Choice, e.g. 4 L" value={o.label} autocomplete="off" enterkeyhint="next" onInput={(e) => upd(o.id, { label: (e.target as HTMLInputElement).value })} />
                  <input type="text" aria-label={`Part number for choice ${i + 1}`} class="pe-mono" placeholder="Part number" value={o.partNumber} autocomplete="off" autocapitalize="characters" spellcheck={false} enterkeyhint="next" onInput={(e) => upd(o.id, { partNumber: (e.target as HTMLInputElement).value })} />
                </div>
                <div class="pe-row-tools">
                  <MoveButtons index={i} count={d.optionValues.length} what={o.label || 'choice'} onMove={(to) => set({ optionValues: moveItem(d.optionValues, i, to) })} />
                  <button type="button" class="pe-iconbtn is-danger" aria-label={`Remove ${o.label || 'choice'}`} onClick={() => set({ optionValues: d.optionValues.filter((x) => x.id !== o.id) })}><Ic n="trash" size={18} /></button>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" class="pe-btn is-outline" onClick={() => set({ optionValues: [...d.optionValues, { id: uid('o'), label: '', partNumber: '' }] })}><Ic n="plus" size={18} />Add a choice</button>
        </>
      )}
    </div>
  );
}
