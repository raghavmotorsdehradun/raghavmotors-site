// Tiny HS256 JWT helper (node:crypto only). LOCAL ONLY: the secret comes from
// .local-backend/secrets.json, which is generated at first start and gitignored.
// CLI:  node jwt.mjs <secretsFile> anon|service|admin|visitor [ttlSeconds]
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const b64u = (b) => Buffer.from(b).toString('base64url');

export const USERS = {
  admin: { id: '00000000-0000-4000-8000-0000000000a1', email: 'admin@local.test' },
  visitor: { id: '00000000-0000-4000-8000-0000000000b2', email: 'visitor@local.test' },
};

export function sign(payload, secret) {
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify(payload));
  const s = createHmac('sha256', secret).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${s}`;
}

export function verify(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const expect = createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest();
  const got = Buffer.from(parts[2], 'base64url');
  if (got.length !== expect.length || !timingSafeEqual(got, expect)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    if (payload.exp && payload.exp < Date.now() / 1000) return null;
    return payload;
  } catch { return null; }
}

export function tokenFor(kind, secret, ttl = 3600) {
  const now = Math.floor(Date.now() / 1000);
  if (kind === 'anon') return sign({ role: 'anon', iss: 'supabase-local', iat: now, exp: now + 10 * 365 * 86400 }, secret);
  if (kind === 'service') return sign({ role: 'service_role', iss: 'supabase-local', iat: now, exp: now + 10 * 365 * 86400 }, secret);
  const u = USERS[kind];
  if (!u) throw new Error(`unknown token kind ${kind}`);
  return sign({ aud: 'authenticated', role: 'authenticated', iss: 'supabase-local', sub: u.id, email: u.email, iat: now, exp: now + ttl }, secret);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , file, kind, ttl] = process.argv;
  const secrets = JSON.parse(readFileSync(file, 'utf8'));
  process.stdout.write(tokenFor(kind, secrets.jwtSecret, ttl ? Number(ttl) : undefined) + '\n');
}
