# src/pages/img

- `[...path].ts`: `GET /img/<bucket>/<path>`, the photo proxy. Only buckets `product-images` and `site-images`; path must match `[A-Za-z0-9._-/]` with no `..`; requires `PUBLIC_SUPABASE_URL` (else 404). Fetches `<SUPABASE_URL>/storage/v1/object/public/<bucket>/<path>`, accepts only `image/*` content, answers `Cache-Control: public, max-age=31536000, immutable` and `X-Content-Type-Options: nosniff`, and stores the response in the Cloudflare Cache API (`waitUntil`). SVG responses get `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`. Misses cache 60 s. The middleware lets `/img/*` through untouched, and Worker `shield` rate limits apply.

## Gotchas and rules
- File names carry a random id so a URL never changes content; that is why `immutable` is safe. Never overwrite a storage path in place.
- Static photos (`/sample/*`, `/cat-art/*`, `/articles/img/*`) are served from `public/`, not through this route.
