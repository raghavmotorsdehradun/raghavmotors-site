# workers/weekly-job/src/

## Files
- `index.ts`: the Worker (steps, Supabase client, scheduled handler). Full description in `../llm.md`.
- `cloudflare-email.d.ts`: declares module `cloudflare:email` with `EmailMessage(from, to, raw)` so the optional alert email compiles.

## Gotchas and rules
- Email is dynamically imported only when an alert is sent; keep it that way so the module is not needed in tests.
