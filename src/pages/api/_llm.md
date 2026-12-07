# src/pages/api

Public JSON and form endpoints (all `prerender = false`).

## Files
- `search.ts`: `GET /api/search`. Type-ahead (max 6 results) and `count=1` mode. Params `q`, `category`, `model`, `brand` (repeatable), `size` (repeatable). Uses `components/catalogue/lib` helpers (`cleanQuery`, `isSearchable`, `resolveFilters`, `pickBrands`, `pickSizes`, `dropLookAlikes`) and `getData().listProducts`. Meta line is key spec plus fit, never a part number. Cache `public, max-age=0, s-maxage=60, stale-while-revalidate=600`; 500 answers are `no-store`. Edge-cached by the middleware (allow-listed there); rate limited by `RL_SEARCH`.
- `cars.ts`: `GET /api/cars`. `{ makes: [{ slug, name, models: [[key, slug, name]] }] }` for the "My car" picker (`scripts/my-car.ts`). Cache `max-age=300, s-maxage=3600, stale-while-revalidate=86400`; failure 503 `no-store`.
- `lead.ts`: `POST /api/lead`. Saves a lead server-side: Origin must match (and a `Sec-Fetch-Site: cross-site` header is refused), `application/json`, max 8 KB (read capped), soft per-IP limit 12 per 10 min per isolate, honeypot field `hp`, Turnstile check (`lib/lead-gate.ts`): rejected token is dropped silently (204), missing or errored token is saved with `suspect = true`. Saves through DB function `submit_enquiry(payload, LEAD_GATE_SECRET)`, or a plain insert when no gate secret is set. Whitelisted text fields and types only. Always `no-store`.
- `admin/`: see [admin/_llm.md](admin/_llm.md).

## Gotchas and rules
- The middleware only edge-caches `/api/search` and `/api/cars`; every other `/api/*` is uncached. Those two also get a browser `max-age` (300 s and 3600 s) from the middleware (`API_BROWSER`).
- `/api/` is Disallowed in robots.txt. Error bodies are deliberately bare.
- The browser path in `lib/data/enquiries.ts` also exists (direct insert with the public key); keep both paths' field rules in step with the DB constraints.
