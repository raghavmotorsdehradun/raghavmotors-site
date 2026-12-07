# src/admin/data

Data access for the admin's Leads features (people, enquiries, saved replies, most asked, follow-ups) and the single error type used by the whole admin.

## Files
- `errors.ts`: `AppError(kind, message, code?)` with `kind` in `login | expired | network | denied | duplicate | inuse | invalid | notfound | other`; `MSG` (plain-sentence messages the shopkeeper can read); `toAppError(err)` (maps Supabase/Postgres/network errors and constraint names to sentences); `run(fn)` (runs a supabase-js call, throws an `AppError` on any problem, returns non-null data). Used by every admin module.
- `enquiries-lib.ts`: types and pure helpers, no database. `LeadRow`, `PersonRow`, `LeadFilters`, `LeadsApi`, `RepliesApi`, `SavedReply`, `MostAskedRow`, labels (`TYPE_LABEL`, `STATUS_LABEL`, `RANGE_LABEL`), India-time helpers (`ist`, `todayIst`, `addDays`, `daysLate`, `followText`), phone and WhatsApp links (`showPhone`, `waLink`, `waText`, `fillReply` which fills `{name}` and `{part}`), `safeMapUrl`, `searchParts`, `personKey`, CSV export (`buildCsv`, `downloadCsv`, `csvName`), `PAGE = 50`.
- `enquiries-api.ts`: `leadsApi()` returns the singleton `LeadsApi`: Supabase when `DB_ENABLED`, else the demo. `seedDemo(products)` points demo "most asked" rows at real catalogue products (no-op with Supabase). Used by Leads, Asked, PhotoQueue, Replies, followups, Home, App (new-leads count).
- `enquiries-supabase.ts`: `makeSupabaseLeads()`. Reads views `admin_leads` (people) and `admin_enquiry_list` (enquiries) with filters, search (`ilike` on text, `like` on digits), range, due follow-ups, suspect toggle; updates status, note and follow-up date; saved replies table; most asked; photo signed URLs; delete with photos; CSV export. Admins only, enforced by RLS.
- `enquiries-demo.ts`: `makeDemoLeads()`, in-memory SAMPLE leads ("Sample Customer N", phones 98000000NN, emails `.invalid`, SVG sample photos). Nothing is saved.

## Gotchas and rules
- Leads with `suspect = true` (spam check could not vouch) are hidden by default; `suspectCount()` feeds the toggle.
- Messages in `MSG` and `errors.ts` are customer-of-the-admin facing: keep them plain.
- Demo data must stay clearly fake (no real phone numbers).
