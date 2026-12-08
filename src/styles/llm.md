# src/styles

Plain CSS with custom properties (no Tailwind). Imported from the layouts (Vite bundles them).

## Files
- `tokens.css`: THE single place for design tokens (dark values; light values in `theme-light.css`): `@font-face` (Saira variable woff2 and a rupee subset, from `public/fonts`, plus a size-tuned fallback), surfaces (`--bg #0b0b0c`, `--surface-1..3`), ink (`--text`, `--text-2`, `--text-muted`), lines, the lime accent (`--accent*`), WhatsApp and call colours (`--wa*`, `--call-*`), image stages (`--stage`, `--photo-*`), depth/gradients/glows, type scale (`--t-*`, `--wd-display`), space (`--gutter`, `--section-gap`), shape, header/bar heights (`--header-h`, `--bar-h`), motion (`--ease-*`, `--dur*`). The unused legacy Studio names, the `body.admin` light override and unused hero/band/spacing custom properties were removed in the clean-up; only tokens that something reads remain. Change values here, not in components.
- `theme-light.css`: the LIGHT theme (8 Dec 2026). Everything sits under `html[data-theme='light']`: the same token names as `tokens.css` with light values (canvas `#f3f2ee`, white cards, ink `#0f0f10`, `--accent` olive `#4e5c00` for text and marks, `--accent-fill` lime `#d4f542` behind black ink only, black `--call-bg`, rounded `--radius-card` 16px / `--radius-btn` pill / `--radius` 12px, warm-grey shadows), then a few shared rules: black pill `.btn-primary`, white pill `.btn-ghost`, `.hl` words as a lime marker band, `.ink-panel` (a black block that re-declares the dark tokens inside it, e.g. home "Can't find your part"), light dialog scrims, `.bl-d`/`.bl-l` brand logo twins, pill `.chips .chip`. Component-specific light rules live at the bottom of each component's `<style>` (search `data-theme='light'`). Loaded last by both public layouts and by `layouts/Admin.astro`.
- `base.css`: reset, base elements, shared utilities (skip link, buttons, focus, pause button). Imports `motion.css`.
- `type.css`: how roles are cased and spaced (headings condensed caps, labels spaced caps, actions caps). Uses an `html:root` prefix to beat Astro scoped rules.
- `motion.css`: page transitions (cross-document View Transitions with `site-header` and `contact-bar` names kept still), scroll reveal states (`.rv`, `.is-in`, `.rv-kid`), image fade-in, hover/press responses, `.pg-in` fallback. The `@view-transition` opt-in itself is an inline `<style>` in `layouts/Base.astro`.
- `scroll-fx.css`: styles for `scripts/scroll-fx.ts` (`.fx-arm`, `.fx-in`, echo type, pointer light). Tuning vars at the top (`--fx-clip`, `--fx-zoom`, `--fx-light`).
- `articles.css`: car guides styles, class prefix `ag-`; loaded by `layouts/ArticlesLayout.astro` and `articles/ArticleCard.astro` only.
- `admin.css`: admin panel styles (`body.a-app`), dark, 44 px+ targets, bottom tab bar on phones, left rail from 900 px. Loaded by `layouts/Admin.astro`. Ends with the More "Website look" styles and the LIGHT ADMIN block (`html[data-theme='light']` overrides for the shell, buttons, controls, list cards, editor and leads: white rounded cards, black pill primary, lime fill behind black ink, olive accent text). Admin screens also have their own css under `src/admin/`.

## How it fits together
Base.astro imports tokens, base, motion, type, scroll-fx, theme-light in that order; ArticlesLayout adds articles.css before theme-light; Admin.astro imports tokens, base, admin, theme-light (plus a pre-paint script for the remembered admin look).

## Gotchas and rules
- Reduced motion: every animation block sits in `@media (prefers-reduced-motion: no-preference)` or has a `reduce` override (motion.css bottom, scroll-fx.css, articles.css, admin.css, base.css pause button).
- Hidden start states exist only after a script arms an element, so no-JS content is visible.
- Lime is the accent; WhatsApp green stays on WhatsApp actions only. Contrast values are noted next to each text token (both theme files).
- Tokens added for the light theme, with dark values equal to the old look: `--accent-fill` (lime as a fill; use it, not `--accent`, for any background behind `--accent-ink`), `--radius-card`, `--radius-btn` (0 on dark), `--header-bg`, `--scrim`, `--scrim-soft`, `--call-hover`, `--grad-ghost`, `--select-arrow`. On light, `--accent` is olive: never use it as a fill behind black text.
- Dark must not change when light work is done: the light theme was checked pixel-identical on dark (reduced-motion full-page stills, home and product, 360 and 1440).
- `::backdrop` does not inherit custom properties in older browsers: dialog scrims keep literal colours, the light ones are in theme-light.css.
