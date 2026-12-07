# src/components/enquiry

The request-a-part / order-service form and the fields shared by every enquiry form (request, jump start, workshops). Works without JS: a GET form that re-renders a preview and a ready wa.me link; `scripts/request-form.ts` adds live preview, photo upload, save and WhatsApp.

## Files
- `RequestForm.astro`: the form for `/request` (`kind='request'`) and `/order-service` (`kind='order'`: parts list, chassis number, collect or deliver). Props: `settings`, `cars: CarChoice[]`, `action`, `kind?`, `sp: URLSearchParams` (prefill from the URL). Under 360px wide the name and mobile fields stack in one column. Hooks `data-request-form`, `data-preview`, `data-send`, `data-send-label`, `data-send-status`, `data-wa`, `data-kind`. Loads `scripts/request-form.ts`. Used by: pages/request, pages/order-service.
- `message.ts`: pure, shared by server and browser. Key exports: `RequestFields`, `requestMessage(v, kind)`, `EnquiryExtras`, `withEnquiry(base, x)` (adds name/phone/reference). Used by: RequestForm, `scripts/enquiry.ts`, `jump-start.ts`, `request-form.ts`, pages/jump-start.
- `EnquiryFields.astro`: name, mobile, optional email (no tick box). Props: `prefix='enq'`, `nameLabel?`, `required?`, `hint?`, `nameValue?`, `email?`, `showLegend?`. Hooks `data-enq-*`. Read by `bindDetails` in `scripts/enquiry.ts`. Used by: RequestForm, pages/jump-start, pages/workshops.
- `FormStep.astro`: numbered panel. Props: `n`, `title`, `tag?`, `id`, `class?`. Used by: RequestForm, AskPanel, pages/jump-start, delivery, services/[slug].
- `ModelField.astro`: model select that swaps to a text box for "Other". Props: `cars: CarChoice[]`, `make`, `model`, `maxlength=60`. Hooks `data-model-field|select|text`, `data-models`. Behaviour: `scripts/model-field.ts`. Used by: RequestForm, pages/jump-start.
- `PhotoPicker.astro`: up to 5 photos of the old part (JS only; resized on the phone). Props: `max=5`. Hooks `data-photo-*`. Behaviour: `scripts/enquiry-photos.ts`. Used by: RequestForm.
- `MapPanel.astro`: static dark map stand-in with the address, no Google iframe. Props: `settings`. Used by: pages/contact.

## Gotchas and rules
- WhatsApp must always open, even if the save fails; only missing part, name or mobile blocks a send.
- Saving uses `src/lib/data/enquiries.ts`; photos are shrunk in the browser (1200 px max side, under about 400 KB).
- Forms carry no helper paragraphs (owner rule).
