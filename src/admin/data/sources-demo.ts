/** Demo taps and leads for "Where enquiries come from": made up, the same every time. Nothing is saved. */
import { DAY, istMidnight, MAX_LEADS, MAX_TAPS, type Days, type LeadPoint, type RawSources, type SourcesApi, type TapPoint } from './sources-lib';

/** Small deterministic random numbers (mulberry32), so the demo looks the same on every visit. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickW = <T,>(r: () => number, items: [T, number][]): T => {
  const sum = items.reduce((s, [, w]) => s + w, 0);
  let x = r() * sum;
  for (const [v, w] of items) { if ((x -= w) < 0) return v; }
  return items[items.length - 1]![0];
};

// Share of taps by hour of day (India time): shop hours, an evening peak and a thin late-night tail (jump start).
const HOUR_W = [3, 2.5, 1.5, 1, 0.3, 0.3, 0.6, 1.2, 2.5, 6, 12, 15, 13, 11, 10, 11, 13, 16, 17, 14, 8, 5, 4.5, 4];
const DAY_W = [1, 0.95, 1, 1, 1.05, 1.35, 1.15]; // Monday first
const TOWNS = ['mussoorie', 'doiwala', 'haridwar', 'uttarkashi', 'pauri-garhwal', 'rishikesh'];

export function makeDemoSources(): SourcesApi {
  let slugs = ['sample-front-brake-pad-set', 'sample-oil-filter', 'sample-wiper-blade-set', 'sample-car-battery', 'sample-fog-lamp-set'];
  const cache = new Map<number, RawSources>();

  function make(days: Days): RawSources {
    const now = Date.now();
    const from = now - days * 2 * DAY;
    const r = rng(days * 7919 + slugs.length);
    const pages: [string, number][] = [
      ['/', 22], ['/jump-start', 9], ['/workshops', 5], ['/delivery', 4], ['/car-battery', 7], ['/contact', 5],
      ['/categories', 3], ['/category/brakes', 4], ['/category/batteries', 4], ['/cars/maruti-suzuki/swift', 3], ['/cars/hyundai/i20', 2], ['/brands/bosch', 2],
      ['/services/ac-service', 2], ['/articles/when-to-change-brake-pads', 3], ['/articles/topic/batteries', 1],
      ...TOWNS.map((t, i): [string, number] => [`/delivery/${t}`, 4 - i * 0.5]),
      ...slugs.map((s, i): [string, number] => [`/part/${s}`, 14 - i * 1.5]),
    ];
    const src = (path: string): string => {
      if (path === '/jump-start') return pickW(r, [['jump_start', 8], ['sticky_bar', 2]]);
      if (path.startsWith('/part/')) return pickW(r, [['product', 7], ['sticky_bar', 3], ['cant_find', 1]]);
      if (path === '/workshops') return pickW(r, [['workshops', 6], ['sticky_bar', 2]]);
      if (path === '/contact') return pickW(r, [['contact', 6], ['header', 2]]);
      if (path === '/') return pickW(r, [['home', 5], ['header', 3], ['sticky_bar', 3]]);
      return pickW(r, [['sticky_bar', 6], ['header', 3], ['cant_find', 2], ['other', 2]]);
    };
    const taps: TapPoint[] = [];
    const total = Math.min(MAX_TAPS, Math.round(days * 2 * 24));
    // Walk day by day so busy weekdays and a slow rise over time both show.
    for (let d = 0; d < days * 2; d++) {
      const dayStart = from + d * DAY;
      const wd = (new Date(dayStart + 19_800_000).getUTCDay() + 6) % 7;
      const growth = 0.75 + (d / (days * 2)) * 0.5;
      const n = Math.round((total / (days * 2)) * DAY_W[wd]! * growth * (0.8 + r() * 0.4));
      for (let i = 0; i < n; i++) {
        const h = pickW(r, HOUR_W.map((w, k): [number, number] => [k, w]));
        const t = istMidnight(dayStart) + h * 3_600_000 + Math.floor(r() * 3_600_000);
        if (t > now || t < from) continue;
        let path = pickW(r, pages);
        // Late-night taps are mostly jump start.
        if ((h >= 22 || h < 5) && r() < 0.55) path = '/jump-start';
        taps.push({ t, ch: r() < 0.72 ? 'w' : 'c', src: src(path), path });
      }
    }
    taps.sort((a, b) => b.t - a.t);
    const leads: LeadPoint[] = [];
    for (const tp of taps) {
      if (r() < 0.07) {
        const path = tp.path;
        const type = path === '/jump-start' ? 'jump_start' : path === '/workshops' ? 'workshop' : path.startsWith('/part/') ? 'product' : r() < 0.5 ? 'part_request' : 'other';
        leads.push({ t: tp.t, type, src: 'form', path });
      }
    }
    return { days, from, taps: taps.slice(0, MAX_TAPS), leads: leads.slice(0, MAX_LEADS), tapsFrom: from, leadsFrom: from, tapsCapped: false, leadsCapped: false, at: now };
  }

  return {
    demoSeed(s: string[]) { if (s.length) { slugs = s.slice(0, 8); cache.clear(); } },
    async load(days, force) {
      await new Promise((r) => setTimeout(r, 150));
      if (force) cache.delete(days);
      let v = cache.get(days);
      if (!v) cache.set(days, (v = make(days)));
      return v;
    },
  };
}
