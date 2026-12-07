# src/assets

Build-time assets imported by components (bundled by Vite, not served from a public path).

## Files
- `logo/lockup-horizontal-dark.svg`, `logo/lockup-stacked-dark.svg`, `logo/mark-small-dark.svg`: logo drawings imported with `?raw` by `src/components/Logo.astro` and inlined in the page. Edit the SVGs to change the logo; the `car` and `name` variants of Logo crop the horizontal lockup's viewBox.

## Gotchas and rules
- Static logo files for favicons, OG and schema live in `public/` (`favicon.svg`, `logo-mark.svg`, `logo.png`), not here.
