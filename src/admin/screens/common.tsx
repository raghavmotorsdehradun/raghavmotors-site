import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { AppError } from '../data/errors';

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ComponentChildren }) {
  return (
    <div class="a-pagehead">
      <div>
        <h1 class="a-h1">{title}</h1>
        {sub && <p class="a-pagesub">{sub}</p>}
      </div>
      {actions && <div class="a-pagehead-actions">{actions}</div>}
    </div>
  );
}

/** A public page's address. On admin.<domain> the path "/" is the admin itself, so send it to the main site. */
export function siteHref(path: string): string {
  const h = location.hostname.toLowerCase();
  return h.startsWith('admin.') ? `${location.protocol}//${h.slice('admin.'.length)}${path}` : path;
}

/** Reads and writes the part after "?" of the hash, without adding history entries (Back keeps the filters). */
export function readQuery(): URLSearchParams {
  const h = location.hash;
  const i = h.indexOf('?');
  return new URLSearchParams(i >= 0 ? h.slice(i + 1) : '');
}
export function writeQuery(p: URLSearchParams) {
  const base = location.hash.split('?')[0] || '#/';
  const q = p.toString();
  history.replaceState(null, '', base + (q ? '?' + q : ''));
}

export const errText = (e: unknown) => (e instanceof AppError ? e.message : 'Something went wrong. Nothing was lost. Try again.');

export function useTitle(t: string) {
  useEffect(() => { document.title = `${t} | Raghav Motors admin`; }, [t]);
}
