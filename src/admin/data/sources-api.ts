/** The "Where enquiries come from" data layer: Supabase when configured, otherwise made-up demo rows. */
import { DB_ENABLED } from '../../lib/config';
import { makeDemoSources } from './sources-demo';
import { makeSupabaseSources } from './sources-supabase';
import type { SourcesApi } from './sources-lib';

let api: SourcesApi | null = null;
export function sourcesApi(): SourcesApi {
  return (api ??= DB_ENABLED ? makeSupabaseSources() : makeDemoSources());
}
