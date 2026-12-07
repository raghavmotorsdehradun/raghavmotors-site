# src/admin/data

Data access for the admin's Leads features (people, enquiries, saved replies, most asked, follow-ups) and the single error type used by the whole admin.

## Files
- `errors.ts`: `AppError(kind, message, code?)` with `kind` in `login | expired | network | denied | duplicate | inuse | invalid | notfound | other`; `MSG` (plain-sentence messages the shopkeeper can read); `toAppError(err)` (maps Supabase/Postgres/network errors and constraint names to sentences); `run(fn)` (runs a supabase-js call, throws an `AppError` on any problem, returns non-null data). Used by every admin module.
- `enquiries-lib.ts`: types and pure helpers, no database. `LeadRow`, `PersonRow`, `LeadFilters`, `LeadsApi`, `RepliesApi`, `SavedReply`, `MostAskedRow`, labels (`TYPE_LABEL`, `STATUS_LABEL`, `RANGE_LABEL`), India-time helpers (`ist`, `todayIst`, `addDays`, `daysLate`), phone and WhatsApp links (`showPhone`, `waLink`, `waText`, `fillReply` which fills `{name}` and `{part}`), `safeMapUrl`, `searchParts`, `personKey`, CSV export (`buildCsv`, `downloadCsv`, `csvName`), `PAGE = 50`.
- `enquiries-api.ts`: `leadsApi()` returns the singleton `LeadsApi`: Supabase when `DB_ENABLED`, else the demo. `seedDemo(products)` points demo "most asked" rows at real catalogue products (no-op with Supabase). Used by Leads, Asked, PhotoQueue, Replies, followups, Home, App (new-leads count).
- `enquiries-supabase.ts`: `makeSupabaseLeads()`. Reads views `admin_leads` (people) and `admin_enquiry_list` (enquiries) with filters, search (`ilike` on text, `like` on digits), range, due follow-ups, suspect toggle; updates status, note and follow-up date; saved replies table; most asked; photo signed URLs; delete with photos; CSV export. Admins only, enforced by RLS.
- `enquiries-demo.ts`: `makeDemoLeads()`, in-memory SAMPLE leads ("Sample Customer N", phones 98000000NN, emails `.invalid`, SVG sample photos). Nothing is saved.
- `sources-lib.ts`: types and pure helpers for "Where enquiries come from", no database. `TapPoint`, `LeadPoint`, `RawSources`, `SourcesApi`, `MAX_TAPS` (20,000), `MAX_LEADS` (5,000), India-time helpers (`istHour`, `istWeekday`, `istDayKey`), `kindOf(path)`, `pageName(path, names)` (slug to readable name via `namesOf(catalogue)`), `SOURCE_LABEL`/`sourceLabel`, `summarise(raw, names)` (totals now and before, pages, kinds, buttons, towns, hours, weekdays) and `dailyFor(raw, path)`.
- `sources-api.ts`: `sourcesApi()` singleton, Supabase when `DB_ENABLED` else demo. `sources-supabase.ts`: reads `enquiry_taps` (created_at, channel, source, page_path) and `enquiries` (created_at, type, source, page_path, only `suspect = false`) newest first, 1,000 rows per request with `range`, for twice the period (current plus previous), caps at 20,000 taps and 5,000 leads, cached 5 min per period in memory. When capped, `tapsFrom` is the oldest row held and the screen says "Showing the latest N"; the change figures hide if the earlier period is not fully covered. No server aggregate RPC: the client path is the only one. `sources-demo.ts`: deterministic made-up rows (seeded random numbers), same every visit.

## Gotchas and rules
- Leads with `suspect = true` (spam check could not vouch) are hidden by default; `suspectCount()` feeds the toggle.
- Messages in `MSG` and `errors.ts` are customer-of-the-admin facing: keep them plain.
- Tap data holds no personal data (no phone, IP or place): keep it that way. "By town" counts taps on each town's delivery page; it is not where the visitor is.
- Demo data must stay clearly fake (no real phone numbers).
