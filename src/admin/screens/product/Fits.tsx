import { useMemo, useState } from 'preact/hooks';
import type { AdminCatalogue, AdminMake } from '../../store/types';
import { Field, Ic, PickerSheet, Sheet, SwitchRow } from './controls';
import { uid, type Draft, type FitUi } from './model';

interface Props { d: Draft; set: (p: Partial<Draft>) => void; catalogue: AdminCatalogue }

const FUELS = ['Petrol', 'Diesel', 'CNG'];

function years(f: { yearFrom: number | null; yearTo: number | null }) {
  if (f.yearFrom && f.yearTo) return `${f.yearFrom} to ${f.yearTo}`;
  if (f.yearFrom) return `${f.yearFrom} onwards`;
  if (f.yearTo) return `up to ${f.yearTo}`;
  return 'All years';
}

export function Fits({ d, set, catalogue }: Props) {
  const [sheet, setSheet] = useState<null | { mode: 'add' } | { mode: 'edit'; id: string }>(null);
  const modelInfo = useMemo(() => {
    const m = new Map<string, { make: AdminMake; name: string }>();
    for (const mk of catalogue.makes) for (const md of mk.models) m.set(md.id, { make: mk, name: md.name });
    return m;
  }, [catalogue.makes]);

  const groups = useMemo(() => {
    const g = new Map<string, { make: string; fits: FitUi[] }>();
    for (const f of d.fits) {
      const mk = modelInfo.get(f.modelId)?.make;
      const key = mk?.id ?? 'unknown';
      if (!g.has(key)) g.set(key, { make: mk?.name ?? 'Other', fits: [] });
      g.get(key)!.fits.push(f);
    }
    return [...g.values()].sort((a, b) => a.make.localeCompare(b.make));
  }, [d.fits, modelInfo]);

  const editing = sheet?.mode === 'edit' ? d.fits.find((f) => f.id === sheet.id) ?? null : null;

  return (
    <div class="pe-stack">
      <SwitchRow label="Fits all cars" hint="For wipers, oils and accessories that suit any car." on={d.universal} onChange={(on) => set({ universal: on })} />

      {!d.universal && (
        <>
          {groups.length === 0 && <p class="pe-empty is-left">No cars added yet. Customers filtering by car will not see this product until you add some.</p>}
          {groups.map((g) => (
            <div class="pe-fitgroup">
              <h3>{g.make}</h3>
              <ul class="pe-rows">
                {g.fits.map((f) => (
                  <li class="pe-row pe-fitrow">
                    <button type="button" class="pe-fitmain" onClick={() => setSheet({ mode: 'edit', id: f.id })} aria-label={`Edit ${modelInfo.get(f.modelId)?.name ?? f.modelId}`}>
                      <strong>{modelInfo.get(f.modelId)?.name ?? f.modelId}</strong>
                      <span>{years(f)}{f.note ? ` · ${f.note}` : ''}</span>
                    </button>
                    <button type="button" class="pe-iconbtn" aria-label="Edit" onClick={() => setSheet({ mode: 'edit', id: f.id })}><Ic n="edit" size={18} /></button>
                    <button type="button" class="pe-iconbtn is-danger" aria-label={`Remove ${modelInfo.get(f.modelId)?.name ?? 'car'}`} onClick={() => set({ fits: d.fits.filter((x) => x.id !== f.id) })}><Ic n="trash" size={18} /></button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <button type="button" class="pe-btn is-outline" onClick={() => setSheet({ mode: 'add' })}><Ic n="plus" size={18} />Add car</button>
        </>
      )}

      <Field label="Fit note" id="pe-fitnote" hint="One line on choosing the right one, e.g. Pick the grade in your car's manual.">
        <input id="pe-fitnote" type="text" value={d.fitNote} autocomplete="off" enterkeyhint="done" onInput={(e) => set({ fitNote: (e.target as HTMLInputElement).value })} />
      </Field>

      {sheet?.mode === 'add' && (
        <AddCar catalogue={catalogue} taken={new Set(d.fits.map((f) => f.modelId))} onClose={() => setSheet(null)}
          onAdd={(ids, extra) => { set({ fits: [...d.fits, ...ids.map((modelId) => ({ id: uid('f'), modelId, ...extra }))] }); setSheet(null); }} />
      )}
      {editing && (
        <EditFit fit={editing} title={`${modelInfo.get(editing.modelId)?.make.name ?? ''} ${modelInfo.get(editing.modelId)?.name ?? ''}`.trim()} onClose={() => setSheet(null)}
          onSave={(extra) => { set({ fits: d.fits.map((f) => (f.id === editing.id ? { ...f, ...extra } : f)) }); setSheet(null); }} />
      )}
    </div>
  );
}

type Extra = { yearFrom: number | null; yearTo: number | null; note: string | null };

function useExtra(start: Extra) {
  const [from, setFrom] = useState(start.yearFrom ? String(start.yearFrom) : '');
  const [to, setTo] = useState(start.yearTo ? String(start.yearTo) : '');
  const [note, setNote] = useState(start.note ?? '');
  const num = (s: string) => { const n = parseInt(s, 10); return Number.isFinite(n) && n >= 1950 && n <= 2100 ? n : null; };
  const yf = num(from), yt = num(to);
  const bad = (from && yf === null) || (to && yt === null) ? 'Use a four-digit year, like 2015.' : yf && yt && yf > yt ? 'The first year must not be after the last year.' : null;
  const value: Extra = { yearFrom: yf, yearTo: yt, note: note.trim() || null };
  return { from, to, note, setFrom, setTo, setNote, bad, value };
}

function ExtraFields({ x }: { x: ReturnType<typeof useExtra> }) {
  return (
    <div class="pe-stack">
      <div class="pe-grid2">
        <Field label="From year (optional)" id="pe-yf"><input id="pe-yf" type="text" inputMode="numeric" maxLength={4} placeholder="2012" value={x.from} enterkeyhint="next" onInput={(e) => x.setFrom((e.target as HTMLInputElement).value.replace(/\D/g, ''))} /></Field>
        <Field label="To year (optional)" id="pe-yt"><input id="pe-yt" type="text" inputMode="numeric" maxLength={4} placeholder="2020" value={x.to} enterkeyhint="next" onInput={(e) => x.setTo((e.target as HTMLInputElement).value.replace(/\D/g, ''))} /></Field>
      </div>
      {x.bad && <div class="pe-error" role="alert">{x.bad}</div>}
      <Field label="Fuel or note (optional)" id="pe-fnote">
        <input id="pe-fnote" type="text" value={x.note} autocomplete="off" enterkeyhint="done" onInput={(e) => x.setNote((e.target as HTMLInputElement).value)} />
        <div class="pe-quick">
          {FUELS.map((f) => <button type="button" class={'pe-qchip' + (x.note === f ? ' is-on' : '')} aria-pressed={x.note === f} onClick={() => x.setNote(x.note === f ? '' : f)}>{f}</button>)}
        </div>
      </Field>
    </div>
  );
}

function EditFit({ fit, title, onClose, onSave }: { fit: FitUi; title: string; onClose: () => void; onSave: (e: Extra) => void }) {
  const x = useExtra(fit);
  return (
    <Sheet title={title || 'Edit car'} onClose={onClose} footer={<button type="button" class="pe-btn is-primary is-big" disabled={!!x.bad} onClick={() => onSave(x.value)}>Done</button>}>
      <ExtraFields x={x} />
    </Sheet>
  );
}

function AddCar({ catalogue, taken, onClose, onAdd }: { catalogue: AdminCatalogue; taken: Set<string>; onClose: () => void; onAdd: (ids: string[], e: Extra) => void }) {
  const [makeId, setMakeId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const x = useExtra({ yearFrom: null, yearTo: null, note: null });
  const make = catalogue.makes.find((m) => m.id === makeId) ?? null;
  if (!make) {
    return (
      <PickerSheet title="Add car: pick the maker" searchLabel="Search makers" onClose={onClose}
        items={catalogue.makes.map((m) => ({ value: m.id, label: m.name, sub: `${m.models.length} models` }))} value={null} onPick={setMakeId} />
    );
  }
  const t = q.trim().toLowerCase();
  const models = make.models.filter((m) => !t || m.name.toLowerCase().includes(t));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <Sheet title={`${make.name}: pick models`} onClose={onClose}
      footer={<button type="button" class="pe-btn is-primary is-big" disabled={!picked.length || !!x.bad} onClick={() => onAdd(picked, x.value)}>{picked.length ? `Add ${picked.length} ${picked.length === 1 ? 'model' : 'models'}` : 'Tick at least one model'}</button>}>
      <button type="button" class="pe-textbtn" onClick={() => { setMakeId(null); setPicked([]); }}>Change maker</button>
      <div class="pe-search"><Ic n="search" size={18} /><input type="search" aria-label="Search models" placeholder="Search models" value={q} autocomplete="off" onInput={(e) => setQ((e.target as HTMLInputElement).value)} /></div>
      <ul class="pe-picklist">
        {models.map((m) => {
          const on = picked.includes(m.id);
          const had = taken.has(m.id);
          return (
            <li>
              <button type="button" role="checkbox" aria-checked={on} class={'pe-pickrow' + (on ? ' is-on' : '')} onClick={() => toggle(m.id)}>
                <span class={'pe-box' + (on ? ' is-on' : '')}>{on && <Ic n="check" size={14} />}</span>
                <span class="pe-pickrow-main">{m.name}{(m.yearFrom || m.yearTo) && <small>{years({ yearFrom: m.yearFrom, yearTo: m.yearTo })}</small>}</span>
                {had && <span class="pe-tag">Already added</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {models.length === 0 && <p class="pe-empty">No model matches.</p>}
      <div class="pe-sheet-extra"><ExtraFields x={x} /></div>
    </Sheet>
  );
}
