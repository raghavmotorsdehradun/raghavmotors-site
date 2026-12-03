/**
 * Leads: types, labels, Indian time, search clean-up and the CSV file (shared by the Leads screens and
 * the two data modules). Nothing here talks to a database.
 */
export type EnquiryType = 'part_request' | 'jump_start' | 'workshop' | 'product' | 'other';
export type EnquiryStatus = 'new' | 'contacted' | 'closed';

/** One enquiry (a row of admin_enquiry_list). */
export interface LeadRow {
  id: string;
  type: EnquiryType;
  status: EnquiryStatus;
  name: string | null;
  phone: string | null;
  email: string | null;
  message: string | null;
  car_make: string | null;
  car_model: string | null;
  car_year: string | null;
  product_id: string | null;
  product_code: string | null;
  product_name: string | null;
  /** Page slug: the product page is /part/<product_ref>. */
  product_ref: string | null;
  location_url: string | null;
  location_text: string | null;
  battery_details: string | null;
  offers_ok: boolean;
  page_path: string;
  source: string;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  photo_paths: string[];
  photo_count: number;
  photos_expire_at: string;
  /** Spam check could not vouch for it (docs/spam-protection.md). Hidden by default. */
  suspect: boolean;
  /** The day (India time, 'YYYY-MM-DD') the shop wants to follow up, or null. */
  follow_up_at: string | null;
}

/** One person (a row of admin_leads): all their enquiries together. */
export interface PersonRow {
  person_key: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  enquiry_count: number;
  new_count: number;
  first_seen: string;
  last_seen: string;
  last_status: EnquiryStatus;
  last_type: EnquiryType;
  last_asked: string | null;
  all_asked: string | null;
  types: EnquiryType[];
  offers_ok: boolean;
  /** True only when every enquiry from this person is suspect. */
  suspect: boolean;
  /** The earliest follow-up day among their open enquiries, or null. */
  next_follow_up: string | null;
}

export type Range = 'all' | 'today' | '7d' | '30d';
export interface LeadFilters {
  search: string;
  type: EnquiryType | '';
  status: EnquiryStatus | '';
  range: Range;
  /** Include suspected spam (hidden by default). */
  showSuspect?: boolean;
  /** Only enquiries (or people) with a follow-up due today or earlier that are not closed. */
  dueOnly?: boolean;
  /** Only this person's enquiries (their phone and/or email). */
  person?: { phone: string | null; email: string | null } | null;
}

export interface Page<T> { rows: T[]; total: number; hasMore: boolean }

export interface LeadsApi {
  people(f: LeadFilters, page: number): Promise<Page<PersonRow>>;
  enquiries(f: LeadFilters, page: number): Promise<Page<LeadRow>>;
  get(id: string): Promise<LeadRow>;
  photoUrls(paths: string[]): Promise<(string | null)[]>;
  /** Status and note are always sent; follow_up_at only when given (null clears it). */
  update(id: string, v: { status: EnquiryStatus; admin_note: string | null; follow_up_at?: string | null }): Promise<void>;
  /** Open, non-suspect enquiries whose follow-up day is today (India time) or earlier, oldest first, 50 at most. */
  followUps(): Promise<LeadRow[]>;
  replies: RepliesApi;
  /** Products customers asked about since the given time (ISO), most asked first. */
  mostAsked(since: string): Promise<MostAskedRow[]>;
  /** Demo only: gives the sample "most asked" rows real catalogue products to point at. A no-op with Supabase. */
  demoSeed?(products: { slug: string; name: string }[]): void;
  /** Part requests (type part_request, not suspect) since the given time, newest first, 100 at most. */
  partRequests(since: string): Promise<LeadRow[]>;
  remove(id: string, photoPaths: string[]): Promise<void>;
  newCount(): Promise<number>;
  /** How many people are hidden as suspected spam. */
  suspectCount(): Promise<number>;
  /** Every person matching the filters (for the CSV). */
  exportPeople(f: LeadFilters): Promise<PersonRow[]>;
}

export interface SavedReply { id: string; title: string; body: string; sort_order: number }
export interface RepliesApi {
  list(): Promise<SavedReply[]>;
  save(r: { id?: string; title: string; body: string; sort_order: number }): Promise<SavedReply>;
  remove(id: string): Promise<void>;
}
export interface MostAskedRow { product_ref: string; product_name: string | null; asks: number; people: number; last_at: string }

export const PAGE = 50;

export const TYPE_LABEL: Record<EnquiryType, string> = {
  product: 'Product price',
  part_request: 'Part request',
  jump_start: 'Jump start',
  workshop: 'Workshop',
  other: 'Other',
};
export const TYPES: EnquiryType[] = ['product', 'part_request', 'jump_start', 'workshop', 'other'];
export const STATUS_LABEL: Record<EnquiryStatus, string> = { new: 'New', contacted: 'Contacted', closed: 'Closed' };
export const STATUSES: EnquiryStatus[] = ['new', 'contacted', 'closed'];
export const RANGE_LABEL: Record<Range, string> = { today: 'Today', '7d': '7 days', '30d': '30 days', all: 'All' };
export const RANGES: Range[] = ['today', '7d', '30d', 'all'];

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

/** The start of the range as an ISO time, or null for "All". "Today" starts at midnight in India. */
export function sinceOf(range: Range): string | null {
  if (range === 'all') return null;
  if (range === 'today') return new Date(`${ist(new Date().toISOString()).date}T00:00:00+05:30`).toISOString();
  return new Date(Date.now() - (range === '7d' ? 7 : 30) * 86_400_000).toISOString();
}

/** "9719191710" shown as "97191 91710". */
export const showPhone = (p: string) => (p.length === 10 ? `${p.slice(0, 5)} ${p.slice(5)}` : p);
export const refOf = (id: string) => id.slice(0, 8).toUpperCase();
export const carOf = (e: Pick<LeadRow, 'car_make' | 'car_model' | 'car_year'>) => [e.car_make, e.car_model, e.car_year].filter(Boolean).join(' ');
export const waLink = (phone: string) => `https://wa.me/91${phone}`;

/**
 * A visitor-sent location link, only when it is an https Google Maps link (the database allows nothing
 * else; this is the second lock): anything else, a javascript: link for one, never reaches an href.
 */
export function safeMapUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const host = /^(www\.google\.(com|co\.in)|maps\.google\.(com|co\.in)|maps\.app\.goo\.gl|goo\.gl)$/;
    return u.protocol === 'https:' && host.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}

/** What the person asked, in a line: the product, or the start of the message. */
export function askedOf(e: Pick<LeadRow, 'type' | 'product_name' | 'message' | 'location_text'>): string {
  if (e.product_name) return e.product_name;
  const m = e.message || e.location_text || '';
  return m.length > 140 ? m.slice(0, 137) + '…' : m;
}

/** Parts of a typed search that are safe inside a PostgREST `or(...)` filter. */
export function searchParts(raw: string): { text: string; digits: string } {
  const text = raw.replace(/[,()*\\%_"]/g, ' ').replace(/\s+/g, ' ').trim();
  let digits = raw.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length > 10 && digits.startsWith('0')) digits = digits.slice(1);
  return { text, digits: digits.length >= 3 ? digits : '' };
}

/** The same key rule as the database view, for the demo: phone, else the email (or the phone of the same email). */
export function personKey(e: Pick<LeadRow, 'phone' | 'email'>, phoneByEmail: Map<string, string>): string {
  return e.phone ?? (e.email ? phoneByEmail.get(e.email) ?? e.email : '');
}

/* ---------- CSV (the marketing list) ---------- */
const COLUMNS = ['Name', 'Phone', 'Email', 'First seen (IST)', 'Last seen (IST)', 'Enquiries', 'Last asked'];

/**
 * Quote every field; a customer-typed cell that could run as a formula gets a ' in front (also when
 * the sign follows spaces, or is a full-width one that some spreadsheet apps also accept).
 */
const cell = (v: string | number | null | undefined, typed = true) => {
  let s = v == null ? '' : String(v);
  if (typed && /^[\s 　]*[=+\-@\t\r\n|＝＋－＠]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};

/** "+91 97191 91710" with spaces on purpose: Excel turns "+919719191710" into 9.19719E+11. */
export const csvPhone = (p: string | null) => (!p ? '' : p.length === 10 ? `+91 ${p.slice(0, 5)} ${p.slice(5)}` : p);

export function buildCsv(rows: PersonRow[]): string {
  const lines = [COLUMNS.map((c) => cell(c, false)).join(',')];
  for (const p of rows) {
    const a = ist(p.first_seen), b = ist(p.last_seen);
    lines.push([
      cell(p.name), cell(csvPhone(p.phone), false), cell(p.email), cell(`${a.date} ${a.time}`, false), cell(`${b.date} ${b.time}`, false),
      cell(p.enquiry_count, false), cell(p.last_asked),
    ].join(','));
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}

export function downloadCsv(rows: PersonRow[], name: string) {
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

export const csvName = () => `customers-${ist(new Date().toISOString()).date}.csv`;

/* ---------- follow-up days (India time) ---------- */
/** Today as 'YYYY-MM-DD' in India. */
export const todayIst = () => ist(new Date().toISOString()).date;

/** A day plus n days, as 'YYYY-MM-DD' (plain calendar arithmetic, no time zone involved). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Whole days from `day` to today: positive = overdue by that many days. */
export function daysLate(day: string, today = todayIst()): number {
  const a = Date.parse(day + 'T00:00:00Z'), b = Date.parse(today + 'T00:00:00Z');
  return Math.round((b - a) / 86_400_000);
}

/** "5 Dec" */
export function dayShort(day: string): string {
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(day + 'T00:00:00Z'));
}

/** "Follow up 5 Dec", "Follow up today", "Follow up tomorrow". */
export function followText(day: string): string {
  const late = daysLate(day);
  if (late === 0) return 'Follow up today';
  if (late === -1) return 'Follow up tomorrow';
  return `Follow up ${dayShort(day)}`;
}

/** "2 days late", "1 day late", or '' when due today or later. */
export const lateText = (day: string) => { const n = daysLate(day); return n > 0 ? `${n} ${n === 1 ? 'day' : 'days'} late` : ''; };

/** Fill {name} and {part} in a saved reply. No name: "Hi {name}," becomes "Hi,". */
export function fillReply(body: string, name: string | null, part: string | null): string {
  const who = (name ?? '').trim();
  return body
    .replace(/ ?\{name\}/g, who ? ' ' + who : '')
    .replace(/\{part\}/g, part?.trim() || 'the part');
}

/** wa.me link with a ready message. */
export const waText = (phone: string, text: string) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;
