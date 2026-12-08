/**
 * The admin follows the website look the shop picked (shop_settings.site_theme, More > Website look).
 * Light tokens come from src/styles/theme-light.css (html[data-theme='light']), loaded by layouts/Admin.astro.
 * The last look is remembered in localStorage so the next visit paints in it at once: Admin.astro reads
 * the same key in an inline script before the first paint. Keep THEME_KEY and that script in step.
 */
import { THEME_COLOR, asSiteTheme, type SiteTheme } from '../lib/theme';

export const THEME_KEY = 'rm-admin-theme';

/** The look this browser last showed the admin in (light when unknown). */
export function rememberedTheme(): SiteTheme {
  try { return asSiteTheme(localStorage.getItem(THEME_KEY)); } catch { return 'light'; }
}

/** Switches the admin page to a look and remembers it for the next visit. */
export function applyAdminTheme(theme: SiteTheme): void {
  const t = asSiteTheme(theme);
  const d = document.documentElement;
  d.setAttribute('data-theme', t);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[t]);
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', t);
  try { localStorage.setItem(THEME_KEY, t); } catch { /* private mode: fine */ }
}
