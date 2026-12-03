/// <reference types="astro/client" />
interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_ANON_KEY?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_ARTICLES_URL?: string;
  readonly PUBLIC_SHOW_DRAFTS?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
