/** Small shared UI pieces: icons, switch, segmented control, field, toast host, confirm dialog. */
import { createContext } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { AdminData } from './data/types';

const PATHS = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  menu: '<path d="M3 8h18M3 16h18"/>',
  close: '<path d="M5 5l14 14M19 5L5 19"/>',
  back: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  site: '<path d="M7 17L17 7M8 7h9v9"/>',
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: PATHS[name] }} />
  );
}

/* ---------- app context ---------- */
export interface ToastOpts {
  text: string;
  tone?: 'ok' | 'error';
  action?: { label: string; run: () => void };
  ms?: number;
}
export interface ConfirmOpts {
  title: string;
  body?: string;
  ok: string;
  danger?: boolean;
}
export interface Ctx {
  data: AdminData;
  toast: (t: ToastOpts) => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
  go: (hash: string, replace?: boolean) => void;
  /** Called by screens when the data layer reports an expired login. */
  expired: () => void;
  storage: { bytes: number } | null;
}
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

/* ---------- controls ---------- */
export function Switch({ on, onChange, label, id, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; id?: string; disabled?: boolean }) {
  return (
    <button type="button" id={id} role="switch" aria-checked={on} aria-label={label} disabled={disabled} class={'a-switch' + (on ? ' is-on' : '')} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

export function SwitchRow({ label, hint, on, onChange, disabled }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div class="a-switchrow">
      <div>
        <div class="a-switchrow-l">{label}</div>
        {hint && <div class="a-hint">{hint}</div>}
      </div>
      <div class="a-switchrow-r">
        <span class="a-switchrow-state" aria-hidden="true">{on ? 'On' : 'Off'}</span>
        <Switch on={on} onChange={onChange} label={label} disabled={disabled} />
      </div>
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div class="a-seg" role="radiogroup" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button type="button" role="radio" aria-checked={value === o.value} class={value === o.value ? 'is-on' : ''} onClick={() => onChange(o.value)}>
          {value === o.value && <Icon name="check" size={16} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, id, hint, error, children, right }: { label: string; id: string; hint?: string; error?: string | null; children: ComponentChildren; right?: ComponentChildren }) {
  return (
    <div class={'a-field' + (error ? ' has-error' : '')}>
      <div class="a-field-head">
        <label for={id}>{label}</label>
        {right}
      </div>
      {children}
      {error ? (
        <div class="a-error" id={id + '-err'} role="alert">{error}</div>
      ) : (
        hint && <div class="a-hint" id={id + '-hint'}>{hint}</div>
      )}
    </div>
  );
}

export function Notice({ tone = 'info', children, action }: { tone?: 'info' | 'error' | 'warn'; children: ComponentChildren; action?: { label: string; run: () => void } }) {
  return (
    <div class={'a-notice is-' + tone} role={tone === 'error' ? 'alert' : 'status'}>
      <div>{children}</div>
      {action && <button type="button" class="a-textbtn" onClick={action.run}>{action.label}</button>}
    </div>
  );
}

/** Dark brand band used on the login, offline and no-access screens. */
export function BrandBand() {
  return <div class="a-band"><span class="a-brand"><img src="/logo-mark.svg" alt="" width="40" height="40" />Raghav Motors</span></div>;
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <div class="a-loading" role="status">{label}…</div>;
}

export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/* ---------- toast host + confirm host ---------- */
export function useToasts() {
  const [toast, setToast] = useState<(ToastOpts & { n: number }) | null>(null);
  const timer = useRef<number>();
  const show = (t: ToastOpts) => {
    clearTimeout(timer.current);
    setToast({ ...t, n: Date.now() });
    timer.current = window.setTimeout(() => setToast(null), t.ms ?? (t.tone === 'error' ? 8000 : t.action ? 7000 : 4500));
  };
  const node = toast && (
    <div class={'a-toast' + (toast.tone === 'error' ? ' is-error' : '')} role={toast.tone === 'error' ? 'alert' : 'status'} key={toast.n}>
      <span>{toast.text}</span>
      {toast.action && (
        <button type="button" onClick={() => { toast.action!.run(); setToast(null); }}>{toast.action.label}</button>
      )}
      <button type="button" class="a-toast-x" aria-label="Dismiss" onClick={() => setToast(null)}><Icon name="close" size={16} /></button>
    </div>
  );
  return { show, node };
}

export function useConfirm() {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const ask = (o: ConfirmOpts) => new Promise<boolean>((resolve) => setState({ ...o, resolve }));
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
  const node = state && <ConfirmDialog {...state} onClose={close} />;
  return { ask, node };
}

function ConfirmDialog({ title, body, ok, danger, onClose }: ConfirmOpts & { onClose: (v: boolean) => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    cancel.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(false); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); prev?.focus?.(); };
  }, []);
  return (
    <div class="a-modal" onClick={(e) => { if (e.target === e.currentTarget) onClose(false); }}>
      <div class="a-dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby={body ? 'dlg-b' : undefined}>
        <h2 id="dlg-t">{title}</h2>
        {body && <p id="dlg-b">{body}</p>}
        <div class="a-dialog-btns">
          <button type="button" class="a-btn" ref={cancel} onClick={() => onClose(false)}>Cancel</button>
          <button type="button" class={'a-btn ' + (danger ? 'is-danger-solid' : 'is-primary')} onClick={() => onClose(true)}>{ok}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- tiny helpers ---------- */
export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function Thumb({ src, name, size = 56 }: { src: string | null; name: string; size?: number }) {
  return (
    <div class="a-thumb" style={{ width: size + 'px', height: size + 'px' }}>
      {src ? <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" /> : <span>No photo</span>}
      <span class="sr-only">{src ? `Photo of ${name}` : `${name} has no photo`}</span>
    </div>
  );
}

