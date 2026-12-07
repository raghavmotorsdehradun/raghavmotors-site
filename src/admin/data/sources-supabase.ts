/**
 * Real data for "Where enquiries come from". Reads enquiry_taps (page, button, kind, time only) and the
 * saved leads (time, kind, page) straight from Supabase, newest first, 1,000 rows per request (the most
 * PostgREST returns), up to MAX_TAPS taps and MAX_LEADS leads. Counting happens in the browser. Admins only (RLS).
 */
import { run } from './errors';
import { getClient } from '../store/client';
import { DAY, MAX_LEADS, MAX_TAPS, type Days, type LeadPoint, type RawSources, type SourcesApi, type TapPoint } from './sources-lib';

const STEP = 1000;
const FRESH_MS = 5 * 60_000;

export function makeSupabaseSources(): SourcesApi {
  const cache = new Map<number, RawSources>();
  const inflight = new Map<number, Promise<RawSources>>();

  /** Pages through one table, newest first, until the window is read or `max` rows are held. */
  async function pull<T>(table: string, cols: string, since: string, max: number, mapRow: (r: Record<string, unknown>) => T, tweak?: (q: any) => any) {
    const c = await getClient();
    const out: T[] = [];
    let capped = false;
    for (let from = 0; from < max; from += STEP) {
      const to = Math.min(from + STEP, max) - 1;
      let q = c.from(table).select(cols).gte('created_at', since).order('created_at', { ascending: false });
      if (tweak) q = tweak(q);
      const rows = ((await run<any>(() => q.range(from, to))) as Record<string, unknown>[]);
      for (const r of rows) out.push(mapRow(r));
      if (rows.length < to - from + 1) return { out, capped };
    }
    // Held `max` rows and the last page was full: there may be older rows still inside the window.
    capped = true;
    return { out, capped };
  }

  async function fetchAll(days: Days): Promise<RawSources> {
    const now = Date.now();
    const from = now - days * 2 * DAY;
    const since = new Date(from).toISOString();
    const [t, l] = await Promise.all([
      pull<TapPoint>('enquiry_taps', 'created_at,channel,source,page_path', since, MAX_TAPS, (r) => ({
        t: Date.parse(String(r.created_at)), ch: r.channel === 'call' ? 'c' : 'w', src: String(r.source ?? 'other'), path: String(r.page_path ?? '/'),
      })),
      pull<LeadPoint>('enquiries', 'created_at,type,source,page_path', since, MAX_LEADS, (r) => ({
        t: Date.parse(String(r.created_at)), type: String(r.type ?? 'other'), src: String(r.source ?? 'form'), path: String(r.page_path ?? '/'),
      }), (q) => q.eq('suspect', false)),
    ]);
    const oldest = (rows: { t: number }[], capped: boolean) => (capped && rows.length ? Math.min(...rows.map((x) => x.t)) : from);
    return {
      days, from, taps: t.out, leads: l.out,
      tapsFrom: oldest(t.out, t.capped), leadsFrom: oldest(l.out, l.capped),
      tapsCapped: t.capped, leadsCapped: l.capped, at: now,
    };
  }

  return {
    async load(days, force) {
      const hit = cache.get(days);
      if (hit && !force && Date.now() - hit.at < FRESH_MS) return hit;
      let p = inflight.get(days);
      if (!p) {
        p = fetchAll(days).then((v) => { cache.set(days, v); return v; }).finally(() => inflight.delete(days));
        inflight.set(days, p);
      }
      return p;
    },
  };
}
