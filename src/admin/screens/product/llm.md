# src/admin/screens/product

The product editor (`#/products/<id>` and `#/products/new`). A single page of collapsible cards that edits a draft and saves the whole `ProductDoc` through `store.products.save`.

## Files
- `ProductEditor.tsx`: `ProductEditor({ id })` (also default export). Loads the product (`store.products.get`), keeps a `Draft`, a snapshot for the dirty check, saves new photos first (`store.photos.upload`), then the doc, then removes dropped old photos best-effort. Sections: basics, details, options, fits, photos, shop stock, status. Wide screens open all cards; phones open Basics only. Registers `useLeaveGuard`; unfinished photo jobs count as unsaved work.
- `model.ts`: editor state and conversion with no UI: `Draft`, `SpecUi`, `PhotoItem`/`PendingPhoto`, `FitUi`, `OptionUi`, `emptyDraft`, `toDraft(doc, status, featured, inv)`, `toDoc(draft, photos)`, `duplicateOf`, `prefillDraft`, `snapshot`, `runChecks` (errors: name and category required; warnings: part number already used by the same brand, published with no photo, name too long for the site), `siteName`, `keyForLabel`, `invOfDraft`, `formatMoney`, `parseMoney`, `uid`.
- `Basics.tsx`: name, brand (can add a brand), category picker, part number and alternates, description.
- `Details.tsx`: spec rows with suggested keys per category (`catalogue.specKeys`).
- `Options.tsx`: "sold in sizes or sides" (pack size, side, size values with their own part numbers).
- `Fits.tsx`: which cars it fits (make, model, years, fuel note), "fits all cars" toggle, fit note.
- `Photos.tsx`: `Photos`, `PhotosApi`. Queue of picked files, one processed at a time with `processProductPhoto` (progress text per stage), preview, "Keep original background" rerun, "Use this" to add, reorder, delete. The first photo is the cover.
- `ShopStock.tsx`: private shelf, count, "running low at" (never on the website).
- `controls.tsx`: self-contained small controls: `Ic` icon, `Card`, `Field`, `Seg`, `SwitchRow`, `ChipsInput`, `Sheet`, `PickerSheet`, `PickButton`, `MoveButtons`.
- `editor.css`: dark styles scoped under `.pe` so they cannot leak.

## Gotchas and rules
- Editing a catalogue (base) product stores only changed fields; a shop-made product stores the full doc.
- Photos are square 1:1, processed in the browser (see `../../photos/llm.md`); they are uploaded only on Save.
- Public text produced from these fields must never claim parts are sourced from vendors; stock label values are "In stock" and "Available on order".
