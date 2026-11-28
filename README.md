# Raghav Motors website

Catalogue site for Raghav Motors, 87 Rajpur Road, Dehradun: public catalogue (WhatsApp and call enquiries, no prices) plus an admin panel at /admin.

Stack: Astro 5 on Cloudflare Workers with static assets (server-rendered, 60 s edge cache), Preact admin, Supabase (Postgres, Auth, Storage). Team rules and folder ownership: CLAUDE.md.

## Run
- `npm install`, then `npm run dev`: runs on SAMPLE data with no configuration (admin in demo mode, nothing saved).
- `npm run build && npm run preview`: production build in the local Cloudflare runtime.
- Against a local database: `scripts/local-backend.sh start`, then `scripts/local-backend.sh env` (see scripts/local-backend/README.md).

## Test
- Database: `bash supabase/tests/run.sh`
- Weekly job: `cd workers/weekly-job && npm test`
- Local backend end to end: `scripts/local-backend.sh smoke`
- Site: `npx astro check`

## Deploy notes (nothing is deployed yet)
- PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY and PUBLIC_SITE_URL must be set in the Cloudflare BUILD variables (Worker settings, Build): /admin is prerendered and the values are inlined. Changing one needs a rebuild.
- If PUBLIC_SUPABASE_URL is missing at build time the site builds in SAMPLE and demo mode, with noindex on every page.
- Supabase project setup: docs/backend-setup.md. Data contract: docs/data-contract.md.
- Wipe the SAMPLE catalogue before launch (statement at the end of supabase/seed.sql).
- The photo upload must be tested on a real iPhone before launch (checklist in docs/backend-setup.md step 9).
