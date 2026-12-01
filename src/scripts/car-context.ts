/**
 * "Your car" context that sticks for the visit (WirePublic.dc.html, Category note).
 * Public pages are edge-cached, so the server never varies on it: lists filter by URL
 * (?model=<model-slug>), and small client scripts use this module to remember the car,
 * show the "Your car: Swift 2019" pill and put the car into WhatsApp messages.
 * sessionStorage, wrapped in try/catch (private mode can throw).
 */
import { carFullName } from '../lib/format';

export interface CarContext {
  makeSlug: string;
  makeName: string;
  modelSlug: string | null;
  modelName: string | null;
  year: number | null;
}

const KEY = 'rm-car';

export function getCar(): CarContext | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CarContext) : null;
  } catch {
    return null;
  }
}

export function setCar(car: CarContext | null): void {
  try {
    if (car) sessionStorage.setItem(KEY, JSON.stringify(car));
    else sessionStorage.removeItem(KEY);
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
