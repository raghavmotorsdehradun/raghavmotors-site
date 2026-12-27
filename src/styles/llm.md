# src/styles

Plain CSS with custom properties (no Tailwind). Imported from the layouts (Vite bundles them).

## Files
- `glass.css` (Dec 2026, "Liquid Glass"): the material and public-page shell. Loaded by Base and ArticlesLayout AFTER theme-light.css, never by the admin. See "Glass" below.
- `tokens.css`: THE single place for design tokens (dark values; light values in `theme-light.css`): `@font-face` (Google Sans Flex variable woff2, weight axis only, and a rupee subset, from `public/fonts`, plus an Arial fallback with measured size-adjust and ascent/descent overrides), surfaces (`--bg #0b0b0c`, `--surface-1..3`), ink (`--text`, `--text-2`, `--text-muted`), lines, the lime accent (`--accent*`), WhatsApp and call colours (`--wa*`, `--call-*`), image stages (`--stage`, `--photo-*`), depth/gradients/glows, type scale (`--t-*`; the old `--wd-display`/`--wd-label` width tokens are gone: the font has no width axis, so do not use `font-stretch`), space (`--gutter`, `--section-gap`), shape, header/bar heights (`--header-h`, `--bar-h`), motion (`--ease-*`, `--dur*`). The unused legacy Studio names, the `body.admin` light override and unused hero/band/spacing custom properties were removed in the clean-up; only tokens that something reads remain. Change values here, not in components.
- `theme-light.css`: the LIGHT theme (8 Dec 2026). Everything sits under `html[data-theme='light']`: the same token names as `tokens.css` with light values (canvas `#f3f2ee`, white cards, ink `#0f0f10`, `--accent` olive `#4e5c00` for text and marks, `--accent-fill` lime `#d4f542` behind black ink only, black `--call-bg`, rounded `--radius-card` 16px / `--radius-btn` pill / `--radius` 12px, warm-grey shadows), then a few shared rules: black pill `.btn-primary`, white pill `.btn-ghost`, `.hl` words as a lime marker band, `.ink-panel` (a black block that re-declares the dark tokens inside it, e.g. home "Can't find your part"), light dialog scrims, `.bl-d`/`.bl-l` brand logo twins, pill `.chips .chip`. Component-specific light rules live at the bottom of each component's `<style>` (search `data-theme='light'`). Loaded last by both public layouts and by `layouts/Admin.astro`.
- `base.css`: reset, base elements, shared utilities (skip link, buttons, focus, pause button). Imports `motion.css`.
- `type.css`: how roles are cased and spaced (type round 6, Google Sans Flex: headings sentence case as written, weight 600, -0.03em, leading about 1.05; item names 600; eyebrows, crumbs and desktop nav sentence case 13 to 14px; buttons and arrow links sentence case 600). Headings are typed in sentence case in the markup; never rely on `text-transform` for headings. Uses an `html:root` prefix to beat Astro scoped rules.
- `motion.css`: page transitions (cross-document View Transitions; `site-header`, `contact-bar` and `sub-current` (the current-section mark) are named ONLY while `html.vt` is set by the head script in Base.astro), scroll reveal states (`.rv`, `.is-in`, `.rv-kid`), image fade-in, hover/press responses, `.pg-in` fallback. The `@view-transition` opt-in itself is an inline `<style>` in `layouts/Base.astro`.
- `scroll-fx.css`: styles for `scripts/scroll-fx.ts` (`.fx-arm`, `.fx-in`, echo type, pointer light). Tuning vars at the top (`--fx-clip`, `--fx-zoom`, `--fx-light`).
- `cat-photo.css`: the look of category and type photos (`.cphoto`, from `home/CategoryArt.astro`; also the `--cat-dim`, `--cat-plate`, `--cat-r` tokens for it, and `PageBand`'s plate). Light: soft-grey rounded tile, full brightness. Dark ("option C"): rounded plate dimmed to 86 %, dark vignette, lime hairline, `object-fit: contain`. Loaded by `layouts/Base.astro` after `theme-light.css`.
- `pick-list.css`: the site's own dropdown, for `scripts/pick-list.ts` (`.pl-*`). Imported by `home/FindByCar.astro`.
- `articles.css`: car guides styles, class prefix `ag-`; loaded by `layouts/ArticlesLayout.astro` and `articles/ArticleCard.astro` only.
- `admin.css`: admin panel styles (`body.a-app`), dark, 44 px+ targets, bottom tab bar on phones, left rail from 900 px. Loaded by `layouts/Admin.astro`. Ends with the More "Website look" styles and the LIGHT ADMIN block (`html[data-theme='light']` overrides for the shell, buttons, controls, list cards, editor and leads: white rounded cards, black pill primary, lime fill behind black ink, olive accent text). Admin screens also have their own css under `src/admin/`.

## How it fits together
Base.astro imports tokens, base, motion, type, scroll-fx, theme-light, glass, cat-photo in that order; ArticlesLayout adds articles.css before theme-light and glass after it; Admin.astro imports tokens, base, admin, theme-light (plus a pre-paint script for the remembered admin look).

## Glass
- Two layers. Floating (blurred): `.glass` (bars), `.glass-sheet` (menus, dialogs). Content (never blurred): `.glass-card`, `.glass-chip`. `.glass-btn` (round control) and `.glass-press` (pressed state). Classes are written `html:root .x` so they beat a component's scoped `.name`; delete the component's own background, border, radius and shadow when adopting one.
- Tokens: `--glass-*`, `--card-*`, `--canvas`, `--r-xs..--r-pill`, `--float-inset` (values in tokens.css and theme-light.css). Public-page radii and header / bar geometry are set in glass.css, so the admin keeps tokens.css values.
- At most 3 blurred surfaces in view on a phone; header and contact bar use two. No blur in scrolling lists, no glass in glass.
- A `view-transition-name`, `filter`, `opacity` below 1, `will-change`, `clip-path` or `mask` on an ancestor of a `.glass` element silently stops the blur (it becomes the "backdrop root").
- `backdrop-filter` makes an element the containing block of its fixed children: the header and contact bar put `.glass` on an empty absolute span.
- Keep the literal `-webkit-backdrop-filter` line in step with `--glass-blur` / `--glass-sat` (old Safari cannot read variables there).
- Light bar: olive `--accent` is under 4.5:1 over a dark photo, so icons and underlines only, never words.
- Fallbacks to solid: no backdrop-filter support, reduced transparency, more contrast, `html.glass-lite` (weak phones, ThemeHead.astro); bars stop blurring while a dialog or menu is open.

## Gotchas and rules
- Reduced motion: every animation block sits in `@media (prefers-reduced-motion: no-preference)` or has a `reduce` override (motion.css bottom, scroll-fx.css, articles.css, admin.css, base.css pause button).
- Hidden start states exist only after a script arms an element, so no-JS content is visible.
- Lime is the accent; WhatsApp green stays on WhatsApp actions only. Contrast values are noted next to each text token (both theme files).
- Tokens added for the light theme, with dark values equal to the old look: `--accent-fill` (lime as a fill; use it, not `--accent`, for any background behind `--accent-ink`), `--radius-card`, `--radius-btn` (0 on dark), `--header-bg`, `--scrim`, `--scrim-soft`, `--call-hover`, `--grad-ghost`, `--select-arrow`. On light, `--accent` is olive: never use it as a fill behind black text.
- Dark must not change when light work is done: the light theme was checked pixel-identical on dark (reduced-motion full-page stills, home and product, 360 and 1440).
- `::backdrop` does not inherit custom properties in older browsers: dialog scrims keep literal colours, the light ones are in theme-light.css.
