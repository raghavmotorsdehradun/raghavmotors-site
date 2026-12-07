# src/pages/dev

Developer-only routes. Disallowed in robots.txt and never edge-cached.

## Files
- `kit.astro`: `/dev/kit`, a component kit page showing shared components with sample data. Returns 404 (noindex) unless `import.meta.env.DEV` and `SAMPLE_MODE` are both true.
- `ds-test.json.ts`: `/dev/ds-test.json`, a data-layer smoke test (category tree, listings, search, product, related). 404 outside `astro dev`. Its slugs (`brake-pads`, `maruti-suzuki`, `front-brake-pad-set`) come from the old SAMPLE fixture, so against the real catalogue many results will be null.
