# src/components/jump

Message builder for the jump start form (no Astro components here).

## Files
- `message.ts`: pure, shared by the server render (no-JS link) and `src/scripts/jump-start.ts`. Key exports: `JumpFields`, `FUEL_TYPES` (Petrol, Diesel, CNG, Hybrid, EV), `fuelOf(s)`, `MAPS_LINK` (regex for the only accepted maps link), `mapsLink(lat, lng)`, `jumpMessage(v)`: "Hi Raghav Motors, I need a jump start." plus car, fuel, area, location lines; empty parts are left out. Used by: `enquiry/RequestForm.astro`, `src/scripts/enquiry.ts`, `src/scripts/jump-start.ts`, `src/scripts/request-form.ts`, `pages/jump-start.astro`.

## Gotchas and rules
- Nothing here may block sending. The jump start page itself is `src/pages/jump-start.astro`.
