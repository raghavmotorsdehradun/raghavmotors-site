import type { Fitment, ShopSettings, StockStatus } from './data/types';
import { extraPhones } from '../content/shop';

/** Digits only. */
export const digits = (s: string) => s.replace(/\D+/g, '');

/** "09719191710" | "9719191710" | "919719191710" -> "+919719191710" */
export function e164India(phone: string): string {
  let d = digits(phone);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  return '+' + d;
}

export const telHref = (phone: string) => `tel:${e164India(phone)}`;

/** "+919719191710" -> "9719191710" (10 digits, no leading 0, no space: owner's choice). */
export function displayPhone(phone: string): string {
  const d = e164India(phone).slice(3);
  if (d.length !== 10) return phone;
  return d;
}

/** "2018", "2023" -> "2018–23" (short) or "2018–2023" (long) */
function years(from: number | null, to: number | null, style: 'short' | 'long'): string {
  if (from && to) {
    if (from === to) return String(from);
    const t = style === 'short' && Math.floor(from / 100) === Math.floor(to / 100) ? String(to).slice(2) : String(to);
    return `${from}–${t}`;
  }
  if (from) return style === 'short' ? `${from}+` : `${from} onwards`;
  if (to) return style === 'short' ? `up to ${to}` : `up to ${to}`;
  return '';
}

/**
 * Make name for chips, lists and titles. One name everywhere ("Maruti Suzuki"): the chip, the list
 * and the page title must agree. Kept as a function so every caller goes through one place.
 */
export function shortMake(make: string): string {
  return make;
}

/** The neutral wording for parts that are not tied to one car (never "fits all cars"). */
export const GENERAL_FIT = 'General fit, ask us';

/**
 * A car as one name: "Maruti Suzuki Swift". A model whose own name already starts with the make's
 * first word ("Maruti 800") is not prefixed again, so it never reads "Maruti Suzuki Maruti 800".
 */
export function carFullName(make: string, model: string | null | undefined): string {
  if (!model) return make;
  const first = make.trim().split(/\s+/)[0]!.toLowerCase();
  return model.trim().toLowerCase().startsWith(first) ? model.trim() : `${make} ${model}`.trim();
}

/**
 * Long form, per admin-contract.md section 3:
 * "Maruti Suzuki Swift 2018–2023 (Petrol)", "Maruti Suzuki Dzire 2017 onwards", "All Hyundai cars".
 */
export function fitmentLong(f: Fitment): string {
  if (!f.model) return `All ${f.make} cars${f.note ? ` (${f.note})` : ''}`;
  const y = years(f.yearFrom, f.yearTo, 'long');
  return [carFullName(f.make, f.model), y].filter(Boolean).join(' ') + (f.note ? ` (${f.note})` : '');
}

/** Chip form: "Swift 2018–23", "Dzire 2017+", "All Hyundai". Notes stay on the long form. */
export function fitmentShort(f: Fitment): string {
  if (!f.model) return `All ${f.make}`;
  return [f.model, years(f.yearFrom, f.yearTo, 'short')].filter(Boolean).join(' ');
}

/** A car name for the WhatsApp message: "Maruti Suzuki Swift". */
export function fitmentCar(f: Fitment): string {
  return carFullName(f.make, f.model);
}

/**
 * The models a part fits as a short phrase: "Swift, Dzire +3". One entry per model (year ranges
 * folded), `prefer` model names first, at most `show` named, the rest as "+N". Empty when none.
 */
export function fitSummary(fitments: Fitment[], opts: { prefer?: string[]; show?: number } = {}): string {
  const names: string[] = [];
  for (const f of fitments) {
    const n = f.model ?? `All ${f.make}`;
    if (!names.includes(n)) names.push(n);
  }
  const pref = (opts.prefer ?? []).map((x) => x.toLowerCase());
  names.sort((a, b) => Number(pref.includes(b.toLowerCase())) - Number(pref.includes(a.toLowerCase())));
  const show = opts.show ?? 2;
  const head = names.slice(0, show).join(', ');
  return names.length > show ? `${head} +${names.length - show}` : head;
}

/**
 * What tells one part from another for a single car: its years and its variant, "2018 to 2021, Diesel".
 * Year rows that touch or overlap are joined. Empty when the rows say nothing more than the car itself.
 */
export function fitDetail(rows: Fitment[]): string {
  const spans: [number, number][] = [];
  // one row with no years means every year: then years say nothing
  if (rows.length && rows.every((f) => f.yearFrom || f.yearTo)) {
    const sorted = rows.map((f): [number, number] => [f.yearFrom ?? -Infinity, f.yearTo ?? Infinity]).sort((a, b) => a[0] - b[0]);
    for (const [from, to] of sorted) {
      const last = spans[spans.length - 1];
      if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
      else spans.push([from, to]);
    }
  }
  const yearText = spans.length > 2 ? [] : spans.flatMap(([a, b]) =>
    a === -Infinity && b === Infinity ? [] : a === -Infinity ? [`up to ${b}`] : b === Infinity ? [`${a} onwards`] : a === b ? [`${a}`] : [`${a} to ${b}`]);
  // short variants only ("Diesel", "1.2L Petrol"); a part with many is not told apart by listing them
  const notes = rows.every((f) => f.note) ? [...new Set(rows.map((f) => f.note!.trim()))] : [];
  const noteText = notes.length <= 2 && notes.join(', ').length <= 28 ? notes : [];
  return [...yearText, ...noteText].join(', ');
}

export function stockLabel(stock: StockStatus, s: Pick<ShopSettings, 'stock_label_in' | 'stock_label_order'>): string {
  return stock === 'in_stock' ? s.stock_label_in : s.stock_label_order;
}

/**
 * Address as shown on the page (owner, 29 Nov 2026): street, bazaar and landmark only.
 * People know it is Dehradun; the full address stays in meta and the map link.
 */
export function shortAddress(s: Pick<ShopSettings, 'address'>): string {
  return s.address.replace(/,\s*Dehradun\b.*$/i, '').trim();
}

/** Google Maps link for the shop: the settings map_url wins, else a search for the address. */
export function mapsHref(s: Pick<ShopSettings, 'map_url' | 'shop_name' | 'address'>): string {
  if (s.map_url) return s.map_url;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.shop_name}, ${s.address}`)}`;
}

/**
 * Second shop number (shop_settings.phone_alt, added in review round 2). Calls only: the fixed
 * Call button and WhatsApp always use the main number. Read defensively so pages compile and
 * render whether or not the column is in the generated types / sample data yet.
 */
export function altPhone(s: ShopSettings): string | null {
  const v = (s as ShopSettings & { phone_alt?: string | null }).phone_alt;
  return v && digits(v).length >= 10 ? v : null;
}

/**
 * Every call-only shop number after the main one: the second number from settings, then the
 * extra numbers from src/content/shop.ts (garv, 6 Dec 2026), without repeats.
 */
export function altPhones(s: ShopSettings): string[] {
  const out: string[] = [];
  const seen = new Set([digits(s.phone).slice(-10)]);
  for (const p of [altPhone(s), ...extraPhones]) {
    if (!p) continue;
    const key = digits(p).slice(-10);
    if (key.length < 10 || seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}
