import { DB_ENABLED } from '../../lib/config';
import type { AdminStore } from './types';

/** Supabase when both env values are set; otherwise the in-memory demo.  */
export const IS_DEMO = !DB_ENABLED;

let cached: Promise<AdminStore> | null = null;

export function getStore(): Promise<AdminStore> {
  if (!cached) cached = IS_DEMO ? import('./demo').then((m) => m.createDemoStore()) : import('./supabase').then((m) => m.createSupabaseStore());
  return cached;
}
