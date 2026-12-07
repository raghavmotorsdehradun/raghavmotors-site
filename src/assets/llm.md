# src/assets

Build-time assets imported by components (bundled by Vite, not served from a public path).

## Files
- `logo/lockup-horizontal-dark.svg`, `logo/lockup-stacked-dark.svg`, `logo/mark-small-dark.svg`: logo drawings imported with `?url` by `src/components/Logo.astro` and served as cached `/_astro` files (an `<img>`, not inline SVG). Edit the SVGs to change the logo; the `car` and `name` variants of Logo use `logo/lockup-car-dark.svg` and `logo/lockup-name-dark.svg`: copies of the horizontal lockup with the viewBox cropped (car `2.78 23.57 321.5 83.73`, name `324.28 23.57 178.83 83.73`). Regenerate both when the horizontal lockup changes.

## Gotchas and rules
- Static logo files for favicons, OG and schema live in `public/` (`favicon.svg`, `logo-mark.svg`, `logo.png`), not here.
