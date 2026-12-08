/**
 * Site theme (dark default, light optional). The shop picks it in the admin (More > Website look), stored
 * in shop_settings.site_theme (migration 20261208000100). It reaches the pages as settings.site_theme in
 * every data mode: the live catalogue source takes it from site_overlay().siteTheme (lib/data/catalogue.ts),
 * the all-Supabase source reads the column, and without Supabase it is the sample settings' 'dark'.
 * A visitor's tab can be switched for a preview with ?theme=light / ?theme=dark (components/ThemeHead.astro,
 * sessionStorage). The admin follows the same setting (admin/theme.ts). Light tokens: src/styles/theme-light.css.
 */
import type { ShopSettings } from './data/types';

export type SiteTheme = ShopSettings['site_theme'];

/** Normalises any stored value: anything but 'light' (missing, null, a typo) is dark. */
export function asSiteTheme(v: unknown): SiteTheme {
  return v === 'light' ? 'light' : 'dark';
}

/** The theme the shop chose. */
export function siteTheme(settings: Pick<ShopSettings, 'site_theme'>): SiteTheme {
  return asSiteTheme(settings.site_theme);
}

/** Browser chrome colour per theme (meta theme-color): the header colour. */
export const THEME_COLOR: Record<SiteTheme, string> = { dark: '#0B0B0C', light: '#FFFFFF' };

/** The layouts store the page's server-side theme here (before the header renders) for components that
 *  pick a file per theme (Logo). Defaults to dark (admin pages, or a component outside the layouts). */
export function themeOf(locals: object): SiteTheme {
  return (locals as { __theme?: SiteTheme }).__theme === 'light' ? 'light' : 'dark';
}
