import { useState } from 'preact/hooks';
import type { FitmentInput } from '../../lib/database.types';
import type { Make, Model } from '../data/types';
import { Icon } from '../ui';
import { fitKey, fitLabel } from '../lib';

const LAST_MAKE = 'rm-admin-last-make';
const lastMake = () => { try { return localStorage.getItem(LAST_MAKE) || ''; } catch { return ''; } };

export function FitmentPicker({ fits, onChange, makes, models }: { fits: FitmentInput[]; onChange: (f: FitmentInput[]) => void; makes: Make[]; models: Model[] }) {
  const [open, setOpen] = useState(false);
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  function openPanel() {
    const m = lastMake();
    setMake(makes.some((x) => x.id === m) ? m : makes[0]?.id ?? '');
    setModel(''); setFrom(''); setTo(''); setNote(''); setErr('');
    setOpen(true);
  }

  function add() {
    setErr('');
    const yf = from.trim() === '' ? null : Number(from);
    const yt = to.trim() === '' ? null : Number(to);
    if (!make) return setErr('Choose a car make.');
    for (const y of [yf, yt]) if (y !== null && (!Number.isInteger(y) || y < 1980 || y > 2100)) return setErr('Years must be between 1980 and 2100, like 2018.');
    if (yf !== null && yt !== null && yf > yt) return setErr('"From" year cannot be after "to" year.');
    if (note.trim().length > 80) return setErr('The note can be 80 characters at most.');
    const row: FitmentInput = { make_id: make, model_id: model || null, year_from: yf, year_to: yt, note: note.trim() || null };
    if (fits.some((f) => fitKey(f) === fitKey(row))) return setErr('That car and those years are already in the list. Remove the old one first if you want to change its note.');
    try { localStorage.setItem(LAST_MAKE, make); } catch { /* ignore */ }
    onChange([...fits, row]);
    setModel(''); setFrom(''); setTo(''); setNote('');
  }

  const makeModels = models.filter((m) => m.make_id === make);
  const makeName = makes.find((m) => m.id === make)?.name;

  return (
    <div class="a-fits">
      {fits.length > 0 ? (
        <ul class="a-chips" role="list">
          {fits.map((f, i) => {
            const l = fitLabel(f, makes, models);
            return (
              <li class="a-chip" key={fitKey(f)}>
                <span>{l}</span>
                <button type="button" aria-label={`Remove ${l}`} onClick={() => onChange(fits.filter((_, j) => j !== i))}><Icon name="close" size={16} /></button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div class="a-hint">No cars added yet. Customers find this part by car, so add the cars it fits.</div>
      )}

      {!open ? (
        <button type="button" class="a-btn is-outline" onClick={openPanel}><Icon name="plus" size={18} /> Add car</button>
      ) : (
        <div class="a-fitpanel" role="group" aria-label="Add a car">
          <div class="a-grid2">
            <div class="a-field">
              <label for="fp-make">Make</label>
              <select id="fp-make" value={make} onChange={(e) => { setMake((e.target as HTMLSelectElement).value); setModel(''); }}>
                {makes.map((m) => <option value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div class="a-field">
              <label for="fp-model">Model</label>
              <select id="fp-model" value={model} onChange={(e) => setModel((e.target as HTMLSelectElement).value)}>
                <option value="">All {makeName ?? ''} models</option>
                {makeModels.map((m) => <option value={m.id}>{m.name}</option>)}
              </select>
            </div>
          </div>
          <div class="a-grid2">
            <div class="a-field">
              <label for="fp-from">Year from (optional)</label>
              <input id="fp-from" inputMode="numeric" maxLength={4} placeholder="2018" value={from} onInput={(e) => setFrom((e.target as HTMLInputElement).value.replace(/\D/g, ''))} />
            </div>
            <div class="a-field">
              <label for="fp-to">Year to (optional)</label>
              <input id="fp-to" inputMode="numeric" maxLength={4} placeholder="Leave empty for onwards" value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value.replace(/\D/g, ''))} />
            </div>
          </div>
          <div class="a-field">
            <label for="fp-note">Note (optional)</label>
            <input id="fp-note" maxLength={80} placeholder="Petrol, with rear AC vent…" value={note} onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
          </div>
          {err && <div class="a-error" role="alert">{err}</div>}
          <div class="a-fitpanel-btns">
            <button type="button" class="a-btn is-primary" onClick={add}>Add this car</button>
            <button type="button" class="a-btn" onClick={() => setOpen(false)}>Done</button>
          </div>
          <div class="a-hint">Car not in the list? Add it under <a href="#/lists/cars">Lists › Cars</a>. Your changes here are kept.</div>
        </div>
      )}
    </div>
  );
}
