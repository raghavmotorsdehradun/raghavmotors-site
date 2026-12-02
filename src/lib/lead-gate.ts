/**
 * Server side of the lead gate (used by /api/lead only): reads the Worker's secrets and verifies a
 * Cloudflare Turnstile token. Never imported by browser code.
 */

export interface GateEnv {
  /** Only for tests: a local stand-in for Cloudflare's siteverify. Unset in production. */
  verifyUrl: string;
  turnstileSecret: string;
  leadGateSecret: string;
}

type Env = Record<string, unknown> | undefined;

/** Runtime secrets: Cloudflare runtime env first, then process env (dev, tests), then Vite's server env. */
export function readGateEnv(locals: unknown): GateEnv {
  const rt = (locals as { runtime?: { env?: Env } } | undefined)?.runtime?.env;
  const pick = (k: string): string => {
    const v = rt?.[k] ?? (typeof process !== 'undefined' ? process.env?.[k] : undefined) ?? (import.meta.env as Record<string, unknown>)[k];
    return typeof v === 'string' ? v.trim() : '';
  };
  return { verifyUrl: pick('TURNSTILE_VERIFY_URL') || VERIFY_URL, turnstileSecret: pick('TURNSTILE_SECRET'), leadGateSecret: pick('LEAD_GATE_SECRET') };
}

export const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export type Verdict = 'ok' | 'drop' | 'suspect';

/**
 * ok       Cloudflare says the token is good.
 * drop     Cloudflare says the token is wrong (a bot): the lead is thrown away.
 * suspect  no token, an expired/used one, or Cloudflare could not be asked: kept, but marked.
 */
export async function verifyTurnstile(secret: string, token: string | null, ip: string | null, verifyUrl = VERIFY_URL): Promise<Verdict> {
  if (!token) return 'suspect';
  try {
    const body = new URLSearchParams({ secret, response: token.slice(0, 2048) });
    if (ip) body.set('remoteip', ip);
    const r = await fetch(verifyUrl, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(2000),
    });
    if (!r.ok) return 'suspect';
    const j = (await r.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (j.success) return 'ok';
    const codes = j['error-codes'] ?? [];
    // Only a token Cloudflare calls invalid is treated as a bot. A used/expired token, a wrong site
    // secret or any other error is our side or a slow visitor: keep the lead, marked.
    return codes.includes('invalid-input-response') ? 'drop' : 'suspect';
  } catch {
    return 'suspect';
  }
}
