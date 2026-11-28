-- 3. A visitor may log an enquiry tap, under strict rules.

begin;
select tests.as_anon();
select tests.eq(tests.rows($$insert into public.enquiry_taps (channel, source, page_path) values ('whatsapp', 'home', '/')$$)::text, '1', 'anon tap without product is accepted');
select tests.eq(tests.rows($$insert into public.enquiry_taps (product_id, channel, page_path) values ('90000000-0000-0000-0000-000000000001', 'call', '/products/front-brake-pad-set')$$)::text, '1', 'anon tap with a live product is accepted');
select tests.eq(tests.rows($$insert into public.enquiry_taps (product_id, channel, source, page_path) values (null, 'call', 'header', '/a/b-c_d.html')$$)::text, '1', 'anon tap with explicit null product and source accepted');
select tests.throws($$insert into public.enquiry_taps (product_id, channel, page_path) values ('90000000-0000-0000-0000-000000000005', 'call', '/x')$$, '42501', 'tap with hidden product refused');
select tests.throws($$insert into public.enquiry_taps (product_id, channel, page_path) values ('90000000-0000-0000-0000-000000000006', 'call', '/x')$$, '42501', 'tap with deleted product refused');
select tests.throws($$insert into public.enquiry_taps (product_id, channel, page_path) values ('90000000-0000-0000-0000-000000000007', 'call', '/x')$$, '42501', 'tap with photo-less product refused');
select tests.throws($$insert into public.enquiry_taps (product_id, channel, page_path) values (gen_random_uuid(), 'call', '/x')$$, '42501', 'tap with unknown product id refused');
select tests.throws($$insert into public.enquiry_taps (channel, page_path, created_at) values ('call', '/x', now() - interval '2 years')$$, '42501', 'tap with created_at refused (column not granted)');
select tests.throws($$insert into public.enquiry_taps (id, channel, page_path) overriding system value values (999999, 'call', '/x')$$, '42501', 'tap with id refused (column not granted)');
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('call', '/x') returning id$$, '42501', 'tap insert with RETURNING refused (no select right: do not .select() after insert)');
rollback;

begin;
select tests.as_anon();
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('call', '/p?utm=1')$$, '23514', 'page_path with ? refused');
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('call', '/p#top')$$, '23514', 'page_path with # refused');
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('call', 'https://evil.example/p')$$, '23514', 'page_path with a domain refused');
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('call', '/a b')$$, '23514', 'page_path with a space refused');
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('call', E'/a\tb')$$, '23514', 'page_path with a tab refused');
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('call', 'products/x')$$, '23514', 'page_path without leading slash refused');
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('call', '')$$, '23514', 'empty page_path refused');
select tests.lives($$insert into public.enquiry_taps (channel, page_path) values ('call', '/' || repeat('a', 199))$$, 'page_path of 200 characters accepted');
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('call', '/' || repeat('a', 200))$$, '23514', 'page_path of 201 characters refused');
select tests.throws($$insert into public.enquiry_taps (channel, source, page_path) values ('call', 'banana', '/x')$$, '23514', 'unknown source refused');
select tests.eq(tests.rows($$insert into public.enquiry_taps (channel, source, page_path) values ('call', 'jump_start', '/jump-start')$$)::text, '1', 'source jump_start accepted (the /jump-start page)');
select tests.eq((select string_agg(v, ',' order by v) from (select unnest(regexp_matches(pg_get_constraintdef(oid), '''([a-z_]+)''', 'g')) v from pg_constraint where conname = 'enquiry_taps_source_check') x),
  'cant_find,contact,header,home,jump_start,other,product,sticky_bar,workshops', 'tap sources are exactly the 9 in EnquirySource');
select tests.throws($$insert into public.enquiry_taps (channel, page_path) values ('email', '/x')$$, '22P02', 'unknown channel refused');
select tests.throws($$insert into public.enquiry_taps (page_path) values ('/x')$$, '23502', 'missing channel refused');
rollback;
