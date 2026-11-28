/**
 * Jump-start WhatsApp message, shared by the server render (no-JS) and src/scripts/jump-start.ts.
 * Pure. Empty parts are left out; nothing here ever blocks sending.
 *   Hi Raghav Motors, I need jump-start help.
 *   Car: Maruti Suzuki Swift.
 *   Location: https://maps.google.com/?q=30.316500,78.032200
 *   Battery: Exide, 3 years.
 * The location line has no closing full stop so a link is never followed by punctuation.
 */
export interface JumpFields {
  make: string;
  model: string;
  /** Typed area or landmark. */
  area: string;
  /** Maps link from "Use my location", or ''. */
  loc: string;
  batteryBrand: string;
  batteryAge: string;
}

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

  const lines = ['Hi Raghav Motors, I need jump-start help.'];
  if (car) lines.push(`Car: ${car}.`);
  if (where) lines.push(`Location: ${where}`);
  if (battery) lines.push(`Battery: ${battery}.`);
  return lines.join('\n');
}
