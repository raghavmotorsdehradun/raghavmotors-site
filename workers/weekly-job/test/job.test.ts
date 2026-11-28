import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import worker, { runJob, MAX_SUBREQUESTS, SUBREQUEST_GUARD, type Env } from '../src/index';

const NOW = Date.parse('2026-11-29T00:00:00Z');
const URL_ = 'https://abc.supabase.co';
const JWT = 'aaa.bbb.ccc';
const env = (o: Partial<Env> = {}): Env => ({ SUPABASE_URL: URL_, SUPABASE_SERVICE_ROLE_KEY: JWT, ...o });

interface Mock {
  purgePaths: string[];
  /** What find_orphan_files returns (the SQL suite tests which files qualify). */
  orphanPaths: string[];
  /** What find_expired_enquiry_photos returns. */
  enquiryPaths: string[];
  enquiryDeleted: string[];
  storageBytes: unknown;
  failOn?: (method: string, path: string, body: any) => Response | undefined;
  calls: { method: string; path: string; headers: Headers; body: any }[];
  deleted: string[];
}

const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json' } });

/** Fake Supabase: the three RPCs, keep-alive and the Storage delete call. Anything else is a 500. */
function makeMock(init: Partial<Mock> = {}) {
  const m: Mock = { purgePaths: [], orphanPaths: [], enquiryPaths: [], enquiryDeleted: [], storageBytes: 0, calls: [], deleted: [], ...init };
  const fn = vi.fn(async (input: string | URL | Request, req?: RequestInit) => {
    const u = new URL(String(input));
    const method = req?.method ?? 'GET';
    const body = req?.body ? JSON.parse(String(req.body)) : undefined;
    const headers = new Headers(req?.headers);
    const path = u.pathname + u.search;
    m.calls.push({ method, path, headers, body });
    const forced = m.failOn?.(method, path, body);
    if (forced) return forced;

    if (u.pathname === '/rest/v1/shop_settings' && method === 'GET') return json([{ id: 1 }]);
    if (u.pathname === '/rest/v1/rpc/purge_old_data' && method === 'POST') return json(m.purgePaths.map((storage_path) => ({ storage_path })));
    if (u.pathname === '/rest/v1/rpc/find_orphan_files' && method === 'POST')
      return json(m.orphanPaths.slice(0, body?.p_limit ?? 500).map((storage_path) => ({ storage_path })));
    if (u.pathname === '/rest/v1/rpc/find_expired_enquiry_photos' && method === 'POST')
      return json(m.enquiryPaths.slice(0, body?.p_limit ?? 500).map((storage_path) => ({ storage_path })));
    if (u.pathname === '/storage/v1/object/enquiry-photos' && method === 'DELETE') {
      m.enquiryDeleted.push(...body.prefixes);
      return json(body.prefixes.map((name: string) => ({ name })));
    }
    if (u.pathname === '/rest/v1/rpc/storage_used_bytes' && method === 'POST') return json(m.storageBytes);
    if (u.pathname === '/storage/v1/object/product-images' && method === 'DELETE') {
      m.deleted.push(...body.prefixes);
      return json(body.prefixes.map((name: string) => ({ name })));
    }
    return new Response('unexpected ' + method + ' ' + path, { status: 500 });
  });
  return { m, fn };
}

const run = (mock: ReturnType<typeof makeMock>, e: Env = env(), extra = {}) =>
  runJob(e, { fetch: mock.fn as unknown as typeof fetch, now: () => NOW, ...extra });
const step = (s: Awaited<ReturnType<typeof runJob>>, n: string) => s.steps.find((x) => x.step === n)!;
const enqPaths = (n: number) =>
  Array.from({ length: n }, (_, i) => `1e000000-0000-4000-8000-${String(Math.floor(i / 5)).padStart(12, '0')}/${(i % 5) + 1}.webp`);
const paths = (n: number, pre = 'products/p') => Array.from({ length: n }, (_, i) => `${pre}${i}/x-1200.webp`);

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('happy path', () => {
  it('runs all five steps with exactly 5 calls when there is nothing to delete', async () => {
    const mock = makeMock({ storageBytes: 150_000 });
    const s = await run(mock);
    expect(s.ok).toBe(true);
    expect(s.steps.map((x) => x.step)).toEqual(['keepAlive', 'purge', 'orphans', 'enquiryPhotos', 'storage']);
    expect(mock.m.calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      'GET /rest/v1/shop_settings?select=id&limit=1',
      'POST /rest/v1/rpc/purge_old_data',
      'POST /rest/v1/rpc/find_orphan_files',
      'POST /rest/v1/rpc/find_expired_enquiry_photos',
      'POST /rest/v1/rpc/storage_used_bytes',
    ]);
    expect(mock.m.calls[2]!.body).toEqual({ p_limit: 500 });
    expect(mock.m.calls[0]!.headers.get('apikey')).toBe(JWT);
    expect(mock.m.calls[0]!.headers.get('authorization')).toBe(`Bearer ${JWT}`);
    expect(mock.m.calls[3]!.body).toEqual({ p_limit: 500 });
    expect(s.subrequests).toBe(5);
    expect(mock.m.deleted).toEqual([]);
    expect(console.log).toHaveBeenCalledTimes(1);
    expect(JSON.parse((console.log as any).mock.calls[0][0])).toMatchObject({ ok: true, subrequests: 5 });
  });

  it('sb_secret_ keys are sent as apikey only, no Authorization header', async () => {
    const mock = makeMock();
    await run(mock, env({ SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_abcdef123' }));
    expect(mock.m.calls.length).toBeGreaterThan(0);
    for (const c of mock.m.calls) {
      expect(c.headers.get('apikey')).toBe('sb_secret_abcdef123');
      expect(c.headers.has('authorization')).toBe(false);
    }
  });

  it('the key never appears in the log summary', async () => {
    const mock = makeMock({ failOn: (_m, p) => (p.startsWith('/rest/v1/shop_settings') ? new Response('nope', { status: 500 }) : undefined) });
    await run(mock);
    const logged = JSON.stringify([...(console.error as any).mock.calls, ...(console.log as any).mock.calls]);
    expect(logged).not.toContain(JWT);
  });
});

describe('subrequest budget (Cloudflare free plan: 50 per invocation)', () => {
  it('MAX_SUBREQUESTS is 25 and the guard sits between it and 50', () => {
    expect(MAX_SUBREQUESTS).toBe(25);
    expect(SUBREQUEST_GUARD).toBeGreaterThan(MAX_SUBREQUESTS);
    expect(SUBREQUEST_GUARD).toBeLessThan(50);
  });

  it('worst case (12,000 purge paths, 3,000 orphans, 4,000 expired customer photos) stays at 25 calls', async () => {
    // 2,000 products x 6 photos x 2 files, all purged in one week, plus 3,000 orphans,
    // plus 800 enquiries x 5 photos expiring in the same week.
    const mock = makeMock({ purgePaths: paths(12_000), orphanPaths: paths(3_000, 'products/o'), enquiryPaths: enqPaths(4_000), storageBytes: 900_000_000 });
    const s = await run(mock);
    expect(mock.m.calls.length).toBe(25);
    expect(s.subrequests).toBe(25);
    expect(step(s, 'enquiryPhotos')).toMatchObject({ ok: true, found: 500, deleted: 500, capped: true });
    expect(mock.m.calls.length).toBeLessThan(50);
    expect(step(s, 'purge')).toMatchObject({ ok: true, files: 12_000, deleted: 1000, deferred: 11_000 });
    expect(step(s, 'orphans')).toMatchObject({ ok: true, found: 500, deleted: 500, capped: true });
    expect(s.ok).toBe(true);
  });

  it('the number of calls does not grow with the catalogue: no listing, no paging', async () => {
    const mock = makeMock({ storageBytes: 1 });
    await run(mock);
    expect(mock.m.calls.some((c) => c.path.includes('/object/list/'))).toBe(false);
    expect(mock.m.calls.some((c) => c.path.startsWith('/rest/v1/product_images'))).toBe(false);
  });
});

describe('purge', () => {
  it('deletes the returned paths in batches of 100 with the right body', async () => {
    const p = paths(250);
    const mock = makeMock({ purgePaths: p });
    const s = await run(mock);
    const dels = mock.m.calls.filter((c) => c.method === 'DELETE');
    expect(dels.map((d) => d.body.prefixes.length)).toEqual([100, 100, 50]);
    expect(dels[0]!.path).toBe('/storage/v1/object/product-images');
    expect(dels.flatMap((d) => d.body.prefixes)).toEqual(p);
    expect(step(s, 'purge')).toMatchObject({ ok: true, files: 250, deleted: 250, failed: 0, deferred: 0 });
  });

  it('caps purge deletes at 1,000 a run; the rest is left for the orphan step', async () => {
    const mock = makeMock({ purgePaths: paths(1_234) });
    const s = await run(mock);
    expect(mock.m.deleted).toHaveLength(1000);
    expect(mock.m.deleted).toEqual(paths(1_234).slice(0, 1000));
    expect(step(s, 'purge')).toMatchObject({ ok: true, deferred: 234 });
  });

  it('never deletes a purge path outside products/', async () => {
    const mock = makeMock({ purgePaths: ['products/a/1.webp', 'banner/x.webp', '../etc'] });
    const s = await run(mock);
    expect(mock.m.deleted).toEqual(['products/a/1.webp']);
    expect(step(s, 'purge').deferred).toBe(2);
  });

  it('no paths means no delete call', async () => {
    const mock = makeMock();
    await run(mock);
    expect(mock.m.calls.some((c) => c.method === 'DELETE')).toBe(false);
  });

  it('partial delete failure: other batches still go, step fails, counts are exact', async () => {
    const mock = makeMock({
      purgePaths: paths(230),
      failOn: (method, _p, body) => (method === 'DELETE' && body.prefixes[0] === 'products/p100/x-1200.webp' ? new Response('boom', { status: 500 }) : undefined),
    });
    const s = await run(mock);
    expect(mock.m.deleted).toHaveLength(130); // batches 1 and 3 succeeded
    expect(step(s, 'purge')).toMatchObject({ ok: false, deleted: 130, failed: 100 });
    expect(step(s, 'purge').error).toContain('100 file(s) not deleted');
    expect(s.ok).toBe(false);
    expect(step(s, 'orphans').ok).toBe(true); // later steps ran
    expect(step(s, 'storage').ok).toBe(true);
  });

  it('a malformed purge response deletes nothing and fails the step', async () => {
    const mock = makeMock({ failOn: (_m, p) => (p.includes('purge_old_data') ? json([{ storage_path: 'products/a.webp' }, { nope: 1 }]) : undefined) });
    const s = await run(mock);
    expect(mock.m.deleted).toEqual([]);
    expect(step(s, 'purge')).toMatchObject({ ok: false });
    expect(step(s, 'purge').error).toContain('unexpected row');
  });
});

describe('orphans', () => {
  it('deletes exactly what find_orphan_files returns, in batches, asking for at most 500', async () => {
    const o = paths(150, 'products/orph');
    const mock = makeMock({ orphanPaths: o });
    const s = await run(mock);
    expect(mock.m.calls.find((c) => c.path === '/rest/v1/rpc/find_orphan_files')!.body).toEqual({ p_limit: 500 });
    expect(mock.m.deleted).toEqual(o);
    expect(mock.m.calls.filter((c) => c.method === 'DELETE').map((d) => d.body.prefixes.length)).toEqual([100, 50]);
    expect(step(s, 'orphans')).toMatchObject({ ok: true, found: 150, deleted: 150, capped: false });
  });

  it('aborts, deleting nothing, if the orphan lookup fails', async () => {
    const mock = makeMock({ failOn: (_m, p) => (p.includes('find_orphan_files') ? new Response('db down', { status: 503 }) : undefined) });
    const s = await run(mock);
    expect(mock.m.calls.some((c) => c.method === 'DELETE')).toBe(false);
    expect(step(s, 'orphans')).toMatchObject({ ok: false });
    expect(step(s, 'orphans').error).toContain('HTTP 503');
    expect(s.ok).toBe(false);
  });

  it('aborts, deleting nothing, if the lookup answers with something that is not a list of paths', async () => {
    for (const bad of [{ message: 'x' }, [{ storage_path: 1 }], [null], 'products/a.webp']) {
      const mock = makeMock({ failOn: (_m, p) => (p.includes('find_orphan_files') ? json(bad) : undefined) });
      const s = await run(mock);
      expect(mock.m.deleted).toEqual([]);
      expect(step(s, 'orphans').ok).toBe(false);
    }
  });

  it('never deletes outside products/, even if the database returned such a path', async () => {
    const mock = makeMock({ orphanPaths: ['products/a/1.webp', 'banner/x.webp', 'products'] });
    const s = await run(mock);
    expect(mock.m.deleted).toEqual(['products/a/1.webp']);
    expect(step(s, 'orphans')).toMatchObject({ skipped_outside_prefix: 2 });
  });

  it('a failed delete of orphans is reported and fails the run', async () => {
    const mock = makeMock({
      orphanPaths: paths(10, 'products/o'),
      failOn: (m) => (m === 'DELETE' ? new Response('no', { status: 500 }) : undefined),
    });
    const s = await run(mock);
    expect(step(s, 'orphans')).toMatchObject({ ok: false, deleted: 0, failed: 10 });
    expect(s.ok).toBe(false);
  });
});

describe('enquiry photos (private bucket, 90-day retention)', () => {
  it('deletes exactly what find_expired_enquiry_photos returns, from enquiry-photos only, in batches of 100', async () => {
    const mock = makeMock({ enquiryPaths: enqPaths(230) });
    const s = await run(mock);
    expect(step(s, 'enquiryPhotos')).toMatchObject({ ok: true, found: 230, deleted: 230, failed: 0, capped: false });
    const dels = mock.m.calls.filter((c) => c.method === 'DELETE');
    expect(dels.map((c) => c.path)).toEqual(Array(3).fill('/storage/v1/object/enquiry-photos'));
    expect(dels.map((c) => c.body.prefixes.length)).toEqual([100, 100, 30]);
    expect(mock.m.enquiryDeleted).toEqual(enqPaths(230));
    expect(mock.m.deleted).toEqual([]); // nothing from product-images
  });

  it('never deletes a name that is not <enquiry uuid>/<file>', async () => {
    const good = enqPaths(1)[0]!;
    const mock = makeMock({ enquiryPaths: [good, 'products/p1/x-1200.webp', '', 'abc/1.webp', '1e000000-0000-4000-8000-000000000001/a/b.webp', '1E000000-0000-4000-8000-000000000001/1.webp'].filter(Boolean) });
    const s = await run(mock);
    expect(mock.m.enquiryDeleted).toEqual([good]);
    expect(step(s, 'enquiryPhotos')).toMatchObject({ ok: true, found: 5, skipped_bad_path: 4, deleted: 1 });
  });

  it('a failed lookup deletes nothing and fails the run; the other steps still run', async () => {
    const mock = makeMock({ orphanPaths: ['products/a/1.webp'], failOn: (_m, p) => (p.includes('find_expired_enquiry_photos') ? new Response('err', { status: 500 }) : undefined) });
    const s = await run(mock);
    expect(step(s, 'enquiryPhotos').ok).toBe(false);
    expect(mock.m.enquiryDeleted).toEqual([]);
    expect(step(s, 'orphans').ok && step(s, 'storage').ok).toBe(true);
    expect(s.ok).toBe(false);
  });

  it('a malformed lookup answer deletes nothing', async () => {
    const mock = makeMock({ failOn: (_m, p) => (p.includes('find_expired_enquiry_photos') ? json({ storage_path: 'x' }) : undefined) });
    const s = await run(mock);
    expect(step(s, 'enquiryPhotos').ok).toBe(false);
    expect(mock.m.calls.some((c) => c.path.includes('enquiry-photos'))).toBe(false);
  });

  it('a failed delete batch is reported, the next batch still goes', async () => {
    let n = 0;
    const mock = makeMock({ enquiryPaths: enqPaths(150), failOn: (m, p) => (m === 'DELETE' && p.includes('enquiry-photos') && n++ === 0 ? new Response('no', { status: 500 }) : undefined) });
    const s = await run(mock);
    expect(step(s, 'enquiryPhotos')).toMatchObject({ ok: false, deleted: 50, failed: 100 });
    expect(mock.m.enquiryDeleted).toHaveLength(50);
  });
});

describe('failure isolation', () => {
  it('Supabase fully down: every step reports failure, none throws mid-run, run is failed', async () => {
    const fn = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    const s = await runJob(env(), { fetch: fn as unknown as typeof fetch, now: () => NOW });
    expect(s.ok).toBe(false);
    expect(s.steps).toHaveLength(5);
    expect(s.steps.every((x) => !x.ok && x.error!.includes('fetch failed'))).toBe(true);
    expect(fn).toHaveBeenCalledTimes(5);
  });

  it('keep-alive failing does not stop the other steps', async () => {
    const mock = makeMock({ failOn: (_m, p) => (p.startsWith('/rest/v1/shop_settings') ? new Response('', { status: 500 }) : undefined) });
    const s = await run(mock);
    expect(step(s, 'keepAlive').ok).toBe(false);
    expect(['purge', 'orphans', 'enquiryPhotos', 'storage'].every((n) => step(s, n).ok)).toBe(true);
    expect(s.ok).toBe(false);
  });

  it('purge RPC failing does not stop orphans or storage', async () => {
    const mock = makeMock({ orphanPaths: ['products/a/1.webp'], failOn: (_m, p) => (p.includes('purge_old_data') ? new Response('err', { status: 500 }) : undefined) });
    const s = await run(mock);
    expect(step(s, 'purge').ok).toBe(false);
    expect(step(s, 'orphans').ok && step(s, 'storage').ok).toBe(true);
    expect(mock.m.deleted).toEqual(['products/a/1.webp']);
  });

  it('scheduled() throws when a step failed, resolves when all ok', async () => {
    const ctx = { waitUntil: () => {} } as unknown as ExecutionContext;
    const bad = vi.fn(async () => new Response('x', { status: 500 }));
    vi.stubGlobal('fetch', bad);
    await expect(worker.scheduled({} as ScheduledController, env(), ctx)).rejects.toThrow(/weekly job failed in: keepAlive, purge, orphans, enquiryPhotos, storage/);
    const good = makeMock();
    vi.stubGlobal('fetch', good.fn);
    await expect(worker.scheduled({} as ScheduledController, env(), ctx)).resolves.toBeUndefined();
    vi.unstubAllGlobals();
  });
});

describe('storage check (1 MB = 1,000,000 bytes)', () => {
  it('no warning at or below the threshold, MB computed with 1,000,000 bytes', async () => {
    const s = await run(makeMock({ storageBytes: 800_000_000 }));
    expect(step(s, 'storage')).toMatchObject({ bytes: 800_000_000, mb: 800, warning: false });
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('warns above the default 800 MB (log only)', async () => {
    const s = await run(makeMock({ storageBytes: 800_100_000 }));
    expect(step(s, 'storage')).toMatchObject({ mb: 800.1, warning: true, emailed: false, ok: true });
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it('accepts a bigint returned as a JSON string', async () => {
    const s = await run(makeMock({ storageBytes: '123000000' }));
    expect(step(s, 'storage')).toMatchObject({ mb: 123, ok: true });
  });

  it('a nonsense storage answer fails the step', async () => {
    const s = await run(makeMock({ storageBytes: { x: 1 } }));
    expect(step(s, 'storage').ok).toBe(false);
  });

  it('respects STORAGE_WARN_MB', async () => {
    const s = await run(makeMock({ storageBytes: 100_000_000 }), env({ STORAGE_WARN_MB: '50' }));
    expect(step(s, 'storage').warning).toBe(true);
  });

  it('email is OFF by default, even with the binding and addresses configured', async () => {
    const sendEmail = vi.fn(async () => {});
    const configured = env({ SEND_EMAIL: { send: async () => {} }, ALERT_EMAIL: 'a@b.c', ALERT_FROM: 'noreply@b.c' });
    const s = await run(makeMock({ storageBytes: 900_000_000 }), configured, { sendEmail });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(step(s, 'storage')).toMatchObject({ warning: true, emailed: false, ok: true });
  });

  it('with ALERT_EMAIL_ENABLED="true" it sends; a send failure fails the step', async () => {
    const sendEmail = vi.fn(async () => {});
    const on = env({ ALERT_EMAIL_ENABLED: 'true', SEND_EMAIL: { send: async () => {} }, ALERT_EMAIL: 'a@b.c', ALERT_FROM: 'noreply@b.c' });
    let s = await run(makeMock({ storageBytes: 900_000_000 }), on, { sendEmail });
    expect(sendEmail).toHaveBeenCalledOnce();
    expect(step(s, 'storage')).toMatchObject({ emailed: true, ok: true });

    const failing = vi.fn(async () => {
      throw new Error('smtp no');
    });
    s = await run(makeMock({ storageBytes: 900_000_000 }), on, { sendEmail: failing });
    expect(step(s, 'storage')).toMatchObject({ ok: false });
    expect(step(s, 'storage').error).toContain('email failed');
  });
});

describe('configuration and surface', () => {
  it('missing secret gives a clear error and makes no request', async () => {
    const mock = makeMock();
    await expect(run(mock, env({ SUPABASE_SERVICE_ROLE_KEY: '' }))).rejects.toThrow(/SUPABASE_SERVICE_ROLE_KEY secret is not set.*wrangler secret put/);
    expect(mock.fn).not.toHaveBeenCalled();
  });

  it('missing or invalid URL gives a clear error', async () => {
    await expect(run(makeMock(), env({ SUPABASE_URL: '' }))).rejects.toThrow(/SUPABASE_URL is not set/);
    await expect(run(makeMock(), env({ SUPABASE_URL: 'not a url' }))).rejects.toThrow(/not a valid URL/);
  });

  it('trailing slash on the URL is tolerated', async () => {
    const mock = makeMock();
    await run(mock, env({ SUPABASE_URL: URL_ + '/' }));
    expect(mock.fn.mock.calls[0]![0]).toBe(`${URL_}/rest/v1/shop_settings?select=id&limit=1`);
  });

  it('fetch handler is 404 and runs no job', async () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    const res = await worker.fetch();
    expect(res.status).toBe(404);
    expect(spy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
