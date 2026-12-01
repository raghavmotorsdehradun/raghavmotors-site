/**
 * "Your car" context that sticks for the visit (WirePublic.dc.html, Category note).
 * Public pages are edge-cached, so the server never varies on it: lists filter by URL
 * (?model=<model-slug>), and small client scripts use this module to remember the car,
 * show "My car: Maruti Swift" (my-car.ts, car-pill.ts) and put the car into WhatsApp messages.
 * localStorage, so the car is still there on the next visit and in new tabs (it was sessionStorage
 * before 1 Dec 2026; a car left there is moved over). Wrapped in try/catch (private mode can throw).
 */
import { carFullName } from '../lib/format';

export interface CarContext {
  makeSlug: string;
  makeName: string;
  modelSlug: string | null;
  modelName: string | null;
  year: number | null;
  /** The ?model= value (make~model when two makers share a model slug). */
  modelKey?: string;
}

const KEY = 'rm-car';

export function getCar(): CarContext | null {
  try {
    let raw = localStorage.getItem(KEY);
    if (!raw) {
      raw = sessionStorage.getItem(KEY);
      if (raw) { localStorage.setItem(KEY, raw); sessionStorage.removeItem(KEY); }
    }
    const c = raw ? (JSON.parse(raw) as CarContext) : null;
    return c && c.makeSlug && c.makeName ? c : null;
  } catch {
    return null;
  }
}

/** The ?model= value for the car. */
export const carKey = (c: CarContext): string => c.modelKey ?? c.modelSlug ?? '';

export function setCar(car: CarContext | null): void {
  try {
    if (car) localStorage.setItem(KEY, JSON.stringify(car));
    else localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  document.dispatchEvent(new CustomEvent('rm:car', { detail: car }));
}

/** "Maruti Swift 2019" for messages; "Swift 2019" for the pill (short = true). */
export function carLabel(car: CarContext, short = false): string {
  const name = car.modelName ? carFullName(car.makeName, car.modelName) : car.makeName;
  return [short && car.modelName ? car.modelName : name, car.year].filter(Boolean).join(' ');
}

/** Set when the visitor removes the car, so a search that names a car does not bring it back this visit. */
const OFF = 'rm-car-off';
export function carRemovedThisVisit(): boolean {
  try { return sessionStorage.getItem(OFF) === '1'; } catch { return false; }
}
export function markCarRemoved(on: boolean): void {
  try { if (on) sessionStorage.setItem(OFF, '1'); else sessionStorage.removeItem(OFF); } catch { /* ignore */ }
}

/** Fit rows as the product page sends them: [makeSlug, modelSlug | null, yearFrom, yearTo]. */
export type FitRow = [string, string | null, number | null, number | null];

/** True when the part is listed for the car (a make-wide row counts; the year only when both are known). */
export function fitsCar(car: CarContext, fits: FitRow[]): boolean {
  const y = car.year;
  return fits.some(([mk, md, from, to]) => mk === car.makeSlug && (!md || md === car.modelSlug) && (!y || ((!from || y >= from) && (!to || y <= to))));
}
