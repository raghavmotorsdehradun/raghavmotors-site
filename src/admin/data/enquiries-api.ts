/** The leads data layer the screens use: Supabase when configured, otherwise the in-memory demo. */
import { DB_ENABLED } from '../../lib/config';
import type { LeadsApi } from './enquiries-lib';
import { makeDemoLeads } from './enquiries-demo';
import { makeSupabaseLeads } from './enquiries-supabase';

let api: LeadsApi | null = null;
export function leadsApi(): LeadsApi {
  return (api ??= DB_ENABLED ? makeSupabaseLeads() : makeDemoLeads());
}

/**
 * Demo only: points the sample "most asked" rows at real catalogue products (a few without a photo, so the
 * photo queue has something to rank). Does nothing with Supabase.
 */
export function seedDemo(products: { slug: string; name: string; thumb: string | null; status: string }[]): void {
  const live = products.filter((p) => p.status === 'published');
  const picks = [...live.filter((p) => !p.thumb).slice(0, 4), ...live.filter((p) => p.thumb).slice(0, 4)];
  leadsApi().demoSeed?.(picks.map((p) => ({ slug: p.slug, name: p.name })));
}
