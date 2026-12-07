# src/styles

Plain CSS with custom properties (no Tailwind). Imported from the layouts (Vite bundles them).

## Files
- `tokens.css`: THE single place for design tokens: `@font-face` (Saira variable woff2 and a rupee subset, from `public/fonts`, plus a size-tuned fallback), surfaces (`--bg #0b0b0c`, `--surface-1..3`), ink (`--text`, `--text-2`, `--text-muted`), lines, the lime accent (`--accent*`), WhatsApp and call colours (`--wa*`, `--call-*`), image stages (`--stage`, `--photo-*`), depth/gradients/glows, type scale (`--t-*`, `--wd-display`), space (`--gutter`, `--section-gap`), shape, header/bar heights (`--header-h`, `--bar-h`), motion (`--ease-*`, `--dur*`). Also legacy Studio names (`--ink`, `--muted`, `--tile`...) kept so old rules still render dark, and a `body.admin` light override (the live Admin layout uses `body.a-app`, so this block may be unused). Change values here, not in components.
- `base.css`: reset, base elements, shared utilities (skip link, buttons, focus, pause button). Imports `motion.css`.
- `type.css`: how roles are cased and spaced (headings condensed caps, labels spaced caps, actions caps). Uses an `html:root` prefix to beat Astro scoped rules.
- `motion.css`: page transitions (cross-document View Transitions with `site-header` and `contact-bar` names kept still), scroll reveal states (`.rv`, `.is-in`, `.rv-kid`), image fade-in, hover/press responses, `.pg-in` fallback. The `@view-transition` opt-in itself is an inline `<style>` in `layouts/Base.astro`.
- `scroll-fx.css`: styles for `scripts/scroll-fx.ts` (`.fx-arm`, `.fx-in`, echo type, pointer light). Tuning vars at the top (`--fx-clip`, `--fx-zoom`, `--fx-light`).
- `articles.css`: car guides styles, class prefix `ag-`; loaded by `layouts/ArticlesLayout.astro` and `articles/ArticleCard.astro` only.
- `admin.css`: admin panel styles (`body.a-app`), dark, 44 px+ targets, bottom tab bar on phones, left rail from 900 px. Loaded by `layouts/Admin.astro`. Admin screens also have their own css under `src/admin/`.

## How it fits together
Base.astro imports tokens, base, motion, type, scroll-fx in that order; ArticlesLayout adds articles.css; Admin.astro imports tokens, base, admin.

## Gotchas and rules
- Reduced motion: every animation block sits in `@media (prefers-reduced-motion: no-preference)` or has a `reduce` override (motion.css bottom, scroll-fx.css, articles.css, admin.css, base.css pause button).
- Hidden start states exist only after a script arms an element, so no-JS content is visible.
- Lime is the accent; WhatsApp green stays on WhatsApp actions only. Contrast values are noted next to each text token.
