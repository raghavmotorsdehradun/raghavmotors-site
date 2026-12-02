/** Small helpers shared by the admin screens. */

export function daysAgo(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

export function store<T>(key: string, fallback: T): { get(): T; set(v: T): void; clear(): void } {
  return {
    get() { try { const s = sessionStorage.getItem(key); return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; } },
    set(v) { try { sessionStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } },
    clear() { try { sessionStorage.removeItem(key); } catch { /* ignore */ } },
  };
}

export function swapAt<T>(list: T[], i: number, dir: -1 | 1): T[] {
  const next = [...list];
  const a = next[i], b = next[i + dir];
  if (a === undefined || b === undefined) return next;
  next[i] = b;
  next[i + dir] = a;
  return next;
}

export function moveTo<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x as T);
  return next;
}

/** "Tuesday 2 December" for the Home greeting. */
export function todayLine(d = new Date()): string {
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
