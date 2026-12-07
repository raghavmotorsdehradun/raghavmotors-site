# src/pages/admin/enquiries

- `index.astro`: `/admin/enquiries/?id=<uuid>`. Prerendered; mounts the same admin `App` as `/admin`. The link is what the shop's WhatsApp lead message contains; `App.tsx` `startHash()` reads `?id=` and opens `#/leads/<id>`.
