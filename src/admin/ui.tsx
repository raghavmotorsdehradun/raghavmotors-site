/** Small shared UI pieces: icons, switch, segmented control, field, toast host, confirm dialog. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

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
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  box: '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  low: '<path d="M4 20h16"/><path d="M6 20v-4M10 20v-7M14 20V9M18 20V5"/><path d="M5 5l4 4"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
  reply: '<path d="M10 8L4 13l6 5"/><path d="M4 13h10a6 6 0 0 1 6 6"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  drag: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10 6.2A9 9 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.7M6.3 7.6A17 17 0 0 0 2 12s4 7 10 7c1.5 0 2.900-.4 4.100-1"/>',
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


/* ---------- sheet (bottom sheet on a phone, centred panel on a laptop) ---------- */
export function Sheet({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ComponentChildren; foot?: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; prev?.focus?.(); };
  }, []);
  return (
    <div class="a-modal is-sheet" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="a-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div class="a-sheet-head">
          <h2>{title}</h2>
          <button type="button" class="a-iconbtn" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div class="a-sheet-body">{children}</div>
        {foot && <div class="a-sheet-foot">{foot}</div>}
      </div>
    </div>
  );
}

export const STATUS_LABEL = { published: 'Published', hidden: 'Hidden', discontinued: 'Discontinued' } as const;

export function StatusChip({ status }: { status: 'published' | 'hidden' | 'discontinued' }) {
  return <span class={'a-status-chip is-' + status}>{STATUS_LABEL[status]}</span>;
}

