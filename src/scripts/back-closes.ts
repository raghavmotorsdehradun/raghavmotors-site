/**
 * The phone's Back button closes an open pop-up or menu instead of leaving the page (garv, 23 Dec 2026).
 * Opening adds one history step; Back takes it off again and closes. For layers that are not a native
 * <dialog> (the price pop-up and the phone menu).
 */
export function backCloses(close: () => void) {
  let open = false; // the layer is showing and the extra step is on top
  let spare = false; // the step was left in place (keep), so the next opening uses it again
  addEventListener('popstate', () => {
    spare = false;
    if (!open) return;
    open = false;
    close();
  });
  return {
    opened() {
      if (open) return;
      if (!spare) history.pushState({ layer: 1 }, '');
      open = true; spare = false;
    },
    /** Closed by the X, Escape or the backdrop: take the extra step off again. */
    closed() {
      if (!open) return;
      open = false;
      history.back();
    },
    /**
     * Closed because a WhatsApp or call link is opening. Going back at that moment can cancel the link in
     * browsers that open it in the same tab, so the step stays and is used again.
     */
    keep() {
      if (!open) return;
      open = false; spare = true;
    },
    /** A link inside the layer to another page of the site: it takes the place of the extra step. */
    go(href: string) {
      open = false;
      location.replace(href);
    },
  };
}
