-- 20. Saved enquiries (personal data) and the private enquiry-photos bucket.
-- Ids: e1 = 1e000000-0000-4000-8000-0000000000NN (lower-case, like crypto.randomUUID()).

-- ---------------------------------------------------------------------
-- Visitor insert: allowed, normalised, never readable back
-- ---------------------------------------------------------------------
begin;
select tests.as_anon();
select tests.eq(tests.rows($$insert into public.enquiries (id, type, name, phone, email, message, car_make, car_model, car_year, page_path, source, offers_ok)
  values ('1e000000-0000-4000-8000-000000000001', 'part_request', '  Amit Rawat ', '+91 97191-91710', ' Amit@Example.COM ', ' Rear wiper motor ', 'Maruti', 'Swift', '2016', '/request-a-part', 'part_request_form', true)$$)::text,
  '1', 'anon inserts a part request');
select tests.throws($$select * from public.enquiries$$, '42501', 'anon cannot read enquiries back');
select tests.throws($$select * from public.admin_enquiry_list$$, '42501', 'anon cannot read admin_enquiry_list');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'X', '9719191710', '/') returning id$$, '42501', 'anon insert with RETURNING is refused (no SELECT right): use return=minimal');
select tests.throws($$update public.enquiries set status = 'closed'$$, '42501', 'anon cannot update enquiries');
select tests.throws($$delete from public.enquiries$$, '42501', 'anon cannot delete enquiries');
select tests.reset();
select tests.eq((select name || '|' || phone || '|' || email || '|' || message || '|' || car_year || '|' || status::text || '|' || offers_ok::text
                   from public.enquiries where id = '1e000000-0000-4000-8000-000000000001'),
                'Amit Rawat|9719191710|amit@example.com|Rear wiper motor|2016|new|true', 'stored trimmed, phone as 10 digits, email lower-case, status new');
rollback;

-- Admin-only fields and created_at cannot be set by a visitor
begin;
select tests.as_anon();
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, status) values ('other', 'X', '9719191710', '/', 'closed')$$, '42501', 'anon cannot set status');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, admin_note) values ('other', 'X', '9719191710', '/', 'hi')$$, '42501', 'anon cannot set admin_note');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, created_at) values ('other', 'X', '9719191710', '/', now() - interval '200 days')$$, '42501', 'anon cannot set created_at (would dodge the photo purge)');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, updated_at) values ('other', 'X', '9719191710', '/', now())$$, '42501', 'anon cannot set updated_at');
rollback;

-- Phone numbers
begin;
select tests.as_anon();
select tests.lives($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'A', '9719191710', '/')$$, 'phone: 10 digits accepted');
select tests.lives($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'B', '919812345678', '/')$$, 'phone: 91 + 10 digits accepted');
select tests.lives($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'C', '09876501234', '/')$$, 'phone: 0 + 10 digits accepted');
select tests.lives($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'D', '+91 70000 11111', '/')$$, 'phone: +91 with spaces accepted');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'E', '12345', '/')$$, '23514', 'phone: too short refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'F', '5719191710', '/')$$, '23514', 'phone: must start with 6-9 (mobile)');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'G', '01352712345', '/')$$, '23514', 'phone: a landline is refused (mobile numbers only)');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'H', '+1 415 555 0100', '/')$$, '23514', 'phone: a foreign number is refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'I', '97191917100', '/')$$, '23514', 'phone: 11 digits not starting with 0 refused');
select tests.throws($$insert into public.enquiries (type, name, page_path) values ('other', 'J', '/')$$, '23514', 'phone: missing is refused');
select tests.reset();
select tests.eq((select string_agg(phone, ',' order by name) from public.enquiries), '9719191710,9812345678,9876501234,7000011111', 'phones stored normalised');
rollback;

-- Other checks
begin;
select tests.as_anon();
select tests.lives($$insert into public.enquiries (type, name, phone, page_path) values ('other', '   ', '9719191710', '/')$$, 'blank name stored as null (leads: the name is optional)');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('workshop', '   ', '9719191710', '/workshops')$$, '23514', 'a workshop/request/jump-start form still needs a name');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', repeat('n', 61), '9719191710', '/')$$, '23514', 'name over 60 characters refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, email) values ('other', 'X', '9719191710', '/', 'not-an-email')$$, '23514', 'bad email refused');
select tests.lives($$insert into public.enquiries (type, name, phone, page_path, email) values ('other', 'Blank email', '9719191710', '/', '  ')$$, 'blank email stored as null');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, message) values ('other', 'X', '9719191710', '/', repeat('m', 1001))$$, '23514', 'message over 1000 characters refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, car_year) values ('other', 'X', '9719191710', '/', '15')$$, '23514', 'car year must be 4 digits');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('part_request', 'X', '9719191710', '/')$$, '23514', 'part request without a message refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('jump_start', 'X', '9719191710', '/jump-start')$$, '23514', 'jump start without any location refused');
select tests.lives($$insert into public.enquiries (type, name, phone, page_path, location_text, car_make, car_model, battery_details) values ('jump_start', 'Typed', '9719191710', '/jump-start', 'Near Clock Tower', 'Hyundai', 'i20', 'Amaron 35Ah, 3 years old')$$, 'jump start with a typed landmark accepted');
select tests.lives($$insert into public.enquiries (type, name, phone, page_path, location_url) values ('jump_start', 'Geo', '9719191711', '/jump-start', 'https://www.google.com/maps?q=30.3255,78.0437')$$, 'jump start with a Google Maps link accepted');
select tests.lives($$insert into public.enquiries (type, name, phone, page_path, location_url) values ('jump_start', 'Short', '9719191712', '/jump-start', 'https://maps.app.goo.gl/DxaD2XCvkRdXesK8A')$$, 'short maps.app.goo.gl link accepted');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, location_url) values ('jump_start', 'X', '9719191710', '/', 'https://evil.example/maps?q=1,2')$$, '23514', 'a non-Google location link refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, location_url) values ('jump_start', 'X', '9719191710', '/', 'http://www.google.com/maps?q=1,2')$$, '23514', 'a plain http location link refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, location_url) values ('jump_start', 'X', '9719191710', '/', 'https://www.google.com.evil.example/maps')$$, '23514', 'a look-alike Google domain refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'X', '9719191710', '/p?phone=1')$$, '23514', 'page_path with a query string refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, source) values ('other', 'X', '9719191710', '/', 'Bad Source!')$$, '23514', 'odd source refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('nonsense', 'X', '9719191710', '/')$$, '22P02', 'unknown type refused');
select tests.lives($$insert into public.enquiries (type, name, phone, page_path, product_id) values ('product', 'Live', '9719191713', '/p/x', '90000000-0000-0000-0000-000000000001')$$, 'product enquiry on a live product accepted');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, product_id) values ('product', 'X', '9719191714', '/p/x', '90000000-0000-0000-0000-000000000005')$$, '42501', 'product enquiry on a hidden product refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, product_id) values ('product', 'X', '9719191714', '/p/x', '90000000-0000-0000-0000-000000000006')$$, '42501', 'product enquiry on a deleted product refused');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path, product_id) values ('product', 'X', '9719191714', '/p/x', '99999999-0000-0000-0000-000000000000')$$, '42501', 'product enquiry on an unknown product refused');
select tests.throws($$insert into public.enquiries (id, type, name, phone, page_path) values ('1e000000-0000-4000-8000-0000000000f1', 'other', 'Dup', '9719191715', '/')$$ || ';' ||
                    $$insert into public.enquiries (id, type, name, phone, page_path) values ('1e000000-0000-4000-8000-0000000000f1', 'other', 'Dup', '9719191715', '/')$$, '23505', 'a repeated id is refused, never overwrites');
rollback;

-- Flood guard
begin;
select tests.as_anon();
select tests.lives($$insert into public.enquiries (type, name, phone, page_path) select 'other', 'Same ' || g, '9719191710', '/' from generate_series(1, 5) g$$, 'five enquiries from one number in 10 minutes accepted');
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'Sixth', '+91 9719191710', '/')$$, 'PT429', 'the sixth from the same number within 10 minutes gets PT429 (HTTP 429)');
select tests.lives($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'Other number', '9719191799', '/')$$, 'another number is not affected');
select tests.reset();
select tests.lives($$insert into public.enquiries (type, name, phone, page_path) select 'other', 'Bulk ' || g, (7000000000 + g)::text, '/' from generate_series(1, 54) g$$, 'the service side is not limited');
select tests.as_anon();
select tests.throws($$insert into public.enquiries (type, name, phone, page_path) values ('other', 'Late', '9719191798', '/')$$, 'PT429', 'more than 60 from everyone in 10 minutes gets PT429');
rollback;

-- ---------------------------------------------------------------------
-- Admins and other logged-in users
-- ---------------------------------------------------------------------
begin;
insert into public.enquiries (id, type, name, phone, email, message, page_path) values
 ('1e000000-0000-4000-8000-000000000011', 'part_request', 'Admin Test', '9719191710', 'a@b.in', 'Clutch plate', '/request-a-part'),
 ('1e000000-0000-4000-8000-000000000012', 'workshop',     'Second',     '9719191720', null,     null,           '/workshops');
insert into storage.objects (bucket_id, name, metadata) values
 ('enquiry-photos', '1e000000-0000-4000-8000-000000000011/1.webp', '{"size": 150000}'),
 ('enquiry-photos', '1e000000-0000-4000-8000-000000000011/2.jpg',  '{"size": 250000}');

select tests.as_user();
select tests.eq(tests.scalar('select count(*) from public.enquiries'), '0', 'a logged-in non-admin reads no enquiries');
select tests.eq(tests.scalar('select count(*) from public.admin_enquiry_list'), '0', 'a non-admin sees an empty admin_enquiry_list');
select tests.eq(tests.rows($$update public.enquiries set status = 'closed'$$)::text, '0', 'a non-admin cannot update enquiries');
select tests.eq(tests.rows($$delete from public.enquiries$$)::text, '0', 'a non-admin cannot delete enquiries');
select tests.eq(tests.scalar($$select count(*) from storage.objects where bucket_id = 'enquiry-photos'$$), '0', 'a non-admin cannot list enquiry photos');
select tests.throws($$select public.storage_used_bytes()$$, '42501', 'a non-admin cannot read storage used');
select tests.reset();

select tests.as_admin();
select tests.eq(tests.scalar('select count(*) from public.enquiries'), '2', 'admin reads all enquiries');
select tests.eq(tests.scalar($$select photo_count::text || '|' || array_to_string(photo_paths, ',') from public.admin_enquiry_list where id = '1e000000-0000-4000-8000-000000000011'$$),
                '2|1e000000-0000-4000-8000-000000000011/1.webp,1e000000-0000-4000-8000-000000000011/2.jpg', 'admin list shows photo count and paths');
select tests.eq(tests.scalar($$select photo_count::text || '|' || cardinality(photo_paths)::text from public.admin_enquiry_list where id = '1e000000-0000-4000-8000-000000000012'$$),
                '0|0', 'an enquiry without photos shows 0 and an empty array');
select tests.eq(tests.scalar($$select (photos_expire_at - created_at)::text from public.admin_enquiry_list limit 1$$), '90 days', 'photos_expire_at is created_at + 90 days');
select tests.eq(tests.rows($$update public.enquiries set status = 'contacted', admin_note = 'Called, will come Monday' where id = '1e000000-0000-4000-8000-000000000011'$$)::text, '1', 'admin updates status and note');
select tests.eq(tests.scalar($$select status::text || '|' || (updated_at >= created_at)::text from public.enquiries where id = '1e000000-0000-4000-8000-000000000011'$$), 'contacted|true', 'status saved');
select tests.throws($$update public.enquiries set phone = '9000000000' where id = '1e000000-0000-4000-8000-000000000011'$$, '42501', 'admin cannot rewrite what the customer sent (phone)');
select tests.throws($$update public.enquiries set created_at = now() - interval '1 year'$$, '42501', 'admin cannot change created_at');
select tests.throws($$update public.enquiries set status = 'lost'$$, '22P02', 'unknown status refused');
select tests.eq(tests.scalar($$select count(*) from storage.objects where bucket_id = 'enquiry-photos'$$), '2', 'admin lists enquiry photos (signed URLs need this)');
select tests.eq(tests.scalar($$select public.storage_used_bytes()$$), '409000', 'storage used = product photos (9 x 1000) + enquiry photos (400000)');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000012/9.webp')$$, '42501', 'admin cannot upload under a bad name either');
select tests.eq(tests.rows($$update storage.objects set name = name where bucket_id = 'enquiry-photos'$$)::text, '0', 'nobody updates (overwrites) enquiry photos, not even admins');
select tests.eq(tests.rows($$delete from storage.objects where name like '1e000000-0000-4000-8000-000000000011/%'$$)::text, '2', 'admin deletes the photos of an enquiry');
select tests.eq(tests.rows($$delete from public.enquiries where id = '1e000000-0000-4000-8000-000000000011'$$)::text, '1', 'admin deletes an enquiry');
rollback;

-- ---------------------------------------------------------------------
-- Photo uploads by visitors
-- ---------------------------------------------------------------------
begin;
insert into public.enquiries (id, type, name, phone, message, page_path, created_at) values
 ('1e000000-0000-4000-8000-000000000021', 'part_request', 'Fresh', '9719191710', 'Mirror', '/request-a-part', now() - interval '5 minutes'),
 ('1e000000-0000-4000-8000-000000000022', 'part_request', 'Old',   '9719191711', 'Mirror', '/request-a-part', now() - interval '2 hours');
select tests.as_anon();
select tests.eq(tests.rows($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/1.webp')$$)::text, '1', 'anon uploads photo 1 (webp) to a fresh enquiry');
select tests.eq(tests.rows($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/2.jpg')$$)::text, '1', 'anon uploads photo 2 (jpg)');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/1.webp')$$, '23505', 'anon cannot upload the same name twice (no overwrite)');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/6.webp')$$, '42501', 'photo number 6 refused (1..5 only)');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/3.png')$$, '42501', 'png name refused (webp or jpg)');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/3.jpeg')$$, '42501', '.jpeg spelling refused (use .jpg)');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/sub/3.webp')$$, '42501', 'sub-folders refused');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1E000000-0000-4000-8000-000000000021/3.webp')$$, '42501', 'upper-case id refused');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '../1e000000-0000-4000-8000-000000000021/3.webp')$$, '42501', 'path tricks refused');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-0000000000ff/1.webp')$$, '42501', 'upload for an enquiry that does not exist refused');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000022/1.webp')$$, '42501', 'upload for an enquiry older than an hour refused');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('product-images', '1e000000-0000-4000-8000-000000000021/3.webp')$$, '42501', 'anon still cannot upload to product-images');
select tests.eq(tests.rows($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/3.webp'), ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/4.webp'), ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/5.webp')$$)::text, '3', 'photos 3 to 5 accepted');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/1.jpg')$$, '42501', 'a sixth file (1.jpg beside 1.webp) refused: at most 5 per enquiry');
select tests.eq(tests.scalar($$select count(*) from storage.objects$$), '0', 'anon cannot list or read any photo (0 rows visible)');
select tests.eq(tests.rows($$update storage.objects set name = name || 'x' where bucket_id = 'enquiry-photos'$$)::text, '0', 'anon cannot overwrite photos');
select tests.eq(tests.rows($$delete from storage.objects where bucket_id = 'enquiry-photos'$$)::text, '0', 'anon cannot delete photos');
select tests.reset();
select tests.eq((select count(*) from storage.objects where bucket_id = 'enquiry-photos')::text, '5', 'exactly 5 files stored');
select tests.as_user();
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000021/1.jpg')$$, '42501', 'a logged-in non-admin is limited the same way');
rollback;

-- Storage guard: 100 customer photos an hour, 300 MB in the bucket
begin;
insert into public.enquiries (id, type, name, phone, message, page_path) values
 ('1e000000-0000-4000-8000-000000000041', 'part_request', 'Guard', '9719191710', 'Mirror', '/request-a-part');
insert into storage.objects (bucket_id, name, created_at, metadata)
  select 'enquiry-photos', 'aa000000-0000-4000-8000-' || lpad(g::text, 12, '0') || '/1.webp', now() - interval '30 minutes', '{"size": 1000}'
    from generate_series(1, 99) g;
select tests.as_anon();
select tests.eq(tests.rows($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000041/1.webp')$$)::text, '1', 'photo number 100 in an hour is accepted');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000041/2.webp')$$, '42501', 'photo number 101 in an hour is refused');
select tests.reset();
update storage.objects set created_at = now() - interval '2 hours' where name like 'aa000000-%';
select tests.as_anon();
select tests.eq(tests.rows($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000041/2.webp')$$)::text, '1', 'older photos do not count towards the hourly limit');
select tests.reset();
update storage.objects set metadata = '{"size": 3030000}' where name like 'aa000000-%';   -- 99 x 3.03 MB = 299.97 MB
select tests.as_anon();
select tests.eq(tests.rows($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000041/3.webp')$$)::text, '1', 'accepted while the bucket is under 300 MB');
select tests.reset();
update storage.objects set metadata = '{"size": 30000}' where name = '1e000000-0000-4000-8000-000000000041/3.webp';   -- now 300.00 MB
select tests.as_anon();
select tests.throws($$insert into storage.objects (bucket_id, name) values ('enquiry-photos', '1e000000-0000-4000-8000-000000000041/4.webp')$$, '42501', 'refused once customer photos reach 300 MB (product photos keep 700 MB)');
rollback;

-- Bucket settings
select tests.eq((select public::text || '|' || file_size_limit::text || '|' || allowed_mime_types::text from storage.buckets where id = 'enquiry-photos'),
                'false|400000|{image/webp,image/jpeg}', 'enquiry-photos is PRIVATE, 400 KB, webp/jpeg (limits enforced by the Storage server)');

-- ---------------------------------------------------------------------
-- Retention: photos go after 90 days (or when the enquiry is gone); rows stay
-- ---------------------------------------------------------------------
begin;
insert into public.enquiries (id, type, name, phone, page_path, created_at) values
 ('1e000000-0000-4000-8000-000000000031', 'other', 'Old 91d',  '9719191710', '/', now() - interval '91 days'),
 ('1e000000-0000-4000-8000-000000000032', 'other', 'Old 89d',  '9719191711', '/', now() - interval '89 days'),
 ('1e000000-0000-4000-8000-000000000033', 'other', 'Just now', '9719191712', '/', now());
insert into storage.objects (bucket_id, name, created_at) values
 ('enquiry-photos', '1e000000-0000-4000-8000-000000000031/1.webp', now() - interval '91 days'),
 ('enquiry-photos', '1e000000-0000-4000-8000-000000000031/2.webp', now() - interval '91 days'),
 ('enquiry-photos', '1e000000-0000-4000-8000-000000000032/1.webp', now() - interval '89 days'),
 ('enquiry-photos', '1e000000-0000-4000-8000-0000000000dd/1.webp', now() - interval '3 days'),    -- enquiry deleted by an admin
 ('enquiry-photos', '1e000000-0000-4000-8000-0000000000de/1.webp', now() - interval '10 minutes'), -- no row, but too new to touch
 ('enquiry-photos', '1e000000-0000-4000-8000-000000000033/1.webp', now() - interval '2 hours'),
 ('product-images', 'products/zz/1-1200.webp', now() - interval '400 days');

select tests.as_service();
select tests.eq(tests.scalar($$select string_agg(storage_path, ',' order by storage_path) from public.find_expired_enquiry_photos()$$),
  '1e000000-0000-4000-8000-000000000031/1.webp,1e000000-0000-4000-8000-000000000031/2.webp,1e000000-0000-4000-8000-0000000000dd/1.webp',
  'expired = enquiry over 90 days old, or enquiry deleted (file over an hour old); never product-images');
select tests.eq(tests.scalar($$select count(*) from public.find_expired_enquiry_photos(1)$$), '1', 'p_limit is respected');
select tests.eq(tests.scalar($$select count(*) from public.find_expired_enquiry_photos(0)$$), '1', 'p_limit is clamped to at least 1');
select tests.lives($$select public.purge_old_data()$$, 'purge_old_data still runs');
select tests.reset();
select tests.eq((select count(*) from public.enquiries where id::text like '1e000000-0000-4000-8000-00000000003%')::text, '3', 'enquiry rows are kept by the purge');
rollback;

begin;
select tests.as_anon();
select tests.throws($$select * from public.find_expired_enquiry_photos()$$, '42501', 'anon cannot call find_expired_enquiry_photos');
rollback;
begin;
select tests.as_admin();
select tests.throws($$select * from public.find_expired_enquiry_photos()$$, '42501', 'admin cannot call find_expired_enquiry_photos (service role only)');
rollback;

-- ---------------------------------------------------------------------
-- Grants on enquiries (column-level, like enquiry_taps)
-- ---------------------------------------------------------------------
select tests.eq((select string_agg(column_name, ',' order by column_name) from information_schema.column_privileges
                  where table_schema = 'public' and table_name = 'enquiries' and grantee = 'anon' and privilege_type = 'INSERT'),
                'battery_details,car_make,car_model,car_year,email,id,location_text,location_url,message,name,offers_ok,page_path,phone,product_id,product_name,product_ref,source,type',
                'anon may insert exactly the 18 visitor columns (not status, admin_note, created_at, updated_at)');
select tests.eq((select string_agg(privilege_type, ',' order by privilege_type) from information_schema.column_privileges
                  where table_schema = 'public' and table_name = 'enquiries' and grantee = 'anon' and privilege_type <> 'INSERT'),
                null, 'anon has no other column rights on enquiries');
select tests.eq((select string_agg(column_name, ',' order by column_name) from information_schema.column_privileges
                  where table_schema = 'public' and table_name = 'enquiries' and grantee = 'authenticated' and privilege_type = 'UPDATE'),
                'admin_note,follow_up_at,status', 'authenticated may update only status, admin_note and follow_up_at (RLS: admins)');
select tests.ok(not has_table_privilege('anon', 'public.enquiries', 'SELECT') and not has_table_privilege('anon', 'public.enquiries', 'INSERT')
                and not has_table_privilege('anon', 'public.enquiries', 'UPDATE') and not has_table_privilege('anon', 'public.enquiries', 'DELETE'),
                'anon holds no table-wide right on enquiries');
select tests.ok(has_table_privilege('authenticated', 'public.enquiries', 'SELECT') and has_table_privilege('authenticated', 'public.enquiries', 'DELETE')
                and not has_table_privilege('authenticated', 'public.enquiries', 'UPDATE'), 'authenticated: SELECT and DELETE table-wide (RLS: admins), UPDATE only by column');
select tests.ok(has_function_privilege('anon', 'public.enquiry_photo_upload_ok(text)', 'EXECUTE'), 'anon may execute enquiry_photo_upload_ok (the upload policy calls it)');
select tests.ok(not has_function_privilege('anon', 'public.find_expired_enquiry_photos(int)', 'EXECUTE')
                and not has_function_privilege('authenticated', 'public.find_expired_enquiry_photos(int)', 'EXECUTE')
                and has_function_privilege('service_role', 'public.find_expired_enquiry_photos(int)', 'EXECUTE'), 'find_expired_enquiry_photos is service-role only');
