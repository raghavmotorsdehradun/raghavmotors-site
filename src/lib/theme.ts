/**
 * Site theme (dark default, light optional). The shop picks it in the admin (shop_settings.site_theme,
 * added by the admin stream); until that field exists it is read defensively here. A visitor's tab can be
 * switched for a preview with ?theme=light / ?theme=dark (components/ThemeHead.astro, sessionStorage).
 * Light tokens: src/styles/theme-light.css.
 */
export type SiteTheme = 'dark' | 'light';

/** The theme the shop chose; anything but 'light' (missing field included) is dark. */
export function siteTheme(settings: object): SiteTheme {
  return (settings as { site_theme?: unknown }).site_theme === 'light' ? 'light' : 'dark';
}

/** Browser chrome colour per theme (meta theme-color): the header colour. */
export const THEME_COLOR: Record<SiteTheme, string> = { dark: '#0B0B0C', light: '#FFFFFF' };

/** The layouts store the page's server-side theme here (before the header renders) for components that
 *  pick a file per theme (Logo). Defaults to dark (admin pages, or a component outside the layouts). */
export function themeOf(locals: object): SiteTheme {
  return (locals as { __theme?: SiteTheme }).__theme === 'light' ? 'light' : 'dark';
}
