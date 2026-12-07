# workers/

Cloudflare Workers that are separate from the website Worker (which is built from the repo root with `wrangler.jsonc`).

## Subfolders
- `weekly-job/`: cron Worker for Supabase keep-alive, purge and storage hygiene, see weekly-job/llm.md.
