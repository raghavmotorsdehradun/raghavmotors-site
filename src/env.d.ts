/// <reference types="astro/client" />
interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_ANON_KEY?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_ARTICLES_URL?: string;
  readonly PUBLIC_SHOW_DRAFTS?: string;
  /** CDN for fixed images (R2 rm-photos), e.g. https://img.raghavmotors.in. See src/lib/img.ts. */
  readonly PUBLIC_IMG_BASE?: string;
  /** PostHog (src/scripts/analytics.ts, docs/analytics.md). Both empty: no analytics at all. */
  readonly PUBLIC_POSTHOG_PROJECT_TOKEN?: string;
  readonly PUBLIC_POSTHOG_HOST?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
