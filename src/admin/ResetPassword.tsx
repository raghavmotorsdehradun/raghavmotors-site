import { useEffect, useState } from 'preact/hooks';
import { getStore, IS_DEMO } from './store';
import type { AdminStore } from './store/types';
import { Field, Notice, Spinner } from './ui';

/** Opened from an invite or "forgot password" email: set a new password, then go to /admin. */
export default function ResetPassword() {
  const [data, setData] = useState<AdminStore | null>(null);
  const [state, setState] = useState<'wait' | 'form' | 'expired' | 'done'>('wait');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<{ f?: 'pw' | 'pw2'; t: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getStore().then(async (d) => { setData(d); setState((await d.auth.waitForRecoverySession()) ? 'form' : 'expired'); }).catch(() => setState('expired'));
  }, []);

  async function submit(e: Event) {
    e.preventDefault();
    setErr(null);
    if (pw.length < 8) return setErr({ f: 'pw', t: 'Use at least 8 characters.' });
    if (pw !== pw2) return setErr({ f: 'pw2', t: 'The two passwords are not the same.' });
    setBusy(true);
    try { await data!.auth.setPassword(pw); setState('done'); }
    catch (x) { setErr({ t: (x as Error).message }); }
    finally { setBusy(false); }
  }

  return (
    <>
      {IS_DEMO && <div class="a-demo" role="note">Demo data, nothing is saved</div>}
      <main class="a-login" id="main">
        <h1 class="a-login-title">Set a new password</h1>
        {state === 'wait' && <Spinner label="Checking your link" />}
        {state === 'expired' && (
          <div class="a-login-form">
            <Notice tone="error">This link has expired or was already used. Ask for a new one on the log in page: tap "Forgot password?".</Notice>
            <a class="a-btn is-primary is-big" href="/admin">Go to log in</a>
          </div>
        )}
        {state === 'done' && (
          <div class="a-login-form">
            <Notice>{IS_DEMO ? 'Demo: nothing was changed.' : 'Your password is changed.'}</Notice>
            <a class="a-btn is-primary is-big" href="/admin">Go to the admin</a>
          </div>
        )}
        {state === 'form' && (
          <form class="a-login-form" onSubmit={submit} noValidate>
            <Field label="New password" id="rp-1" hint="At least 8 characters." error={err?.f === 'pw' ? err.t : null} right={<button type="button" class="a-textbtn" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>}>
              <input id="rp-1" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onInput={(e) => setPw((e.target as HTMLInputElement).value)} aria-invalid={err?.f === 'pw'} />
            </Field>
            <Field label="Type it again" id="rp-2" error={err?.f === 'pw2' ? err.t : null}>
              <input id="rp-2" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw2} onInput={(e) => setPw2((e.target as HTMLInputElement).value)} aria-invalid={err?.f === 'pw2'} />
            </Field>
            {err && !err.f && <Notice tone="error">{err.t}</Notice>}
            <button type="submit" class="a-btn is-primary is-big" disabled={busy}>{busy ? 'Please wait…' : 'Save password'}</button>
          </form>
        )}
      </main>
    </>
  );
}
