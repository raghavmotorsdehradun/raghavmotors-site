# Raghav Motors website: team brief (read fully before working)

Catalogue website for RAGHAV MOTORS, a car parts and accessories shop at 87 Rajpur Road, Dilaram Bazaar, opp. Pantaloons Showroom, Dehradun 248001. Phone and WhatsApp 097191 91710 (wa.me/919719191710, tel:+919719191710). Counter 10 AM to 8 PM, all 7 days; parts supplied 24x7 on call or WhatsApp. No logo yet (wordmark "Raghav Motors").

## Hard rules
- Work only inside /home/user/raghavmotors-site (local git repo, branch main). Commit often with clear messages; only `git add` the paths your team owns. NEVER push, never create a GitHub repo, a Supabase project, a Cloudflare project, or deploy anything. Never ask for or store passwords or keys. No secrets in the repo (.env is gitignored; commit .env.example only).
- Do not install node_modules on /mnt/project-files (network mount). It is read-only reference for you; the project lead syncs the repo there.
- Free tiers only: Cloudflare Pages/Workers free, Supabase free.
- No prices anywhere. Every product leads to "Ask on WhatsApp" (prefilled message with name, RM code, part number, link) or "Call the shop". English only.
- Never invent facts (years in business, ratings, reviews, customer counts, brand partnerships). Sample categories, makes and products are placeholders: keep them in seed/fixture files only, clearly marked SAMPLE, never hard-coded in pages.
- Questions, blockers and decisions that need the owner go to the project lead in your final report (section "Questions for the project lead"). Do not stall on them: pick the sensible default, note it, continue.

## Sources of truth (read the ones relevant to you)
- /mnt/project-files/raghavmotors/database/ : README.md, 01_schema.sql, 02_functions.sql, 03_rls.sql, 04_storage.sql, admin-contract.md (every call the site and admin make), storage.md (photo pipeline, /img proxy, weekly job). APPROVED: square 1:1 photos, 30-day Recently deleted, RM codes shown to customers.
- /mnt/project-files/raghavmotors/design/brand-directions/Combined.dc.html : the WORKING design direction (phone home page, with scroll motion). Main.dc.html + StudioSheet.dc.html are the Studio brand sheet it borrows layout from; Night.dc.html + NightSheet.dc.html the motion source. Refinements will come later, so keep all tokens in one place.
- /mnt/project-files/raghavmotors/design/design-quality-SKILL.md : quality standard. Its section 7 ban on parallax is OVERRIDDEN by the owner: he wants parallax and premium scroll motion ("$10,000 build" feel), but it must stay fast (transform/opacity only, no scroll-jacking, light on low-end Android) and fully respect prefers-reduced-motion.
- /mnt/project-files/raghavmotors/frontend-notes.md : earlier frontend outline and risks.
(/mnt/project-files can be a symlinked network mount: always use a trailing slash on directory paths and never search the whole folder.)

## Design direction in short
Studio layout: white / #EDEDEB stage, near-black #0A0A0A ink, no accent colour (WhatsApp green only on WhatsApp actions), Schibsted Grotesk (400/500/600, tight tracking at large sizes) + JetBrains Mono for part numbers and RM codes, hairlines not cards, square corners or one pill, text links with arrows. Night Garage motion: dark #0B0B0C spotlight hero with a brake disc that spins, grows and drops on scroll, header that switches from dark to light, sideways-moving workshop headline. Premium, minimal, specific to this shop. Self-host and subset the fonts (no Google Fonts request at runtime).

## Stack (decided by the project lead)
- Astro 5, TypeScript strict, `output: 'server'` with @astrojs/cloudflare (Cloudflare Pages). Public pages are server-rendered with `Cache-Control: public, s-maxage=60, stale-while-revalidate=600` and ship almost no JS (small vanilla scripts for motion, search, tap tracking).
- Admin at /admin: Preact islands, client-side, talking to Supabase directly with supabase-js v2 and the anon key under RLS. noindex, Disallow in robots.txt.
- Data: Supabase (Postgres, Auth, Storage). Env: PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SITE_URL.
- Photos served via the site route /img/<bucket>/<path> (proxy to Supabase storage, cached a year, immutable).
- No Supabase project exists yet. The site must run with NO env set: the data layer (src/lib/data/) exposes one typed interface with two implementations, Supabase and a local SAMPLE fixture implementation, chosen by whether PUBLIC_SUPABASE_URL is set. The admin also needs a fixture/demo mode (in-memory, clearly bannered "Demo data, nothing is saved") so its UI can be reviewed before Supabase exists.
- Plain CSS with custom properties (tokens in src/styles/tokens.css). No Tailwind, no UI kit.
- npm. Node 22.

## Folder ownership
| Path | Owner |
|---|---|
| supabase/ (migrations, seed.sql, tests, config) | Backend |
| workers/weekly-job/ (Cloudflare cron Worker) | Backend |
| src/lib/database.types.ts (hand-written or generated DB types, the shared contract) | Backend |
| docs/backend-setup.md, docs/data-contract.md, scripts/local-backend.* | Backend |
| package.json, astro.config.*, src/** (except database.types.ts), public/** | Frontend |
| src/lib/data/** (data layer + fixtures), src/pages/img/** | Frontend |
| CLAUDE.md, README.md | Project lead |
A team needing a change in the other team's path writes the request in its final report instead of editing.

## Team structure
Each stream has a lead (Opus) who plans, splits the work into non-overlapping packages with explicit file ownership, delegates the building to Sonnet builder subagents (Agent tool, model "sonnet", run in parallel where packages do not overlap), reviews and tests their output, fixes or sends back what is weak, and reports to the project lead. Builders get this file plus a precise package brief. Give every subagent the hard rules above.

## Definition of done for any package
Builds clean (`npm run build`, `npx astro check` for frontend), tested for real (run it, load pages in the pre-installed Playwright Chromium at 360 px and desktop; do NOT run `playwright install`), committed, and the report lists what was verified versus not verified.
