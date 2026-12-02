/**
 * Tap tracking: one delegated click listener for every [data-tap] link.
 *   <a href="https://wa.me/..." data-tap="whatsapp" data-source="product" data-product="<uuid>">
 * Fire and forget: a keepalive fetch to PostgREST (same call as
 * supabase.from('enquiry_taps').insert(...), without shipping supabase-js).
 * The link opens immediately; tracking never blocks or breaks it.
 * No-op in SAMPLE mode (no Supabase configured).
 */
import { SAMPLE_MODE, SUPABASE_URL, supabaseKeyHeaders } from '../lib/config';
import type { EnquiryChannel, EnquirySource } from '../lib/data/types';

const SOURCES: EnquirySource[] = ['product', 'sticky_bar', 'header', 'cant_find', 'workshops', 'contact', 'home', 'jump_start', 'other'];

export function trackTap(channel: EnquiryChannel, source: EnquirySource, productId: string | null): void {
  const page_path = (location.pathname || '/').slice(0, 200);
  if (SAMPLE_MODE) {
    if (import.meta.env.DEV) console.debug('[tap]', { channel, source, productId, page_path });
    return;
  }
  try {
    void fetch(`${SUPABASE_URL}/rest/v1/enquiry_taps`, {
      method: 'POST',
      keepalive: true,
      headers: {
        ...supabaseKeyHeaders(),
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      // enquiry_taps.product_id is a uuid; catalogue and shop-made products have text ids, so send those as null
      body: JSON.stringify({ product_id: productId && /^[0-9a-f-]{36}$/i.test(productId) ? productId : null, channel, source, page_path }),
    }).catch(() => {});
  } catch {
    /* never let tracking break the link */
  }
}

document.addEventListener(
  'click',
  (e) => {
    const a = (e.target as Element | null)?.closest?.('[data-tap]') as HTMLElement | null;
    if (!a) return;
    const channel = a.dataset.tap === 'call' ? 'call' : 'whatsapp';
    const src = a.dataset.source as EnquirySource | undefined;
    trackTap(channel, src && SOURCES.includes(src) ? src : 'other', a.dataset.product || null);
  },
  { capture: true, passive: true },
);
