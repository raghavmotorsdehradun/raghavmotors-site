-- Product specs: the maker's facts as a flat JSON object, e.g.
--   {"warranty": "36 months", "voltage": "12 V", "capacity": "35 Ah"}
-- The public site prints every non-empty field with a label (src/lib/specs.ts); unknown keys still show.
alter table public.products
  add column if not exists specs jsonb not null default '{}'::jsonb;

alter table public.products
  add constraint products_specs_is_object check (jsonb_typeof(specs) = 'object');

comment on column public.products.specs is
  'Maker facts as a flat {key: display value} object. Null or empty fields are not shown on the site.';
comment on column public.products.code is
  'Shop code (RM1001...). For the shop''s own use; not shown on the public site.';

-- The WhatsApp message no longer carries the shop code (the product link identifies the part).
alter table public.shop_settings alter column whatsapp_template set default
  'Hi Raghav Motors, I''m interested in {name} (Part no. {part_number}) for my {car}. {link}';
update public.shop_settings
   set whatsapp_template = replace(whatsapp_template, ', code {code})', ')')
 where whatsapp_template like '%, code {code})%';
