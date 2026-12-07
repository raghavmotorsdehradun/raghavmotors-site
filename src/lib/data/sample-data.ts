/**
 * SAMPLE shop settings (WhatsApp template, stock labels and similar), read from
 * supabase/sample-data.json (owned by Backend, generated from supabase/seed.sql).
 * catalogue.ts serves these as the shop settings. The rest of that JSON is the old
 * SAMPLE catalogue used only by the local database seed; the site does not load it.
 */
import { shop_settings } from '../../../supabase/sample-data.json';
import type { ShopSettings } from './types';

export const SAMPLE_SETTINGS: ShopSettings = { ...(shop_settings as unknown as ShopSettings) };
