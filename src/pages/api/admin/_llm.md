# src/pages/api/admin

- `base.json.ts`: `GET /api/admin/base.json`. Returns the bundled `lib/data/catalogue.gen.json` text unchanged (`Content-Type: application/json`), with a SHA-256 based `ETag` (304 on `If-None-Match`) and `Cache-Control: public, max-age=300`. The data is already public. Consumed by `src/admin/store/make.ts` (`fetchBase`), which falls back to importing the JSON if this route fails. Despite the folder name it needs no login.
