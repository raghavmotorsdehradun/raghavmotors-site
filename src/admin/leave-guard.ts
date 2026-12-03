/**
 * Unsaved work guard for the hash router. A screen with a draft (product editor, Featured order, lead
 * note) registers `useLeaveGuard(() => dirty)`. Then:
 * - the browser Back button, the iPhone swipe back and any hash link (tab bar, rail) ask
 *   "Leave without saving?" first; Cancel keeps the page and its draft (App's useHash calls `guardHashChange`);
 * - reload or closing the tab gets the browser's own warning (beforeunload; iOS Safari may skip it).
 */
import { useEffect, useRef } from 'preact/hooks';

type Check = () => boolean;
const checks = new Set<Check>();
let pass = false;

export const hasUnsavedWork = (): boolean => [...checks].some((c) => c());

export function useLeaveGuard(isDirty: Check): void {
  const ref = useRef(isDirty);
  ref.current = isDirty;
  useEffect(() => {
    const check: Check = () => ref.current();
    checks.add(check);
    const before = (e: BeforeUnloadEvent) => { if (check()) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', before);
    return () => { checks.delete(check); window.removeEventListener('beforeunload', before); };
  }, []);
}

/**
 * Call first in the hashchange handler. Returns true when the change was held back: the old address is
 * put back (no re-render, the draft stays) and the question is asked; on "Leave" the move is redone.
 */
export function guardHashChange(e: HashChangeEvent, ask: () => Promise<boolean>): boolean {
  if (pass) { pass = false; return false; }
  if (!hasUnsavedWork()) return false;
  const from = new URL(e.oldURL).hash || '#/';
  const to = new URL(e.newURL).hash || '#/';
  if (from === to) return false;
  // Back/swipe moved one entry back, a link added one: either way pushing the old address restores the page,
  // and history.back() afterwards lands on where the person was going.
  history.pushState(null, '', from);
  void ask().then((ok) => {
    if (!ok) return;
    pass = true;
    history.back();
    // Safety net: if Back did not reach the target (unusual history), go there directly.
    setTimeout(() => { if (location.hash !== to) { pass = true; location.hash = to; } else pass = false; }, 350);
  });
  return true;
}
