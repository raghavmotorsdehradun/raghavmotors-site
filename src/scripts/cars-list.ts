/**
 * The car list for the pickers (My car dialog, home "Find parts for your car"): makes with their
 * models from /api/cars, loaded once per page and cached in localStorage per site version
 * (<html data-v>): a new deploy changes the version and refetches. No version, private mode or
 * corrupt data: silently use the network.
 */
/** `top`: the same models, best known first, as indexes into `models` (which is A to Z). `logo`: small picture, if there is one. */
export type Make = { slug: string; name: string; logo?: string; models: [key: string, slug: string, name: string, years: string][]; top: number[] };

let makes: Promise<Make[]> | null = null;
const CARS_KEY = 'rm-cars';
const siteVersion = () => document.documentElement.dataset.v || '';
const readCachedMakes = (v: string): Make[] | null => {
  if (!v) return null;
  try {
    const raw = localStorage.getItem(CARS_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as { v?: unknown; makes?: unknown };
    return c && c.v === v && Array.isArray(c.makes) ? (c.makes as Make[]) : null;
  } catch { return null; }
};
const storeMakes = (v: string, m: Make[]) => {
  if (!v) return;
  try { localStorage.setItem(CARS_KEY, JSON.stringify({ v, makes: m })); } catch { /* private mode or full */ }
};

export const loadMakes = (): Promise<Make[]> =>
  (makes ??= (() => {
    const v = siteVersion();
    const cached = readCachedMakes(v);
    if (cached) return Promise.resolve(cached);
    // ?v: never the browser's copy from before a deploy
    return fetch(v ? `/api/cars?v=${encodeURIComponent(v)}` : '/api/cars', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { makes: Make[] }) => { storeMakes(v, d.makes); return d.makes; });
  })().catch((e) => { makes = null; throw e; }));
