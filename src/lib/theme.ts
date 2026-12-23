/**
 * Site theme (light is the default since 8 Dec 2026, dark optional). The shop picks it in the admin (More > Website look), stored
 * in shop_settings.site_theme (migration 20261208000100). It reaches the pages as settings.site_theme in
 * every data mode: the live catalogue source takes it from site_overlay().siteTheme (lib/data/catalogue.ts),
 * the all-Supabase source reads the column, and without Supabase it is the sample settings' 'light'.
 * A visitor's tab can be switched for a preview with ?theme=light / ?theme=dark (components/ThemeHead.astro,
 * sessionStorage). The admin follows the same setting (admin/theme.ts). Light tokens: src/styles/theme-light.css.
 */
import type { ShopSettings } from './data/types';

export type SiteTheme = ShopSettings['site_theme'];

/** Normalises any stored value. Light is the default look (garv, 8 Dec 2026): only an explicit 'dark' is dark;
 *  a missing value (database without the site_theme column, no Supabase) is light. */
export function asSiteTheme(v: unknown): SiteTheme {
  return v === 'dark' ? 'dark' : 'light';
}

/** The theme the shop chose. */
export function siteTheme(settings: Pick<ShopSettings, 'site_theme'>): SiteTheme {
  return asSiteTheme(settings.site_theme);
}

/** Browser chrome colour per theme (meta theme-color): the header colour. */
export const THEME_COLOR: Record<SiteTheme, string> = { dark: '#0B0B0C', light: '#FFFFFF' };

/** meta theme-color of the PUBLIC pages: the ambient canvas, so the phone's status bar blends into the page
 *  behind the floating glass header. (The admin keeps THEME_COLOR.) */
export const CANVAS_COLOR: Record<SiteTheme, string> = { dark: '#0B0B0C', light: '#F3F2EE' };

/** The layouts store the page's server-side theme here (before the header renders) for components that
 *  pick a file per theme (Logo). Defaults to dark (admin pages, or a component outside the layouts). */
export function themeOf(locals: object): SiteTheme {
  return (locals as { __theme?: SiteTheme }).__theme === 'light' ? 'light' : 'dark';
}
