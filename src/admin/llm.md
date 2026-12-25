# src/admin

The shop's admin app at `/admin`: a Preact single-page app (hash router) that is built into prerendered static pages and talks to Supabase directly from the browser with the anon key under RLS (only `admin_users` can write). Without Supabase configured it runs in a clearly bannered demo mode with in-memory data ("Demo data, nothing is saved").

## Files
- `App.tsx`: default export `App`, the shell. Phases `boot | offline | login | noadmin | app`. Loads the store (`getStore()`), checks session and `isAdmin()`, loads the catalogue, then routes by `location.hash`: `#/` Home, `#/products`, `#/products/<id|new>` (editor, lazy), `#/bestsellers` (alias `#/featured`), `#/leads[/<id>]` (lazy), `#/analytics` (alias `#/sources`, rewritten in `fixHash`), `#/low`, `#/asked`, `#/photos`, `#/replies` (lazy tool screens), `#/categories`, `#/history`, `#/deleted`, `#/more`, `#/reviews`, `#/look`. The shop uses it on a phone and finds clutter hard, so keep it lean: the tab bar is Home, Products, Leads, Analytics, More; the desktop rail adds Bestsellers. On `MORE_SCREENS` the More tab stays lit and the top bar becomes a "More" back link; on `HOME_SCREENS` (Bestsellers, Review counts) Home stays lit and the back link says "Home". `aria-current` is "page" on the screen itself and "true" on its section. New-leads badge on Leads. Provides `AdminContext`. `startHash()` maps the WhatsApp link `/admin/enquiries/?id=<uuid>` to `#/leads/<uuid>`. Uses `import.meta.glob` for lazily loaded screens so a missing file does not break the build.
- `ctx.ts`: `AdminContext`, `useAdmin()`, type `AdminCtx { store, catalogue, reload(), toast(msg, tone), confirm(opts), go(hash) }`. Every screen reads these.
- `ui.tsx`: shared UI. `Icon` (inline SVG path table, type `IconName`), `Switch`, `SwitchRow`, `Segmented`, `Field`, `Notice`, `BrandBand`, `Spinner`, `Sheet`, `Thumb`, `StatusChip`, `plural`, hooks `useToasts()`, `useConfirm()`, `useDebounced()`, `STATUS_LABEL`.
- `lib.ts`: small helpers: `daysAgo`, `timeAgo`, `store(key, fallback)` (sessionStorage wrapper, name unrelated to the data store), `swapAt`, `moveTo`, `todayLine`, `greeting`.
- `leave-guard.ts`: unsaved-work guard for the hash router. `useLeaveGuard(isDirty)`, `guardHashChange(event, ask)`, `hasUnsavedWork()`. Back button, tab links and tab close ask "Leave without saving?".
- `theme.ts`: the admin follows the website look. `THEME_KEY` (`rm-admin-theme`, localStorage), `rememberedTheme()`, `applyAdminTheme(t)` (sets `data-theme` on `<html>`, theme-color and color-scheme metas, remembers it). `App.tsx` calls `store.settings.getTheme()` after the store loads; `layouts/Admin.astro` applies the remembered look before the first paint.
- `Login.tsx`: `Login` (email and password, forgot-password mode) and `NoAdmin` (logged in but not an admin).
- `ResetPassword.tsx`: default export, set a new password after an invite or reset email; used by `pages/admin/reset-password.astro`.

## How it fits together
Entry: `pages/admin/index.astro` and `pages/admin/enquiries/index.astro` render `<App client:only="preact" />` inside `layouts/Admin.astro` (prerendered; loads `styles/tokens.css`, `base.css`, `admin.css`, `theme-light.css`). `store/index.ts` chooses the demo store when `DB_ENABLED` is false, else the Supabase store. Catalogue data: `store.load()` fetches `/api/admin/base.json` (the bundled catalogue) and merges the shop's overlay rows with `lib/data/overlay-merge.ts`. Screens call `store.*` for writes. Leads screens use the separate `data/` module. Photo handling lives in `photos/`.

## Gotchas and rules
- The admin is noindex, `Cache-Control: no-store`, Disallow in robots.txt, and on `admin.<domain>` it is served at `/` by the middleware.
- Admin-only prices (`costPrice`, `sellPrice`) and shelf/quantity are private; they must never reach public pages.
- Uses `body.a-app`. Dark by default; light when the shop picks Light in More > Website look (`#/look`) (same setting as the public site, `shop_settings.site_theme`). Light rules are the "LIGHT ADMIN" block at the end of `styles/admin.css` (all under `html[data-theme='light']`); dark must stay pixel-identical, so new colours go through tokens (`--accent-fill` for lime fills, `--radius*` for corners) and light-only changes go in that block.
- No secrets in this folder; only the public anon key via `lib/config.ts`.

## Subfolders
- `data/`: leads data layer (Supabase and demo) and the shared error type, see [data/llm.md](data/llm.md)
- `photos/`: browser photo pipeline (decode, background removal, studio backdrop, encode, upload), see [photos/llm.md](photos/llm.md)
- `screens/`: one file per admin screen, see [screens/llm.md](screens/llm.md)
- `store/`: the `AdminStore` (demo and Supabase) and its rules, see [store/llm.md](store/llm.md)
