/// <reference types="astro/client" />
interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_ANON_KEY?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_ARTICLES_URL?: string;
  readonly PUBLIC_SHOW_DRAFTS?: string;
  /** CDN for fixed images (R2 rm-photos), e.g. https://img.raghavmotors.in. See src/lib/img.ts. */
  readonly PUBLIC_IMG_BASE?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
