/** Shared helpers for the Enquiries screens: labels, Indian time, search clean-up and the CSV file. */
import type { EnquiryRow, EnquiryStatus, EnquiryType } from './types';

export const TYPE_LABEL: Record<EnquiryType, string> = {
  part_request: 'Part request',
  jump_start: 'Jump start',
  workshop: 'Workshop',
  product: 'Product',
  other: 'Other',
};
export const STATUS_LABEL: Record<EnquiryStatus, string> = { new: 'New', contacted: 'Contacted', closed: 'Closed' };

/** Date and time in Indian time, whatever the phone's own zone is. */
export function ist(iso: string): { date: string; time: string; day: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const hh = g('hour') === '24' ? '00' : g('hour');
  const date = `${g('year')}-${g('month')}-${g('day')}`;
  const day = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
  return { date, time: `${hh}:${g('minute')}`, day };
}

/** "9719191710" shown as "97191 91710". */
export const showPhone = (p: string) => (p.length === 10 ? `${p.slice(0, 5)} ${p.slice(5)}` : p);
export const refOf = (id: string) => id.slice(0, 8).toUpperCase();
export const carOf = (e: Pick<EnquiryRow, 'car_make' | 'car_model' | 'car_year'>) => [e.car_make, e.car_model, e.car_year].filter(Boolean).join(' ');

/** Parts of a typed search that are safe inside a PostgREST `or(...)` filter (data-contract 13.7). */
export function searchParts(raw: string): { text: string; digits: string } {
  const text = raw.replace(/[,()*\\%_"]/g, ' ').replace(/\s+/g, ' ').trim();
  let digits = raw.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length > 10 && digits.startsWith('0')) digits = digits.slice(1);
  return { text, digits: digits.length >= 3 ? digits : '' };
}

/* ---------- CSV (data-contract 13.7) ---------- */
const COLUMNS = [
  'Created (IST)', 'Type', 'Status', 'Name', 'Phone', 'Email', 'Car make', 'Car model', 'Car year', 'Product code',
  'Message', 'Location', 'Battery', 'Offers OK', 'Photos', 'Admin note',
];

/** Quote every field; a customer-typed cell that could run as a formula gets a ' in front. */
const cell = (v: string | number | null | undefined, typed = true) => {
  let s = v == null ? '' : String(v);
  if (typed && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};

/**
 * The phone is written as "+91 97191 91710" (with spaces) on purpose: Excel turns "+919719191710" into
 * a number and shows 9.19719E+11. With spaces it stays text. The export builds it, so it is not a formula risk.
 */
export const csvPhone = (p: string) => (p.length === 10 ? `+91 ${p.slice(0, 5)} ${p.slice(5)}` : p);

export function buildCsv(rows: EnquiryRow[]): string {
  const lines = [COLUMNS.map((c) => cell(c, false)).join(',')];
  for (const e of rows) {
    const t = ist(e.created_at);
    lines.push([
      cell(`${t.date} ${t.time}`, false), cell(e.type, false), cell(e.status, false), cell(e.name), cell(csvPhone(e.phone), false), cell(e.email),
      cell(e.car_make), cell(e.car_model), cell(e.car_year), cell(e.product_code), cell(e.message), cell(e.location_url || e.location_text),
      cell(e.battery_details), cell(e.offers_ok ? 'yes' : 'no', false), cell(e.photo_count, false), cell(e.admin_note),
    ].join(','));
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}

export function downloadCsv(rows: EnquiryRow[], name: string) {
  const blob = new Blob([buildCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const csvName = (offers: boolean) => `${offers ? 'enquiries-offers' : 'enquiries'}-${ist(new Date().toISOString()).date}.csv`;
