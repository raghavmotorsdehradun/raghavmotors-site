import { SAMPLE_MODE } from '../../lib/config';
import type { AdminData } from './types';

let cached: Promise<AdminData> | null = null;

/** Demo mode when no Supabase env is set (nothing is saved). Real mode otherwise. */
export function getAdminData(): Promise<AdminData> {
  if (!cached) {
    cached = SAMPLE_MODE ? import('./demo').then((m) => m.createDemoData()) : import('./supabase').then((m) => m.createSupabaseData());
  }
  return cached;
}
export const IS_DEMO = SAMPLE_MODE;
