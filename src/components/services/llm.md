# src/components/services

Pieces of the /services pages. Copy comes from `src/content/service-copy.ts` and `src/content/shop.ts`.

## Files
- `ServiceTiles.astro`: grid of service tiles. Props: `items: ServiceTile[]`, `compact?`. Used by: pages/services/index, services/[slug].
- `ServiceIcon.astro`: line icon per service. Props: `name: ServiceIconName`, `size=22`. Used by: ServiceTiles, services pages.
- `ServicePhoto.astro`: framed photo from `public/photos/<name>-{720,1200,1600}.webp`. Props: `name`, `alt`, `ratio?`, `eager?`, `class?`, `position?`. Used by: pages/index, services/index, services/[slug].
- `AskPanel.astro`: numbered "Ask us" panel with WhatsApp and Call. Props: `settings`, `message`, `n=2`, `title?`, `id?`. Uses ContactLink and `enquiry/FormStep`. Used by: pages/delivery, services/index, services/[slug].

## Gotchas and rules
- A new service photo needs a new file name (cached 30 days).
