import { useState } from 'preact/hooks';
import type { AdminStore } from './store/types';
import { AppError } from './data/errors';
import { BrandBand, Field, Notice } from './ui';

export function Login({ store, notice, onDone }: { store: AdminStore; notice?: string | null; onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ field?: 'email' | 'pw'; text: string } | null>(null);
  const [mode, setMode] = useState<'login' | 'forgot' | 'sent'>('login');

  async function submit(e: Event) {
    e.preventDefault();
    setErr(null);
    if (!email.trim()) return setErr({ field: 'email', text: 'Type your email address.' });
    if (mode === 'forgot') {
      setBusy(true);
      try {
        await store.auth.sendReset(email);
        setMode('sent');
      } catch (x) {
        setErr({ text: (x as AppError).message });
      } finally { setBusy(false); }
      return;
    }
    if (!pw) return setErr({ field: 'pw', text: 'Type your password.' });
    setBusy(true);
    try {
      await store.auth.signIn(email, pw);
      onDone();
    } catch (x) {
      setErr({ text: (x as AppError).message });
      setBusy(false);
    }
  }

  return (
    <>
    <BrandBand />
    <main class="a-login" id="main">
      <h1 class="a-login-title">Admin log in</h1>
      <p class="a-login-sub">Log in to change products and shop details.</p>
      {notice && <Notice tone="warn">{notice}</Notice>}

      {mode === 'sent' ? (
        <div class="a-login-form">
          <Notice>
            {store.mode === 'demo'
              ? 'Demo: no email is sent. In the real panel a reset link goes to your email.'
              : 'If that email has a login, a reset link is on its way. Open it on this phone. It can take a few minutes.'}
          </Notice>
          <button type="button" class="a-btn" onClick={() => { setMode('login'); setErr(null); }}>Back to log in</button>
        </div>
      ) : (
        <form class="a-login-form" onSubmit={submit} noValidate>
          <Field label="Email" id="lg-email" error={err?.field === 'email' ? err.text : null}>
            <input id="lg-email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autocorrect="off" spellcheck={false} value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} aria-invalid={err?.field === 'email'} aria-describedby={err?.field === 'email' ? 'lg-email-err' : undefined} />
          </Field>
          {mode === 'login' && (
            <Field label="Password" id="lg-pw" error={err?.field === 'pw' ? err.text : null} right={<button type="button" class="a-textbtn" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>}>
              <input id="lg-pw" type={show ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" autocorrect="off" value={pw} onInput={(e) => setPw((e.target as HTMLInputElement).value)} aria-invalid={err?.field === 'pw'} aria-describedby={err?.field === 'pw' ? 'lg-pw-err' : undefined} />
            </Field>
          )}
          {err && !err.field && <Notice tone="error">{err.text}</Notice>}
          <button type="submit" class="a-btn is-primary is-big" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Send reset link'}
          </button>
          {/* No "Forgot password?": the admin logins are login-only addresses with no mailbox (garv, 2026-12-06). */}
          {mode !== 'login' && (
            <button type="button" class="a-textbtn a-center" onClick={() => { setMode('login'); setErr(null); }}>Back to log in</button>
          )}
          {store.mode === 'demo' && mode === 'login' && <p class="a-hint a-center">Demo: any email and password will do.</p>}
        </form>
      )}
    </main>
    </>
  );
}

export function NoAdmin({ onOut }: { onOut: () => void }) {
  return (
    <>
    <BrandBand />
    <main class="a-login" id="main">
      <h1 class="a-login-title">No admin access</h1>
      <div class="a-login-form">
        <Notice tone="error">This account has no admin access. Log in with the shop's admin email, or ask Raghav to add you.</Notice>
        <button type="button" class="a-btn is-primary is-big" onClick={onOut}>Sign out</button>
      </div>
    </main>
    </>
  );
}
