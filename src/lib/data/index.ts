/**
 * The data layer entry point. Pages do:  const data = getData();
 * Supabase when PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY are set, SAMPLE fixtures otherwise.
 */
import { SAMPLE_MODE } from '../config';
import { createFixtureSource } from './fixtures';
import { createSupabaseSource } from './supabase';
import type { DataSource } from './types';

let source: DataSource | undefined;

export function getData(): DataSource {
  source ??= SAMPLE_MODE ? createFixtureSource() : createSupabaseSource();
  return source;
}

export type * from './types';
