# src/pages/admin

Prerendered (static) shells for the admin app. They contain no data; the Preact app in `src/admin` renders client-side.

## Files
- `index.astro`: `/admin`. `export const prerender = true`; wraps `<App client:only="preact" />` from `src/admin/App` in `layouts/Admin.astro`. Also served at `/` on `admin.<domain>` (middleware fetches `/admin/` from the ASSETS binding).
- `reset-password.astro`: `/admin/reset-password`, mounts `src/admin/ResetPassword` (invite and forgot-password emails link here).
- `enquiries/`: see [enquiries/_llm.md](enquiries/_llm.md).

## Gotchas and rules
- Prerendered files are served by Cloudflare assets without reaching the Worker, so their security headers come from `public/_headers`, not `middleware.ts`.
- noindex comes from `Admin.astro`'s meta tag and robots.txt.
