/** The one place that creates the Supabase client for the admin (supabase-js loads lazily, only when Supabase is configured). */
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../../lib/config';

/** The shop tables are not in database.types.ts yet, so the admin talks to them untyped. */
export type Client = SupabaseClient<any, 'public', any>;

let cached: Promise<Client> | null = null;

export function getClient(): Promise<Client> {
  if (!cached) {
    cached = import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'rm-admin-auth' },
      }) as Client,
    );
  }
  return cached;
}
