# src/layouts

Page shells.

## Files
- `Base.astro`: layout for every public page. Props: `settings` (required), `title?` (suffix " | Raghav Motors", dropped when over 70 chars), `description?` (clipped to 158), `path?`, `ogImage?`, `ogImageSize?`, `ogImageAlt?`, `ogType?`, `headerTone?: 'light'|'solid'|'hero'`, `back?`, `barText?`, `barProductId?`, `barWaLabel?`, `headerTapSource?`, `noindex?`, `jsonLd?`, `footerFacts?`, `showBar?`. Renders head meta (canonical without trailing slash, robots, OG, Twitter), `<html data-v>` site version (`lib/cache/version`), an inline View Transitions script (shared name `part-photo` morphs a part tile into the product photo), JSON-LD (business always, website on home), Header, Footer, ContactBar, NavLoader, CarDialog, and scripts taps, reveal, parallax, scroll-fx, car-pill, my-car. Slot `head` for extra head tags. Used by: all public pages.
- Theme (both public layouts): `const theme = siteTheme(settings)` (`lib/theme.ts`, reads `settings.site_theme` defensively: only `'light'` gives light), rendered as `<html data-theme>`, stored in `Astro.locals.__theme` for `Logo`, and `components/ThemeHead.astro` renders the `theme-color` / `color-scheme` metas plus the inline pre-paint script for the `?theme=light|dark` per-tab preview (sessionStorage key `rm-theme`). Both import `styles/theme-light.css` last.
- `ArticlesLayout.astro`: shell for /articles. Props: `settings`, `title?`, `description`, `sub?` (path inside the section), `ogImage?`, `ogImageAlt?`, `ogType?`, `noindex?`, `jsonLd?`, `topic?`, `bar?` (sticky WhatsApp/Call bar text), `published?`, `modified?`. Canonical via `guidesAbsolute(sub)` in `lib/articles`. Uses ArticlesHeader/Footer, loads articles.css and scripts taps, reveal, parallax, scroll-fx. Used by: pages/articles/*.
- `Admin.astro`: shell for /admin. Prop `title`. noindex, PWA manifest and iOS web-app meta, `body.a-app`, loads tokens, base, admin and theme-light css. Follows the website look: `data-theme` on `<html>`, set before the first paint from the look this browser last saw (localStorage `rm-admin-theme`, see `admin/theme.ts`), then corrected by `App.tsx` from `shop_settings.site_theme`. No public header, bar or footer.

## Gotchas and rules
- Robots: only the real domain with `PUBLIC_INDEXABLE=true` (checked by `isIndexable` in `lib/config`) is indexable; the workers.dev preview is always noindex, nofollow. 404 is noindex, follow with no canonical.
- Security headers and edge cache come from `src/middleware.ts` and `public/_headers`, not from layouts.
- The font is preloaded from `/fonts/google-sans-flex-var.woff2` (Base, ArticlesLayout and Admin); no third-party font requests.
- The two public layouts duplicate meta logic on purpose; change both when touching meta (theme metas come from ThemeHead in both).
