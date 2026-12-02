/** The leads data layer the screens use: Supabase when configured, otherwise the in-memory demo. */
import { DB_ENABLED } from '../../lib/config';
import type { LeadsApi } from './enquiries-lib';
import { makeDemoLeads } from './enquiries-demo';
import { makeSupabaseLeads } from './enquiries-supabase';

let api: LeadsApi | null = null;
export function leadsApi(): LeadsApi {
  return (api ??= DB_ENABLED ? makeSupabaseLeads() : makeDemoLeads());
}
