# supabase/tests/standin/

## Files
- `supabase_standin.sql`: local imitation of what migrations expect from Supabase: roles `anon`, `authenticated`, `service_role` (BYPASSRLS), `authenticator`; schemas `extensions`, `auth`, `storage`; minimal `auth.users` with `auth.uid()`, `auth.role()`, `auth.jwt()` reading PostgREST claims GUCs; trimmed `storage.buckets` and `storage.objects` with RLS; Supabase's default grants on `public`.

## Gotchas and rules
- NEVER run it on a real Supabase project. Also used by `scripts/local-backend.sh`.
