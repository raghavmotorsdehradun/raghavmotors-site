/**
 * Jump start WhatsApp message, shared by the server render (no-JS) and src/scripts/jump-start.ts.
 * Pure. Empty parts are left out; nothing here ever blocks sending.
 *   Hi Raghav Motors, I need a jump start.
 *   Car: Maruti Suzuki Swift.
 *   Fuel: Diesel.
 *   Location: https://maps.google.com/?q=30.316500,78.032200
 *   Battery: Exide, 3 years.
 * The location line has no closing full stop so a link is never followed by punctuation.
 * With no location it reads "My location:" so the person can type it straight into WhatsApp.
 */
export interface JumpFields {
  make: string;
  model: string;
  /** One of FUEL_TYPES, or ''. */
  fuel: string;
  /** Typed area or landmark. */
  area: string;
  /** Maps link from "Use my location", or ''. */
  loc: string;
  batteryBrand: string;
  batteryAge: string;
}

/** Fuel choices on the jump start form (owner, 1 Dec 2026; CNG added as common in India). */
export const FUEL_TYPES = ['Petrol', 'Diesel', 'CNG', 'Hybrid', 'EV'] as const;
export const fuelOf = (s: string) => FUEL_TYPES.find((x) => x.toLowerCase() === s.trim().toLowerCase()) ?? '';

export const MAPS_LINK = /^https:\/\/maps\.google\.com\/\?q=-?\d{1,3}\.\d{6},-?\d{1,3}\.\d{6}$/;

export const mapsLink = (lat: number, lng: number) =>
  `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;

const clean = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);

export function jumpMessage(v: JumpFields): string {
  const make = /^other$/i.test(v.make.trim()) ? '' : clean(v.make, 60);
  const car = [make, clean(v.model, 60)].filter(Boolean).join(' ');
  const loc = MAPS_LINK.test(v.loc.trim()) ? v.loc.trim() : '';
  const area = clean(v.area, 160);
  const where = loc && area ? `${loc} (${area})` : loc || area;
  const battery = [clean(v.batteryBrand, 60), clean(v.batteryAge, 40)].filter(Boolean).join(', ');

  const lines = ['Hi Raghav Motors, I need a jump start.'];
  if (car) lines.push(`Car: ${car}.`);
  const fuel = fuelOf(v.fuel);
  if (fuel) lines.push(`Fuel: ${fuel}.`);
  if (where) lines.push(`Location: ${where}`);
  if (battery) lines.push(`Battery: ${battery}.`);
  // No place given: an open last line so the person types where they are (the shop needs it to come).
  if (!where) lines.push('My location:');
  return lines.join('\n');
}
