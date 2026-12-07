# workers/weekly-job/test/

## Files
- `job.test.ts`: vitest suite for `src/index.ts` with a mocked `fetch` (no network). Groups: happy path (5 calls when nothing to delete), subrequest budget, purge, orphans, enquiry photos (90-day retention), failure isolation, storage check. Run `npm test` in `workers/weekly-job`.

## Gotchas and rules
- Which files count as orphans or expired is tested in SQL (`supabase/tests/sql/19_review_fixes.sql`, `20_enquiries.sql`), not here.
