/**
 * "Where enquiries come from": types and pure helpers (no database). Taps and leads are loaded as small rows,
 * then counted in the browser by `summarise`. Everything is in India time (Asia/Kolkata, no daylight saving).
 */

/** One WhatsApp or call tap, kept small because up to 20,000 are held in memory. */
export interface TapPoint { t: number; ch: 'w' | 'c'; src: string; path: string }
/** One saved lead (form or pop-up). */
export interface LeadPoint { t: number; type: string; src: string; path: string }

export type Days = 7 | 30 | 90;
export const PERIODS: { value: `${Days}`; label: string }[] = [
  { value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' },
];

/** Rows for twice the period (this period and the one before it), newest kept first when capped. */
export interface RawSources {
  days: Days;
  /** Start of the window asked for (ms). */
  from: number;
  taps: TapPoint[];
  leads: LeadPoint[];
  /** Oldest moment the rows really cover: `from`, or later when the row limit cut the list. */
  tapsFrom: number;
  leadsFrom: number;
  tapsCapped: boolean;
  leadsCapped: boolean;
  /** When this was loaded (ms). */
  at: number;
}

export interface SourcesApi {
  load(days: Days, force?: boolean): Promise<RawSources>;
  /** Demo only: points the sample product pages at real catalogue slugs. */
  demoSeed?(slugs: string[]): void;
}

export const MAX_TAPS = 20_000;
export const MAX_LEADS = 5_000;
export const DAY = 86_400_000;
const IST_MS = 19_800_000; // +05:30

/** Shifts a moment so that the UTC getters read India time. */
const shift = (t: number) => new Date(t + IST_MS);
export const istDayKey = (t: number) => shift(t).toISOString().slice(0, 10);
export const istHour = (t: number) => shift(t).getUTCHours();
/** 0 = Monday ... 6 = Sunday. */
export const istWeekday = (t: number) => (shift(t).getUTCDay() + 6) % 7;
/** Midnight (India) at the start of the day that holds `t`. */
export const istMidnight = (t: number) => Math.floor((t + IST_MS) / DAY) * DAY - IST_MS;

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'am' : 'pm'}`;

/** Plain words for the button that was tapped. Anything unknown is shown as readable text. */
export const SOURCE_LABEL: Record<string, string> = {
  sticky_bar: 'Bottom bar',
  header: 'Top bar',
  product: 'Product buttons',
  cant_find: 'Can’t find your part? Ask us',
  workshops: 'Workshops page',
  contact: 'Contact page',
  home: 'Home page',
  jump_start: 'Jump start',
  other: 'Other buttons',
};
export const sourceLabel = (s: string) => SOURCE_LABEL[s] ?? (s.replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase()) || 'Other buttons');

export type Kind = 'home' | 'product' | 'category' | 'car' | 'brand' | 'town' | 'delivery' | 'jump' | 'services' | 'workshops' | 'guides' | 'battery' | 'other';
export const KIND_LABEL: Record<Kind, string> = {
  home: 'Home page', product: 'Product pages', category: 'Category pages', car: 'Car pages', brand: 'Brand pages',
  town: 'Town delivery pages', delivery: 'Delivery page', jump: 'Jump start', services: 'Car services',
  workshops: 'Workshops', guides: 'Car guides', battery: 'Car battery', other: 'Other pages',
};

/** Tidies a stored path: no query, no trailing slash, lower case. */
export const cleanPath = (p: string) => {
  const s = (p || '/').split(/[?#]/)[0]!.toLowerCase().replace(/\/+$/, '');
  return s || '/';
};

export function kindOf(path: string): Kind {
  const p = cleanPath(path);
  if (p === '/') return 'home';
  if (p.startsWith('/part/')) return 'product';
  if (p === '/categories' || p.startsWith('/category/')) return 'category';
  if (p === '/cars' || p.startsWith('/cars/')) return 'car';
  if (p === '/brands' || p.startsWith('/brands/')) return 'brand';
  if (p.startsWith('/delivery/')) return 'town';
  if (p === '/delivery') return 'delivery';
  if (p === '/jump-start') return 'jump';
  if (p === '/services' || p.startsWith('/services/')) return 'services';
  if (p === '/workshops') return 'workshops';
  if (p === '/articles' || p.startsWith('/articles/')) return 'guides';
  if (p === '/car-battery') return 'battery';
  return 'other';
}

export const townSlug = (path: string) => (cleanPath(path).startsWith('/delivery/') ? cleanPath(path).slice('/delivery/'.length).split('/')[0] || null : null);

const words = (slug: string) => decodeURIComponent(slug).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const slugOf = (t: string) => t.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** What the shop's own catalogue knows, so slugs can be shown as names. */
export interface Names {
  products: Map<string, string>;
  categories: Map<string, string>;
  makes: Map<string, { name: string; models: Map<string, string> }>;
}
export function namesOf(cat: { products: { slug: string; name: string }[]; categories: { slug: string; name: string }[]; makes: { name: string; models: { name: string }[] }[] }): Names {
  return {
    products: new Map(cat.products.map((p) => [p.slug.toLowerCase(), p.name])),
    categories: new Map(cat.categories.map((c) => [c.slug.toLowerCase(), c.name])),
    makes: new Map(cat.makes.map((m) => [slugOf(m.name), { name: m.name, models: new Map(m.models.map((x) => [slugOf(x.name), x.name])) }])),
  };
}

/** A readable name for a page path. */
export function pageName(path: string, n: Names): string {
  const p = cleanPath(path);
  const seg = p.split('/').filter(Boolean);
  const [a, b, c] = seg;
  switch (kindOf(p)) {
    case 'home': return 'Home';
    case 'product': return n.products.get(b ?? '') ?? `Product: ${words(b ?? '')}`;
    case 'category': return a === 'categories' ? 'All categories' : `Category: ${n.categories.get(b ?? '') ?? words(b ?? '')}`;
    case 'car': {
      if (!b) return 'Shop by car';
      const mk = n.makes.get(b);
      const make = mk?.name ?? words(b);
      return `Car: ${c ? `${make} ${mk?.models.get(c) ?? words(c)}` : make}`;
    }
    case 'brand': return b ? `Brand: ${words(b)}` : 'Brands';
    case 'town': return `Delivery: ${words(b ?? '')}`;
    case 'delivery': return 'Delivery';
    case 'jump': return 'Jump start';
    case 'services': return b ? `Service: ${words(b)}` : 'Car services';
    case 'workshops': return 'Workshops';
    case 'guides': return !b ? 'Car guides' : b === 'topic' ? `Guides: ${words(c ?? '')}` : `Guide: ${words(b)}`;
    case 'battery': return 'Car battery';
    default: {
      const fixed: Record<string, string> = { '/contact': 'About and contact', '/request': 'Request a part', '/order-service': 'Order service', '/search': 'Search', '/review': 'Review page' };
      return fixed[p] ?? (p.length > 40 ? p.slice(0, 38) + '…' : p);
    }
  }
}

export interface Count { wa: number; call: number; leads: number }
const zero = (): Count => ({ wa: 0, call: 0, leads: 0 });
export const taps = (c: Count) => c.wa + c.call;

export interface Totals { cur: Count; prev: Count; prevOk: boolean }
export interface Row extends Count { key: string; name: string; path?: string }

export interface Summary {
  days: Days;
  totals: Totals;
  /** The current period is not fully covered because of the row limit. */
  partial: boolean;
  pages: Row[];
  kinds: Row[];
  buttons: Row[];
  towns: Row[];
  hours: number[];
  weekdays: number[];
  /** Best hour and best weekday for the sentence on top, or null when there is nothing. */
  busiestHour: number | null;
  busiestDay: number | null;
  /** Taps between 8 pm and 10 am (outside shop hours). */
  lateTaps: number;
  allTaps: number;
}

function bump(m: Map<string, Row>, key: string, name: string, f: (r: Row) => void, path?: string) {
  let r = m.get(key);
  if (!r) m.set(key, (r = { key, name, path, ...zero() }));
  f(r);
}
const byTaps = (a: Row, b: Row) => taps(b) - taps(a) || b.leads - a.leads || a.name.localeCompare(b.name);

export function summarise(raw: RawSources, names: Names, now = Date.now()): Summary {
  const curStart = now - raw.days * DAY;
  const prevStart = curStart - raw.days * DAY;
  const cur = zero(), prev = zero();
  const pages = new Map<string, Row>(), kinds = new Map<string, Row>(), buttons = new Map<string, Row>(), towns = new Map<string, Row>();
  const hours = new Array<number>(24).fill(0), weekdays = new Array<number>(7).fill(0);
  let late = 0, all = 0;

  for (const t of raw.taps) {
    if (t.t >= curStart) {
      const path = cleanPath(t.path);
      const add = (r: Row) => { if (t.ch === 'w') r.wa++; else r.call++; };
      bump(pages, path, pageName(path, names), add, path);
      const k = kindOf(path);
      bump(kinds, k, KIND_LABEL[k], add);
      bump(buttons, t.src, sourceLabel(t.src), add);
      const ts = townSlug(path);
      if (ts) bump(towns, ts, words(ts), add, path);
      if (t.ch === 'w') cur.wa++; else cur.call++;
      const h = istHour(t.t);
      hours[h]!++; weekdays[istWeekday(t.t)]!++;
      all++; if (h >= 20 || h < 10) late++;
    } else if (t.t >= prevStart) {
      if (t.ch === 'w') prev.wa++; else prev.call++;
    }
  }
  for (const l of raw.leads) {
    if (l.t >= curStart) {
      const path = cleanPath(l.path);
      const add = (r: Row) => { r.leads++; };
      bump(pages, path, pageName(path, names), add, path);
      const k = kindOf(path);
      bump(kinds, k, KIND_LABEL[k], add);
      const ts = townSlug(path);
      if (ts) bump(towns, ts, words(ts), add, path);
      cur.leads++;
    } else if (l.t >= prevStart) prev.leads++;
  }
  const max = (a: number[]) => { const m = Math.max(...a); return m > 0 ? a.indexOf(m) : null; };
  return {
    days: raw.days,
    totals: { cur, prev, prevOk: raw.tapsFrom <= prevStart && raw.leadsFrom <= prevStart },
    partial: raw.tapsFrom > curStart || raw.leadsFrom > curStart,
    pages: [...pages.values()].sort(byTaps),
    kinds: [...kinds.values()].sort(byTaps),
    buttons: [...buttons.values()].sort(byTaps),
    towns: [...towns.values()].sort(byTaps),
    hours, weekdays, busiestHour: max(hours), busiestDay: max(weekdays), lateTaps: late, allTaps: all,
  };
}

/** Daily counts (India days, oldest first) for one page over the period. */
export function dailyFor(raw: RawSources, path: string, now = Date.now()): { day: string; wa: number; call: number; leads: number }[] {
  const start = istMidnight(now - (raw.days - 1) * DAY);
  const out = new Map<string, { day: string; wa: number; call: number; leads: number }>();
  for (let i = 0; i < raw.days; i++) { const k = istDayKey(start + i * DAY); out.set(k, { day: k, wa: 0, call: 0, leads: 0 }); }
  for (const t of raw.taps) if (t.t >= start && cleanPath(t.path) === path) { const r = out.get(istDayKey(t.t)); if (r) { if (t.ch === 'w') r.wa++; else r.call++; } }
  for (const l of raw.leads) if (l.t >= start && cleanPath(l.path) === path) { const r = out.get(istDayKey(l.t)); if (r) r.leads++; }
  return [...out.values()];
}

/** "up 5" / "down 3" / "the same", with both numbers. */
export function change(cur: number, prev: number): { dir: 'up' | 'down' | 'same'; text: string } {
  const dir = cur > prev ? 'up' : cur < prev ? 'down' : 'same';
  const text = dir === 'same' ? `Same as before (${prev})` : `${dir === 'up' ? 'Up' : 'Down'} ${Math.abs(cur - prev)}: ${cur} now, ${prev} before`;
  return { dir, text };
}
