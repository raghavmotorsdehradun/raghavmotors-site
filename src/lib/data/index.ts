/**
 * The data layer entry point. Pages do:  const data = getData();
 * Supabase when PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY are set; otherwise the bundled
 * catalogue (catalogue.gen.json, built by catalogue/unify). fixtures.ts stays for tests.
 */
import { SAMPLE_MODE } from '../config';
import { createCatalogueSource } from './catalogue';
import { createSupabaseSource } from './supabase';
import type { DataSource } from './types';

let source: DataSource | undefined;

export function getData(): DataSource {
  source ??= SAMPLE_MODE ? createCatalogueSource() : createSupabaseSource();
  return source;
}

export type * from './types';
