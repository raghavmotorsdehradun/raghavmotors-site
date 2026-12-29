# docs/

Project documents (markdown only, no code). Some are written for the project lead or the owner, some are briefs that guided earlier work. `CLAUDE.md` at the repo root has the hard rules; where a doc here disagrees with it or with current code, trust code and CLAUDE.md.

## Files
- `KNOWLEDGE_BASE.md`: the one-stop project knowledge base (read first in any session): business facts and rules, decisions, design, live addresses, stack, deploy and git rules, accounts (names only), shared folder map, open items. Keep it current.
- `brand-assets/`: logo, cover and banner PNGs for social profiles (`README.md` lists each).
- `backend-setup.md`: checklist for creating the real Supabase project (nothing done yet): project, one-paste `supabase/setup/1-setup.sql`, logins, safety settings, which key goes where, weekly job deploy, loading the catalogue, types, post-setup check list, local development backend.
- `data-contract.md`: every call the site and admin make to Supabase (logins, product list, add/edit, categories, settings, enquiry stats, public reads, bulk upload, error mapping, storage rules, saved enquiries and customer photos). Built from the approved `admin-contract.md` plus changes made in review.
- `admin-overlay.md`: how the shop's edits (the overlay) sit over the bundled catalogue: tables from migration `20261202000100_admin_overlay.sql`, `site_overlay()`, site merge, admin panel in `src/admin`.
- `spam-protection.md`: Cloudflare Turnstile and the lead gate. How a lead travels from form to `/api/lead` to `submit_enquiry`, how to turn it on, admin view, local testing. Never blocks WhatsApp.
- `bot-protection.md`: three layers that keep bots from using the free tiers: Cloudflare zone rules, the Worker bot shield (`src/lib/security/shield.ts`, called first in `src/worker.ts`), Supabase side limits; status as of 7 Dec 2026. Never blocks customers, Google, Bing or AI crawlers allowed by robots.txt.
- `frontend-packages-r2.md`: frontend review round 2 (dark theme): research on dark car-maker sites, the design system (values live in `src/styles/tokens.css`), content sources, builder rules, package list and state after the foundation.
- `go-to-market.md`: plan for the family (written 3 Dec 2026; points to `gtm/growth-plan.md`): ground rules, what the site is for, launch checklist, Google Business Profile, Justdial, Instagram and Facebook, WhatsApp, workshops, partnerships, measuring without analytics, 30/60/90 days.

- `analytics.md`: PostHog: goals, funnel, event list, what is masked, test visits, switching off the shop's own phones. `privacy-draft.md`: privacy page wording, not published.
- `caching.md`: free-plan limits and how the site stays inside them: what is cached where (browser, Cloudflare, Worker, Supabase), the build guard `scripts/check-assets.mjs`, budget table (reviewed 7 Dec 2026). Also: what a cold page hit costs, the stale-while-revalidate design across site versions (one edge entry per URL, never stale across a deploy), and the optional `scripts/warm-cache.mjs` warm-up.
- `security.md`: pre-launch security review (7 Dec 2026): what was checked and found sound, findings and fixes (see migration `20261207000200_security_hardening.sql`), what stays open.
- `seo-launch.md`: launch-day SEO and AI search additions: why Bing matters (ChatGPT search, Copilot), IndexNow (`scripts/seo/indexnow.mjs`, key file in `public/`), steps after the real domain serves with `PUBLIC_INDEXABLE=true`. Google steps live outside the repo.
- `seo-submit.md`: owner checklist for Google Search Console, Bing Webmaster Tools, Apple Business Connect and IndexNow after a release.
- `gtm/growth-plan.md`: growth plan to triple revenue (7 Dec 2026): rules, targets, trade and hill-town engines, selling habits, repeat buying. Builds on `go-to-market.md`.

## Subfolders
- `gtm/print/` (print designs for the go-to-market plan, no separate llm.md; `README.md` lists each piece and use): `build.py <outdir>` writes the SVGs in millimetres (trade card front and back, A6 hill-town card, 50x30 battery sticker) with the Saira font embedded from `gtm/print/fonts/saira-var.woff2` (kept for print only; the website uses Google Sans Flex), the round 3D logos from the design folder under `/mnt/project-files/` and a WhatsApp QR (needs `segno`); `render.js <dir>` (Playwright, pre-installed Chromium) turns each SVG into a PNG and a one-page PDF. The generated `.svg`, `.png`, `.pdf` files are committed.
- `articles/` (briefs for the car guides section, no separate llm.md):
  - `brief.md`: rules for the roughly 100 guides: hard rules, file format, images, main-site category slugs, working rules for subagents, style reference.
  - `redesign-brief.md`: owner feedback of 3 Dec 2026 on guides home and article page, marketing links back to the shop, image pass, budget.
  - `topics.md`: 100 launch topics with fixed slugs and writer split (W1 to W4). `topics-batch2.md`: extra topic ideas. `topics-batch3.md`: 30 further guides from gap analysis (titles only were read from another blog; writers must not copy it).
  - Code that uses these: `src/lib/articles.ts`, `src/pages/articles/**`, helper scripts in `scripts/articles/`.

## Gotchas and rules
- `frontend-packages-r2.md` and parts of `data-contract.md` are dated (Studio white layout and sample-only data); the current design is light by default (dark available) with Google Sans Flex and a lime accent, and the live catalogue is bundled JSON plus the Supabase overlay.
- `docs/screenshots/` is gitignored output of `scripts/shoot.cjs`.
