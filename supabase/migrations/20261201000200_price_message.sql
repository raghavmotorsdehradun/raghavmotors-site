-- Product page button now reads "Get price on WhatsApp" (owner, 1 Dec 2026), so the prefilled
-- message asks for the price. Only a template still on an old default is changed; a message the
-- shop wrote itself in the admin is kept.
alter table public.shop_settings alter column whatsapp_template set default
  'Hi Raghav Motors, please share the price of {name} (Part no. {part_number}) for my {car}. {link}';
update public.shop_settings
   set whatsapp_template = 'Hi Raghav Motors, please share the price of {name} (Part no. {part_number}) for my {car}. {link}'
 where whatsapp_template in (
   'Hi Raghav Motors, I''m interested in {name} (Part no. {part_number}) for my {car}. {link}',
   'Hi Raghav Motors, I''m interested in {name} (Part no. {part_number}, code {code}) for my {car}. {link}'
 );
