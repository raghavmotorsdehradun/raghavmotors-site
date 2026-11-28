// Local stand-in for the Supabase API gateway. node:http only, no dependencies.
//   /rest/v1/*     -> PostgREST (real RLS, real grants)
//   /auth/v1/*     -> STUB: two fixed local users, HS256 tokens (not GoTrue)
//   /storage/v1/*  -> minimal on-disk implementation under .local-backend/storage/
//                     Public buckets: anyone reads; admin/service write.
//                     PRIVATE bucket enquiry-photos: uploads, reads and signed
//                     URLs are decided by the REAL storage.objects policies, run
//                     in Postgres as the caller's role (like the Storage server).
// LOCAL ONLY. Never expose this beyond 127.0.0.1.
import http from 'node:http';
import { readFileSync, mkdirSync, writeFileSync, existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname, resolve, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { sign, verify, tokenFor, USERS } from './jwt.mjs';

const dir = process.env.LB_DIR;                         // .local-backend
const port = Number(process.env.LB_PORT || 54321);
const upstream = { host: '127.0.0.1', port: Number(process.env.LB_POSTGREST_PORT || 54322) };
const secrets = JSON.parse(readFileSync(join(dir, 'secrets.json'), 'utf8'));
const storageRoot = join(dir, 'storage');
// Mirror uploads into the stand-in storage.objects table, like the real Storage
// server does, so find_orphan_files() and the weekly Worker can be tested locally.
const dbUrl = process.env.LB_DATABASE_URL;
function mirror(sqlText, vars) {
  if (!dbUrl) return;
  const args = ['-X', '-q', '-v', 'ON_ERROR_STOP=1'];
  for (const [k, v] of Object.entries(vars)) args.push('-v', `${k}=${v}`);
  // Values are passed as psql variables and quoted with :'name', never pasted into SQL.
  execFileSync('psql', [...args, dbUrl], { input: sqlText, stdio: ['pipe', 'ignore', 'pipe'] });
}

// Run SQL in Postgres AS THE CALLER (role + JWT claims, like PostgREST and the
// Storage server do), so storage.objects RLS decides. Returns { ok, out, err }.
function dbAs(claims, sqlText, vars) {
  if (!dbUrl) return { ok: false, err: 'LB_DATABASE_URL not set' };
  const role = ['anon', 'authenticated', 'service_role'].includes(claims?.role) ? claims.role : 'anon';
  const args = ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-v', `r=${role}`, '-v', `c=${JSON.stringify(claims || { role: 'anon' })}`];
  for (const [k, v] of Object.entries(vars)) args.push('-v', `${k}=${v}`);
  const script = `begin;\nselect set_config('request.jwt.claims', :'c', true) \\g /dev/null\nset local role :"r";\n${sqlText}\ncommit;\n`;
  try {
    const out = execFileSync('psql', [...args, dbUrl], { input: script, stdio: ['pipe', 'pipe', 'pipe'] }).toString();
    return { ok: true, out: out.trim() };
  } catch (e) {
    return { ok: false, err: String(e.stderr || e.message) };
  }
}

// Same limits as supabase/migrations/20261128000400_storage.sql and ..0600_enquiries.sql
const BUCKETS = {
  'product-images': { max: 400000, mime: ['image/webp', 'image/jpeg'] },
  'site-images': { max: 600000, mime: ['image/webp', 'image/jpeg', 'image/svg+xml', 'image/png'] },
  'enquiry-photos': { max: 400000, mime: ['image/webp', 'image/jpeg'], private: true },
};
const PASSWORDS = { 'admin@local.test': secrets.adminPassword, 'visitor@local.test': secrets.visitorPassword };

const isLocalOrigin = (o) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(o || '');

function cors(req, res) {
  const o = req.headers.origin;
  if (isLocalOrigin(o)) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Expose-Headers', 'content-range, content-location, x-total-count');
}

function json(req, res, status, body, extra = {}) {
  cors(req, res);
  res.writeHead(status, { 'content-type': 'application/json', ...extra });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function readBody(req, limit = 5_000_000) {
  return new Promise((ok, fail) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > limit) { fail(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => ok(Buffer.concat(chunks)));
    req.on('error', fail);
  });
}

function bearer(req) {
  const a = req.headers.authorization || '';
  if (/^bearer /i.test(a)) return a.slice(7).trim();
  return null;
}

// Claims of the caller: Bearer token, else a JWT apikey, else plain anon.
function callerClaims(req) {
  const t = bearer(req) || (typeof req.headers.apikey === 'string' && req.headers.apikey.split('.').length === 3 ? req.headers.apikey : null);
  if (!t) return { role: 'anon' };
  return verify(t, secrets.jwtSecret);   // null = bad or expired token
}

// ---------------------------------------------------------------- REST
function proxyRest(req, res, path) {
  const headers = { ...req.headers, host: `${upstream.host}:${upstream.port}` };
  delete headers.origin; delete headers.referer;
  // Supabase's gateway treats a bare apikey as the bearer token.
  if (!headers.authorization && typeof headers.apikey === 'string' && headers.apikey.split('.').length === 3) {
    headers.authorization = `Bearer ${headers.apikey}`;
  }
  const up = http.request({ ...upstream, method: req.method, path, headers }, (ur) => {
    const h = { ...ur.headers };
    for (const k of Object.keys(h)) if (k.startsWith('access-control-')) delete h[k];
    cors(req, res);
    res.writeHead(ur.statusCode, h);
    ur.pipe(res);
  });
  up.on('error', (e) => json(req, res, 502, { message: `PostgREST not reachable: ${e.message}` }));
  req.pipe(up);
}

async function isAdmin(token) {
  // Real check against admin_users through PostgREST, with the caller's own token (RLS: admins read admins).
  const claims = verify(token, secrets.jwtSecret);
  if (!claims || claims.role !== 'authenticated') return false;
  return new Promise((ok) => {
    http.get({ ...upstream, path: '/admin_users?select=user_id', headers: { authorization: `Bearer ${token}` } }, (r) => {
      const c = []; r.on('data', (d) => c.push(d));
      r.on('end', () => { try { ok(r.statusCode === 200 && JSON.parse(Buffer.concat(c)).some((x) => x.user_id === claims.sub)); } catch { ok(false); } });
    }).on('error', () => ok(false));
  });
}

// ---------------------------------------------------------------- AUTH (stub)
function userObj(u, kind) {
  return { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: '2026-01-01T00:00:00Z',
    app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' };
}
function session(kind) {
  const ttl = 3600; const now = Math.floor(Date.now() / 1000);
  const refresh = sign({ typ: 'refresh', kind, iat: now, exp: now + 30 * 86400 }, secrets.jwtSecret);
  return { access_token: tokenFor(kind, secrets.jwtSecret, ttl), token_type: 'bearer', expires_in: ttl, expires_at: now + ttl,
    refresh_token: refresh, user: userObj(USERS[kind], kind) };
}
const authErr = (req, res, status, code, msg) => json(req, res, status, { code: status, error_code: code, msg, error: code, error_description: msg });

async function handleAuth(req, res, url) {
  const p = url.pathname.replace(/^\/auth\/v1/, '');
  if (p === '/token' && req.method === 'POST') {
    let b = {};
    try { b = JSON.parse((await readBody(req)).toString() || '{}'); } catch { return authErr(req, res, 400, 'bad_json', 'Invalid JSON'); }
    const grant = url.searchParams.get('grant_type');
    if (grant === 'password') {
      const kind = Object.keys(USERS).find((k) => USERS[k].email === String(b.email || '').toLowerCase());
      if (!kind || PASSWORDS[USERS[kind].email] !== b.password) return authErr(req, res, 400, 'invalid_credentials', 'Invalid login credentials');
      return json(req, res, 200, session(kind));
    }
    if (grant === 'refresh_token') {
      const c = verify(b.refresh_token, secrets.jwtSecret);
      if (!c || c.typ !== 'refresh' || !USERS[c.kind]) return authErr(req, res, 400, 'refresh_token_not_found', 'Invalid Refresh Token');
      return json(req, res, 200, session(c.kind));
    }
    return authErr(req, res, 400, 'unsupported_grant_type', 'Only password and refresh_token grants exist in the local stub');
  }
  if (p === '/user' && req.method === 'GET') {
    const c = verify(bearer(req), secrets.jwtSecret);
    const kind = c && Object.keys(USERS).find((k) => USERS[k].id === c.sub);
    if (!kind) return authErr(req, res, 401, 'bad_jwt', 'invalid JWT');
    return json(req, res, 200, userObj(USERS[kind]));
  }
  if (p === '/logout' && req.method === 'POST') { cors(req, res); res.writeHead(204); return res.end(); }
  if (p === '/settings') return json(req, res, 200, { external: { email: true }, disable_signup: true, mailer_autoconfirm: false });
  return authErr(req, res, 501, 'not_implemented_locally', `Local auth stub: ${req.method} ${url.pathname} is not implemented (sign-up, recovery, invite, OTP, OAuth are not available locally)`);
}

// ---------------------------------------------------------------- STORAGE
function placeholder(bucket, path) {
  const name = path.split('/').pop();
  const label = name.replace(/[<>&"']/g, '');
  let h = 0; for (const ch of path) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect width="400" height="400" fill="hsl(${hue} 8% 88%)"/><circle cx="200" cy="190" r="86" fill="none" stroke="hsl(${hue} 8% 45%)" stroke-width="10"/><circle cx="200" cy="190" r="14" fill="hsl(${hue} 8% 45%)"/><text x="200" y="350" font-family="monospace" font-size="16" text-anchor="middle" fill="hsl(${hue} 8% 35%)">SAMPLE PHOTO</text><text x="200" y="372" font-family="monospace" font-size="11" text-anchor="middle" fill="hsl(${hue} 8% 35%)">${label}</text></svg>`;
}
const MIME_BY_EXT = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml' };

function safePath(bucket, path) {
  const root = join(storageRoot, bucket);
  const full = resolve(root, path);
  if (!full.startsWith(root + sep)) return null;
  return { root, full };
}

function walk(root, rel = '') {
  const out = [];
  const base = join(root, rel);
  if (!existsSync(base)) return out;
  for (const n of readdirSync(base)) {
    const r = rel ? `${rel}/${n}` : n;
    const st = statSync(join(root, r));
    if (st.isDirectory()) out.push(...walk(root, r)); else out.push({ name: r, size: st.size, mtime: st.mtime });
  }
  return out;
}

const notFound = (req, res) => json(req, res, 400, { statusCode: '404', error: 'not_found', message: 'Object not found' });

function sendFile(req, res, full, cache) {
  cors(req, res);
  res.writeHead(200, { 'content-type': MIME_BY_EXT[full.split('.').pop().toLowerCase()] || 'application/octet-stream', 'cache-control': cache });
  return res.end(req.method === 'HEAD' ? undefined : readFileSync(full));
}

// Can this caller SELECT the object (RLS)? Used for private reads and signing.
function canRead(claims, bucket, name) {
  const r = dbAs(claims, `select count(*) from storage.objects where bucket_id = :'b' and name = :'n';`, { b: bucket, n: name });
  return r.ok && r.out === '1';
}

const signToken = (bucket, name, expiresIn) => {
  const now = Math.floor(Date.now() / 1000);
  return sign({ url: `${bucket}/${name}`, iat: now, exp: now + Math.max(1, Math.min(Number(expiresIn) || 60, 7 * 86400)) }, secrets.jwtSecret);
};
const signedPath = (bucket, name, expiresIn) => `/object/sign/${bucket}/${name.split('/').map(encodeURIComponent).join('/')}?token=${signToken(bucket, name, expiresIn)}`;

// Private buckets: everything goes through the caller's own RLS.
async function handlePrivate(req, res, url, p) {
  let m;
  // Signed URL download: GET /object/sign/<bucket>/<path>?token=...
  if ((m = p.match(/^\/object\/sign\/([^/]+)\/(.+)$/)) && (req.method === 'GET' || req.method === 'HEAD')) {
    const [, bucket, name] = m;
    const c = verify(url.searchParams.get('token'), secrets.jwtSecret);
    if (!c || c.url !== `${bucket}/${name}`) return json(req, res, 400, { statusCode: '400', error: 'InvalidJWT', message: 'invalid signature or expired' });
    const sp = safePath(bucket, name);
    if (!sp || !existsSync(sp.full)) return notFound(req, res);
    return sendFile(req, res, sp.full, 'private, max-age=60');
  }
  const claims = callerClaims(req);
  if (!claims) return json(req, res, 400, { statusCode: '403', error: 'Unauthorized', message: 'invalid JWT' });

  // Create signed URLs: POST /object/sign/<bucket>/<path> {expiresIn} or /object/sign/<bucket> {expiresIn, paths}
  if ((m = p.match(/^\/object\/sign\/([^/]+)(?:\/(.+))?$/)) && req.method === 'POST') {
    const [, bucket, one] = m;
    const b = JSON.parse((await readBody(req)).toString() || '{}');
    if (one) {
      if (!canRead(claims, bucket, one)) return notFound(req, res);
      return json(req, res, 200, { signedURL: signedPath(bucket, one, b.expiresIn) });
    }
    const out = (b.paths || []).map((path) => canRead(claims, bucket, path)
      ? { error: null, path, signedURL: signedPath(bucket, path, b.expiresIn) }
      : { error: 'Either the object does not exist or you do not have access to it', path, signedURL: null });
    return json(req, res, 200, out);
  }

  // Public URL of a private bucket: refused, like the real server.
  if ((m = p.match(/^\/object\/public\/([^/]+)\/(.+)$/))) return json(req, res, 400, { statusCode: '404', error: 'not_found', message: 'Bucket not found' });

  // Authenticated download: GET /object/authenticated/<bucket>/<path> or /object/<bucket>/<path>
  if ((m = p.match(/^\/object\/(?:authenticated\/)?([^/]+)\/(.+)$/)) && (req.method === 'GET' || req.method === 'HEAD')) {
    const [, bucket, name] = m;
    const sp = safePath(bucket, name);
    if (!sp || !existsSync(sp.full) || !canRead(claims, bucket, name)) return notFound(req, res);
    return sendFile(req, res, sp.full, 'private, no-store');
  }

  // List: POST /object/list/<bucket> {prefix}. Rows the caller may SELECT.
  if ((m = p.match(/^\/object\/list\/([^/]+)$/)) && req.method === 'POST') {
    const bucket = m[1];
    const b = JSON.parse((await readBody(req)).toString() || '{}');
    const pre = String(b.prefix || '').replace(/^\/+/, '').replace(/([^/])$/, '$1/');
    const r = dbAs(claims, `select coalesce(json_agg(json_build_object('name', substr(name, length(:'p') + 1), 'id', id, 'created_at', created_at, 'updated_at', updated_at, 'last_accessed_at', last_accessed_at, 'metadata', metadata) order by name), '[]') from storage.objects where bucket_id = :'b' and name like :'p' || '%';`, { b: bucket, p: pre === '/' ? '' : pre });
    if (!r.ok) return json(req, res, 400, { statusCode: '400', error: 'error', message: r.err.split('\n')[0] });
    return json(req, res, 200, JSON.parse(r.out || '[]'));
  }

  // Delete: DELETE /object/<bucket> {prefixes}. Only rows RLS lets the caller delete.
  if ((m = p.match(/^\/object\/([^/]+)$/)) && req.method === 'DELETE') {
    const bucket = m[1];
    const b = JSON.parse((await readBody(req)).toString() || '{}');
    const removed = [];
    for (const name of b.prefixes || []) {
      const sp = safePath(bucket, name); if (!sp) continue;
      const r = dbAs(claims, `delete from storage.objects where bucket_id = :'b' and name = :'n' returning name;`, { b: bucket, n: name });
      if (r.ok && r.out) { if (existsSync(sp.full)) rmSync(sp.full); removed.push({ name, bucket_id: bucket }); }
    }
    return json(req, res, 200, removed);
  }

  // Upload: POST (new) or PUT/x-upsert (overwrite, needs an UPDATE policy: none exists).
  if ((m = p.match(/^\/object\/([^/]+)\/(.+)$/)) && (req.method === 'POST' || req.method === 'PUT')) {
    const [, bucket, name] = m;
    const cfg = BUCKETS[bucket];
    const got = await readUpload(req, res); if (!got) return;
    const { data, mime } = got;
    if (data.length > cfg.max) return json(req, res, 413, { statusCode: '413', error: 'Payload too large', message: `The object exceeded the maximum allowed size (${cfg.max} bytes)` });
    if (!cfg.mime.includes(mime)) return json(req, res, 415, { statusCode: '415', error: 'invalid_mime_type', message: `mime type ${mime} is not supported` });
    const sp = safePath(bucket, name); if (!sp) return json(req, res, 400, { message: 'invalid path' });
    const upsert = req.method === 'PUT' || req.headers['x-upsert'] === 'true';
    const r = dbAs(claims, `insert into storage.objects (bucket_id, name, metadata) values (:'b', :'n', jsonb_build_object('size', :'s'::bigint, 'mimetype', :'m'))${upsert ? ` on conflict (bucket_id, name) do update set metadata = excluded.metadata, updated_at = now()` : ''};`,
      { b: bucket, n: name, s: data.length, m: mime });
    if (!r.ok) {
      if (/duplicate key/.test(r.err)) return json(req, res, 400, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
      if (/row-level security|permission denied/.test(r.err)) return json(req, res, 400, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' });
      return json(req, res, 400, { statusCode: '400', error: 'error', message: r.err.split('\n')[0] });
    }
    mkdirSync(dirname(sp.full), { recursive: true }); writeFileSync(sp.full, data);
    return json(req, res, 200, { Id: `${bucket}/${name}`, Key: `${bucket}/${name}` });
  }
  return json(req, res, 501, { statusCode: '501', error: 'not_implemented_locally', message: `Local storage stub: ${req.method} ${p} is not implemented for private buckets` });
}

// Body of an upload: raw bytes, or supabase-js's FormData with one file part.
async function readUpload(req, res) {
  const ct = (req.headers['content-type'] || '').split(';')[0];
  if (ct !== 'multipart/form-data') return { data: await readBody(req, 2_000_000), mime: ct };
  const raw = await readBody(req, 2_000_000);
  const boundary = '--' + /boundary=(.+)$/.exec(req.headers['content-type'])[1];
  const sepB = Buffer.from(boundary);
  let start = raw.indexOf(sepB) + sepB.length;
  let end = raw.indexOf(sepB, start);
  while (end > -1) {
    const part = raw.subarray(start + 2, end - 2);
    const hdrEnd = part.indexOf('\r\n\r\n');
    const hdr = part.subarray(0, hdrEnd).toString();
    if (/filename=/.test(hdr)) return { data: part.subarray(hdrEnd + 4), mime: (/content-type:\s*([^\r\n]+)/i.exec(hdr) || [])[1] };
    start = end + sepB.length; end = raw.indexOf(sepB, start);
  }
  json(req, res, 400, { statusCode: '400', error: 'invalid_request', message: 'no file in multipart body' });
  return null;
}

const bucketOf = (p) => {
  const m = p.match(/^\/object\/(?:(?:public|authenticated|sign|list)\/)?([^/]+)/);
  return m ? m[1] : null;
};

async function handleStorage(req, res, url) {
  const p = decodeURIComponent(url.pathname.replace(/^\/storage\/v1/, ''));
  let m;
  if (BUCKETS[bucketOf(p)]?.private) return handlePrivate(req, res, url, p);
  // Public read: any path returns a placeholder unless a real file was uploaded.
  if ((m = p.match(/^\/object\/(?:public\/)?([^/]+)\/(.+)$/)) && (req.method === 'GET' || req.method === 'HEAD') && (p.startsWith('/object/public/') || !p.startsWith('/object/list/'))) {
    const [, bucket, path] = m;
    if (!BUCKETS[bucket]) return json(req, res, 404, { statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' });
    const sp = safePath(bucket, path);
    cors(req, res);
    res.setHeader('cache-control', 'public, max-age=3600');
    if (sp && existsSync(sp.full) && statSync(sp.full).isFile()) {
      res.writeHead(200, { 'content-type': MIME_BY_EXT[sp.full.split('.').pop().toLowerCase()] || 'application/octet-stream', 'cache-control': 'public, max-age=3600' });
      return res.end(req.method === 'HEAD' ? undefined : readFileSync(sp.full));
    }
    const svg = placeholder(bucket, path);
    res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=3600', 'x-local-placeholder': '1' });
    return res.end(req.method === 'HEAD' ? undefined : svg);
  }

  // Everything below is admin only, or the service role (the weekly Worker):
  // real Supabase Storage lets the service key bypass storage RLS.
  const token = bearer(req);
  const svc = token && verify(token, secrets.jwtSecret)?.role === 'service_role';
  if (!token || !(svc || (await isAdmin(token)))) return json(req, res, 403, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy (admin only)' });

  if ((m = p.match(/^\/object\/list\/([^/]+)$/)) && req.method === 'POST') {
    const bucket = m[1]; if (!BUCKETS[bucket]) return json(req, res, 404, { message: 'Bucket not found' });
    const b = JSON.parse((await readBody(req)).toString() || '{}');
    const prefix = (b.prefix || '').replace(/^\/+/, '');
    const pre = prefix && !prefix.endsWith('/') ? prefix + '/' : prefix;
    const files = walk(join(storageRoot, bucket)).filter((f) => f.name.startsWith(pre));
    const seen = new Map();
    for (const f of files) {
      const rest = f.name.slice(pre.length); const first = rest.split('/')[0];
      if (rest.includes('/')) { if (!seen.has(first)) seen.set(first, { name: first, id: null, updated_at: null, created_at: null, last_accessed_at: null, metadata: null }); }
      else seen.set(first, { name: first, id: first, updated_at: f.mtime.toISOString(), created_at: f.mtime.toISOString(), last_accessed_at: f.mtime.toISOString(), metadata: { size: f.size, mimetype: MIME_BY_EXT[first.split('.').pop()] || 'application/octet-stream' } });
    }
    const all = [...seen.values()].sort((a, c) => a.name.localeCompare(c.name));
    return json(req, res, 200, all.slice(b.offset || 0, (b.offset || 0) + (b.limit || 100)));
  }

  if ((m = p.match(/^\/object\/([^/]+)$/)) && req.method === 'DELETE') {
    const bucket = m[1]; if (!BUCKETS[bucket]) return json(req, res, 404, { message: 'Bucket not found' });
    const b = JSON.parse((await readBody(req)).toString() || '{}');
    const removed = [];
    for (const pre of b.prefixes || []) {
      const sp = safePath(bucket, pre);
      if (sp && existsSync(sp.full) && statSync(sp.full).isFile()) { rmSync(sp.full); removed.push({ name: pre, bucket_id: bucket }); }
      if (sp) mirror(`delete from storage.objects where bucket_id = :'b' and name = :'n';`, { b: bucket, n: pre });
    }
    return json(req, res, 200, removed);
  }

  if ((m = p.match(/^\/object\/([^/]+)\/(.+)$/)) && (req.method === 'POST' || req.method === 'PUT')) {
    const [, bucket, path] = m;
    const cfg = BUCKETS[bucket]; if (!cfg) return json(req, res, 404, { statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' });
    const got = await readUpload(req, res); if (!got) return;
    const { data, mime } = got;
    if (data.length > cfg.max) return json(req, res, 413, { statusCode: '413', error: 'Payload too large', message: `The object exceeded the maximum allowed size (${cfg.max} bytes)` });
    if (!cfg.mime.includes(mime)) return json(req, res, 415, { statusCode: '415', error: 'invalid_mime_type', message: `mime type ${mime} is not supported` });
    const sp = safePath(bucket, path); if (!sp) return json(req, res, 400, { message: 'invalid path' });
    if (existsSync(sp.full) && req.method === 'POST' && req.headers['x-upsert'] !== 'true') return json(req, res, 400, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
    mkdirSync(dirname(sp.full), { recursive: true }); writeFileSync(sp.full, data);
    mirror(`insert into storage.objects (bucket_id, name, metadata) values (:'b', :'n', jsonb_build_object('size', :'s'::bigint, 'mimetype', :'m'))
            on conflict (bucket_id, name) do update set metadata = excluded.metadata, updated_at = now();`, { b: bucket, n: path, s: data.length, m: mime });
    return json(req, res, 200, { Id: `${bucket}/${path}`, Key: `${bucket}/${path}` });
  }

  return json(req, res, 501, { statusCode: '501', error: 'not_implemented_locally', message: `Local storage stub: ${req.method} ${p} is not implemented (only public GET, upload, list, remove; private buckets also signed URLs)` });
}

// ---------------------------------------------------------------- server
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (req.method === 'OPTIONS') {
      cors(req, res);
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || 'authorization, apikey, content-type, x-client-info, prefer, range, accept-profile, content-profile, x-upsert',
        'Access-Control-Max-Age': '600',
      });
      return res.end();
    }
    if (url.pathname.startsWith('/rest/v1/') || url.pathname === '/rest/v1') return proxyRest(req, res, url.pathname.replace(/^\/rest\/v1/, '') + url.search);
    if (url.pathname.startsWith('/auth/v1/')) return await handleAuth(req, res, url);
    if (url.pathname.startsWith('/storage/v1/')) return await handleStorage(req, res, url);
    if (url.pathname === '/health') return json(req, res, 200, { ok: true });
    json(req, res, 404, { message: 'Local Supabase stand-in: unknown path ' + url.pathname });
  } catch (e) {
    json(req, res, 500, { message: String(e && e.message || e) });
  }
}).listen(port, '127.0.0.1', () => console.log(`local supabase proxy on http://127.0.0.1:${port}`));
