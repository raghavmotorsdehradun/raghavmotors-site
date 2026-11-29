import type { Fitment, ShopSettings, StockStatus } from './data/types';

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

/** Shorter make name for chips: "Maruti Suzuki" -> "Maruti". */
export function shortMake(make: string): string {
  return make.replace(/\s+Suzuki$/i, '').replace(/\s+Motors$/i, '');
}

/**
 * Long form, per admin-contract.md section 3:
 * "Maruti Swift 2018–2023 (Petrol)", "Maruti Dzire 2017 onwards", "All Hyundai cars".
 */
export function fitmentLong(f: Fitment): string {
  if (!f.model) return `All ${shortMake(f.make)} cars${f.note ? ` (${f.note})` : ''}`;
  const y = years(f.yearFrom, f.yearTo, 'long');
  return [shortMake(f.make), f.model, y].filter(Boolean).join(' ') + (f.note ? ` (${f.note})` : '');
}

/** Chip form: "Swift 2018–23", "Dzire 2017+", "All Hyundai". Notes stay on the long form. */
export function fitmentShort(f: Fitment): string {
  if (!f.model) return `All ${shortMake(f.make)}`;
  return [f.model, years(f.yearFrom, f.yearTo, 'short')].filter(Boolean).join(' ');
}

/** A car name for the WhatsApp message: "Maruti Swift". */
export function fitmentCar(f: Fitment): string {
  return f.model ? `${shortMake(f.make)} ${f.model}` : shortMake(f.make);
}

export function stockLabel(stock: StockStatus, s: Pick<ShopSettings, 'stock_label_in' | 'stock_label_order'>): string {
  return stock === 'in_stock' ? s.stock_label_in : s.stock_label_order;
}

/**
 * Address as shown on the page (owner, 29 Nov 2026): street, bazaar and landmark only.
 * People know it is Dehradun; the full address stays in meta, the privacy page and the map link.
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
