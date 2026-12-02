/**
 * The data layer entry point. Pages do:  const data = getData();
 * The bundled catalogue (catalogue.gen.json) plus the shop's overlay from Supabase when configured
 * (see overlay-fetch.ts). PUBLIC_CATALOGUE_SOURCE=supabase switches to the all-Supabase source.
 */
import { CATALOGUE_FROM_SUPABASE } from '../config';
import { createCatalogueSource } from './catalogue';
import { createSupabaseSource } from './supabase';
import type { DataSource } from './types';

let source: DataSource | undefined;

export function getData(): DataSource {
  source ??= CATALOGUE_FROM_SUPABASE ? createSupabaseSource() : createCatalogueSource();
  return source;
}

export type * from './types';
