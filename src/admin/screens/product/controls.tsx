/** Small controls used only by the product editor. Self-contained so the editor does not depend on shell styles. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

const PATHS = {
  close: '<path d="M5 5l14 14M19 5L5 19"/>',
  back: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<path d="M4 5h16v14H4z"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  site: '<path d="M7 17L17 7M8 7h9v9"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
} as const;
export type PeIcon = keyof typeof PATHS;
export function Ic({ n, size = 20 }: { n: PeIcon; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: PATHS[n] }} />;
}

/** keepMounted: the body stays in the page while closed (hidden), so its state survives a collapse (Photos keeps its queue). */
export function Card({ id, title, summary, open, onToggle, children, keepMounted }: { id: string; title: string; summary?: string; open: boolean; onToggle: () => void; children: ComponentChildren; keepMounted?: boolean }) {
  return (
    <section class={'pe-card' + (open ? ' is-open' : '')} id={`pe-${id}`}>
      <h2>
        <button type="button" class="pe-card-head" aria-expanded={open} aria-controls={`pe-${id}-body`} onClick={onToggle}>
          <span class="pe-card-title">{title}</span>
          {summary && <span class="pe-card-sum">{summary}</span>}
          <span class="pe-card-chev"><Ic n="chevron" size={20} /></span>
        </button>
      </h2>
      {(open || keepMounted) && <div class="pe-card-body" id={`pe-${id}-body`} hidden={!open}>{children}</div>}
    </section>
  );
}

export function Field({ label, id, hint, error, right, children }: { label: string; id: string; hint?: ComponentChildren; error?: string | null; right?: ComponentChildren; children: ComponentChildren }) {
  return (
    <div class={'pe-field' + (error ? ' has-error' : '')}>
      <div class="pe-field-head">
        <label for={id}>{label}</label>
        {right}
      </div>
      {children}
      {error ? <div class="pe-error" role="alert">{error}</div> : hint ? <div class="pe-hint">{hint}</div> : null}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div class="pe-seg" role="radiogroup" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button type="button" role="radio" aria-checked={value === o.value} class={value === o.value ? 'is-on' : ''} onClick={() => onChange(o.value)}>
          {value === o.value && <Ic n="check" size={16} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SwitchRow({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div class="pe-switchrow">
      <div>
        <div class="pe-switchrow-l">{label}</div>
        {hint && <div class="pe-hint">{hint}</div>}
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={label} class={'pe-switch' + (on ? ' is-on' : '')} onClick={() => onChange(!on)}><span /></button>
    </div>
  );
}

/** Tags typed or pasted. A comma ends a typed tag; a paste is split on commas, spaces and new lines. */
export function ChipsInput({ id, values, onChange, placeholder }: { id: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState('');
  function commit(raw: string, splitSpaces = false) {
    const parts = raw.split(splitSpaces ? /[\s,;]+/ : /[,;\n]+/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    const next = [...values];
    for (const p of parts) if (!next.some((x) => x.toLowerCase() === p.toLowerCase())) next.push(p);
    onChange(next);
    setText('');
  }
  return (
    <div class="pe-chips">
      {values.length > 0 && (
        <ul class="pe-chiplist">
          {values.map((v, i) => (
            <li class="pe-chip">
              <span>{v}</span>
              <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((_, j) => j !== i))}><Ic n="close" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      <div class="pe-inline">
        <input
          id={id} type="text" value={text} placeholder={placeholder} autocomplete="off" autocapitalize="characters" enterkeyhint="done"
          onInput={(e) => {
            const v = (e.target as HTMLInputElement).value;
            if (/[,;\n]/.test(v)) commit(v);
            else setText(v);
          }}
          onPaste={(e) => {
            const t = e.clipboardData?.getData('text') ?? '';
            if (/[\s,;]/.test(t.trim())) { e.preventDefault(); commit(t, true); }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commit(text); }
          }}
          onBlur={() => commit(text)}
        />
        <button type="button" class="pe-btn is-sm" onClick={() => commit(text)} disabled={!text.trim()}>Add</button>
      </div>
    </div>
  );
}

/** Bottom sheet on a phone, centred dialog on a laptop. */
export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ComponentChildren; footer?: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', onKey);
    const opener = document.activeElement as HTMLElement | null;
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, []);
  return (
    <div class="pe-sheet-wrap" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="pe-sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div class="pe-sheet-head">
          <h3>{title}</h3>
          <button type="button" class="pe-iconbtn" aria-label="Close" onClick={onClose}><Ic n="close" /></button>
        </div>
        <div class="pe-sheet-body">{children}</div>
        {footer && <div class="pe-sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

export interface PickItem { value: string; label: string; sub?: string; tag?: string }

/** A searchable list in a sheet. `add` shows an "Add <typed>" row when nothing matches exactly. */
export function PickerSheet({ title, items, value, onPick, onClose, add, searchLabel = 'Search', empty = 'Nothing found.' }: {
  title: string; items: PickItem[]; value: string | null; onPick: (v: string) => void; onClose: () => void;
  add?: { label: (q: string) => string; run: (q: string) => void | Promise<void> }; searchLabel?: string; empty?: string;
}) {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? items.filter((i) => (i.label + ' ' + (i.sub ?? '')).toLowerCase().includes(t)) : items;
  }, [items, q]);
  const exact = items.some((i) => i.label.toLowerCase() === q.trim().toLowerCase());
  return (
    <Sheet title={title} onClose={onClose}>
      {items.length > 7 && (
        <div class="pe-search">
          <Ic n="search" size={18} />
          <input type="search" aria-label={searchLabel} placeholder={searchLabel} value={q} autocomplete="off" enterkeyhint="search" onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
        </div>
      )}
      {add && q.trim() && !exact && (
        <button type="button" class="pe-pickrow is-add" disabled={busy} onClick={async () => { setBusy(true); try { await add.run(q.trim()); } finally { setBusy(false); } }}>
          <Ic n="plus" size={18} /><span>{add.label(q.trim())}</span>
        </button>
      )}
      <ul class="pe-picklist" role="listbox" aria-label={title}>
        {shown.map((i) => (
          <li>
            <button type="button" role="option" aria-selected={i.value === value} class={'pe-pickrow' + (i.value === value ? ' is-on' : '')} onClick={() => onPick(i.value)}>
              <span class="pe-pickrow-main">{i.label}{i.sub && <small>{i.sub}</small>}</span>
              {i.tag && <span class="pe-tag">{i.tag}</span>}
              {i.value === value && <Ic n="check" size={18} />}
            </button>
          </li>
        ))}
      </ul>
      {shown.length === 0 && !(add && q.trim()) && <p class="pe-empty">{empty}</p>}
    </Sheet>
  );
}

/** Looks like a field, opens a picker. */
export function PickButton({ id, value, placeholder, onClick, invalid }: { id: string; value: string | null; placeholder: string; onClick: () => void; invalid?: boolean }) {
  return (
    <button type="button" id={id} class={'pe-pickbtn' + (value ? '' : ' is-empty') + (invalid ? ' is-invalid' : '')} aria-haspopup="dialog" onClick={onClick}>
      <span>{value || placeholder}</span>
      <Ic n="chevron" size={18} />
    </button>
  );
}

/** Up and down buttons for reorderable rows. */
export function MoveButtons({ index, count, onMove, what }: { index: number; count: number; onMove: (to: number) => void; what: string }) {
  return (
    <span class="pe-move">
      <button type="button" class="pe-iconbtn" aria-label={`Move ${what} up`} disabled={index === 0} onClick={() => onMove(index - 1)}><Ic n="up" size={18} /></button>
      <button type="button" class="pe-iconbtn" aria-label={`Move ${what} down`} disabled={index >= count - 1} onClick={() => onMove(index + 1)}><Ic n="down" size={18} /></button>
    </span>
  );
}

export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length || from === to) return arr;
  const next = arr.slice();
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it as T);
  return next;
}
