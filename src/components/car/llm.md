# src/components/car

The "My car" feature: a strip showing the visitor's remembered car and a picker dialog. Pages are edge-cached, so the server renders empty shells and `src/scripts/my-car.ts` fills them from localStorage (`src/scripts/car-context.ts`).

## Files
- `MyCar.astro`: strip with the car name, Change and Remove, or "Add your car". Props: `fit?` (on a product page, also says whether the part is listed for the car; hook `data-fit`), `prompt?`, `wideOnly?`, `showAction?`, `class?`. Hooks: `data-my-car`, `data-mc-*`, `data-car-change`, `data-car-remove`, `data-wa-car`. Hidden without JS. Used by: listing/Listing, pages/part/[slug], pages/category/[slug].
- `CarDialog.astro`: one per page; make then model selects, Save and Remove. Opened by any `[data-car-change]`. Hooks: `data-car-dialog`, `data-car-form`, `data-car-make`, `data-car-model`, `data-car-save`, `data-car-remove`, `data-car-err`, `data-car-close`. Models load from `/api/cars` on first open (`scripts/cars-list.ts`). Bottom sheet on phones, side panel from 768 px. Used by: layouts/Base.

## Gotchas and rules
- Car list is cached in localStorage per `<html data-v>` site version (set in Base.astro).
- Changing the car navigates differently per page type (see header of `scripts/my-car.ts`).
