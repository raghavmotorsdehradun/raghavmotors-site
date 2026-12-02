-- 21. Leads: optional name, phone OR email, the product pop-up, junk guard, admin_leads.
-- Ids: 1e000000-0000-4000-8000-0000000001NN.

-- ---------------------------------------------------------------------
-- Visitor insert (RLS as anon)
-- ---------------------------------------------------------------------
begin;
select tests.as_anon();
select tests.eq(tests.rows($$insert into public.enquiries (id, type, phone, page_path, source, product_ref, product_name, offers_ok)
  values ('1e000000-0000-4000-8000-000000000101', 'product', '+91 98765 01234', '/part/front-brake-pad-set', 'product_price', 'front-brake-pad-set', ' Front Brake Pad Set ', true)$$)::text,
  '1', 'anon saves a product lead with a phone only (no name, no email)');
select tests.eq(tests.rows($$insert into public.enquiries (id, type, email, page_path, source, product_ref, product_name)
  values ('1e000000-0000-4000-8000-000000000102', 'product', '  Buyer@Example.COM ', '/part/oil-filter', 'product_price', 'oil-filter', 'Oil Filter')$$)::text,
  '1', 'anon saves a product lead with an email only');
select tests.eq(tests.rows($$insert into public.enquiries (type, name, phone, email, page_path, source, product_ref, product_name)
  values ('product', 'Sample Customer', '9812300001', 'both@example.com', '/part/oil-filter', 'product_price', 'oil-filter', 'Oil Filter')$$)::text,
  '1', 'anon saves a product lead with name, phone and email');
select tests.throws($$insert into public.enquiries (type, name, page_path, source, product_ref) values ('product', 'Only A Name', '/part/oil-filter', 'product_price', 'oil-filter')$$,
  '23514', 'a lead with a name but no phone and no email is refused');
select tests.throws($$insert into public.enquiries (type, page_path, source) values ('product', '/part/oil-filter', 'product_price')$$,
  '23514', 'a lead with neither phone nor email is refused');
select tests.throws($$insert into public.enquiries (type, phone, email, page_path) values ('other', '  ', '   ', '/')$$,
  '23514', 'blank phone and blank email count as nothing');
select tests.throws($$select * from public.enquiries$$, '42501', 'anon cannot read leads');
select tests.throws($$select * from public.admin_leads$$, '42501', 'anon cannot read admin_leads');
select tests.throws($$insert into public.enquiries (type, phone, page_path, product_ref) values ('product', '9812300002', '/', 'Bad Ref!')$$, '23514', 'product_ref must look like a page slug');
select tests.throws($$insert into public.enquiries (type, phone, page_path, product_name) values ('product', '9812300002', '/', repeat('n', 121))$$, '23514', 'product_name over 120 characters refused');
select tests.throws($$insert into public.enquiries (type, name, page_path, phone) values ('part_request', null, '/request-a-part', '9812300003')$$, '23514', 'a part request still needs a name (the form asks for it)');
select tests.throws($$insert into public.enquiries (type, name, email, page_path, message) values ('part_request', 'Name', 'a@b.in', '/request-a-part', 'Clutch')$$, '23514', 'a part request still needs a phone');
select tests.reset();
select tests.eq((select name is null and phone = '9876501234' and product_name = 'Front Brake Pad Set' and source = 'product_price' and offers_ok
                   from public.enquiries where id = '1e000000-0000-4000-8000-000000000101')::text, 'true', 'phone normalised to 10 digits, name null, product name trimmed');
select tests.eq((select email || '|' || coalesce(phone, 'none') from public.enquiries where id = '1e000000-0000-4000-8000-000000000102'), 'buyer@example.com|none', 'email trimmed and lower-cased, phone null');
rollback;

-- ---------------------------------------------------------------------
-- Junk guard
-- ---------------------------------------------------------------------
begin;
select tests.as_anon();
select tests.throws($$insert into public.enquiries (type, phone, page_path) values ('product', '9999999999', '/')$$, '23514', 'all-same-digit phone is not a contact: refused');
select tests.throws($$insert into public.enquiries (type, phone, page_path) values ('product', '+91 98765 43210', '/')$$, '23514', 'the 9876543210 pattern is refused');
select tests.throws($$insert into public.enquiries (type, phone, page_path) values ('product', '8888888888', '/')$$, '23514', '8888888888 refused');
select tests.lives($$insert into public.enquiries (id, type, phone, email, page_path) values ('1e000000-0000-4000-8000-000000000111', 'product', '7777777777', 'real@example.com', '/')$$, 'a fake phone with a real email: the email is kept');
select tests.lives($$insert into public.enquiries (type, phone, page_path) values ('product', '9719191710', '/')$$, 'a normal number passes');
select tests.reset();
select tests.eq((select coalesce(phone, 'null') from public.enquiries where id = '1e000000-0000-4000-8000-000000000111'), 'null', 'the fake phone was dropped from that row');
rollback;

-- Same person, same product: one row (type product, 30 minutes)
begin;
select tests.as_anon();
select tests.eq(tests.rows($$insert into public.enquiries (type, phone, page_path, product_ref, source) values ('product', '9812300010', '/part/oil-filter', 'oil-filter', 'product_price')$$)::text, '1', 'first product lead stored');
select tests.eq(tests.rows($$insert into public.enquiries (type, phone, page_path, product_ref, source) values ('product', '9812300010', '/part/oil-filter', 'oil-filter', 'product_price')$$)::text, '0', 'the same number again for the same product is skipped quietly');
select tests.eq(tests.rows($$insert into public.enquiries (type, phone, page_path, product_ref, source) values ('product', '9812300010', '/part/brake-disc', 'brake-disc', 'product_price')$$)::text, '1', 'the same number for another product is stored');
select tests.eq(tests.rows($$insert into public.enquiries (type, email, page_path, product_ref, source) values ('product', 'x@example.com', '/part/oil-filter', 'oil-filter', 'product_price')$$)::text, '1', 'another person for the same product is stored');
select tests.eq(tests.rows($$insert into public.enquiries (type, email, page_path, product_ref, source) values ('product', 'x@example.com', '/part/oil-filter', 'oil-filter', 'product_price')$$)::text, '0', 'the same email again for the same product is skipped');
select tests.reset();
select tests.eq(tests.scalar($$select count(*) from public.enquiries$$), '3', 'three rows kept');
rollback;

-- Flood guard on email-only leads
begin;
select tests.as_anon();
select tests.lives($$insert into public.enquiries (type, email, page_path) select 'other', 'flood@example.com', '/' from generate_series(1, 5)$$, 'five from one email accepted');
select tests.throws($$insert into public.enquiries (type, email, page_path) values ('other', 'FLOOD@example.com', '/')$$, 'PT429', 'the sixth from the same email gets PT429');
rollback;

-- ---------------------------------------------------------------------
-- Admin views
-- ---------------------------------------------------------------------
begin;
insert into public.enquiries (id, type, name, phone, email, message, page_path, product_ref, product_name, status, created_at) values
 ('1e000000-0000-4000-8000-000000000121', 'product',      'Old Name', '9812300021', null,        null,     '/part/oil-filter', 'oil-filter', 'Oil Filter', 'contacted', now() - interval '3 days'),
 ('1e000000-0000-4000-8000-000000000122', 'product',      null,       null,         'p1@example.com', null, '/part/oil-filter', 'oil-filter', 'Oil Filter', 'new',       now() - interval '2 days'),
 ('1e000000-0000-4000-8000-000000000123', 'part_request', 'New Name', '9812300021', 'p1@example.com', 'Clutch plate', '/request-a-part', null, null,    'new',       now() - interval '1 day'),
 ('1e000000-0000-4000-8000-000000000124', 'product',      null,       null,         'solo@example.com', null, '/part/brake-disc', 'brake-disc', 'Brake Disc', 'new',    now() - interval '1 hour'),
 ('1e000000-0000-4000-8000-000000000125', 'workshop',     'Third',    '9812300025', null,        'Service', '/workshops', null, null,              'closed',    now() - interval '2 hours');

select tests.as_user();
select tests.eq(tests.scalar('select count(*) from public.admin_leads'), '0', 'a non-admin sees no people');
select tests.reset();

select tests.as_admin();
select tests.eq(tests.scalar('select count(*) from public.admin_leads'), '3', 'three people: p1 joins its phone, solo by email, third by phone');
select tests.eq(tests.scalar($$select name || '|' || phone || '|' || email || '|' || enquiry_count || '|' || new_count || '|' || last_status || '|' || last_type || '|' || last_asked
                                from public.admin_leads where person_key = '9812300021'$$),
                'New Name|9812300021|p1@example.com|3|2|new|part_request|Clutch plate', 'the person: latest name, phone, email, counts, last status and what they last asked');
select tests.eq(tests.scalar($$select person_key || '|' || coalesce(phone, 'none') || '|' || coalesce(name, 'none') from public.admin_leads where email = 'solo@example.com'$$),
                'solo@example.com|none|none', 'an email-only person is keyed by the email');
select tests.eq(tests.scalar($$select array_to_string(types, ',') from public.admin_leads where person_key = '9812300021'$$), 'part_request,product', 'types asked');
select tests.eq(tests.scalar($$select all_asked from public.admin_leads where person_key = '9812300021'$$), 'Clutch plate | Oil Filter', 'all_asked lists everything the person asked about (for search)');
select tests.eq(tests.scalar($$select product_ref || '|' || product_name from public.admin_enquiry_list where id = '1e000000-0000-4000-8000-000000000124'$$), 'brake-disc|Brake Disc', 'admin_enquiry_list shows product_ref and product_name');
select tests.eq(tests.rows($$update public.enquiries set status = 'contacted', admin_note = 'Called' where id = '1e000000-0000-4000-8000-000000000124'$$)::text, '1', 'admin marks a lead contacted');
select tests.throws($$update public.enquiries set product_ref = 'x' where id = '1e000000-0000-4000-8000-000000000124'$$, '42501', 'admin cannot rewrite what the customer sent (product_ref)');
rollback;
