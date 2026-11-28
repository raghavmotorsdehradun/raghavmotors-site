-- 11. enquiry_stats (admin dashboard)
begin;
-- P01: 2 whatsapp + 1 call, P02: 1 call (+1 old, 100 days), P03: 1 whatsapp 10 days ago, null product: 1 whatsapp, plus very old ones
insert into public.enquiry_taps (product_id, channel, page_path, created_at) values
 ('90000000-0000-0000-0000-000000000001', 'whatsapp', '/a', now() - interval '1 hour'),
 ('90000000-0000-0000-0000-000000000001', 'whatsapp', '/a', now() - interval '2 hours'),
 ('90000000-0000-0000-0000-000000000001', 'call',     '/a', now() - interval '3 hours'),
 ('90000000-0000-0000-0000-000000000002', 'call',     '/b', now() - interval '1 day'),
 ('90000000-0000-0000-0000-000000000002', 'call',     '/b', now() - interval '100 days'),
 ('90000000-0000-0000-0000-000000000003', 'whatsapp', '/c', now() - interval '10 days'),
 (null, 'whatsapp', '/', now() - interval '5 hours'),
 ('90000000-0000-0000-0000-000000000004', 'call', '/d', now() - interval '399 days'),
 ('90000000-0000-0000-0000-000000000004', 'call', '/d', now() - interval '401 days');
select tests.as_admin();
select tests.eq((select count(*) from public.enquiry_stats(30))::text, '4', 'p_days 30: 4 groups (P01, P02, P03, no product)');
select tests.eq((select product_code || ' w=' || whatsapp_taps || ' c=' || call_taps from public.enquiry_stats(30) where product_id = '90000000-0000-0000-0000-000000000001'), 'RM1001 w=2 c=1', 'P01: 2 WhatsApp + 1 call');
select tests.eq((select 'w=' || whatsapp_taps || ' c=' || call_taps from public.enquiry_stats(30) where product_id = '90000000-0000-0000-0000-000000000002'), 'w=0 c=1', 'P02 counts only the tap inside the window');
select tests.eq((select product_name from public.enquiry_stats(30) where product_id = '90000000-0000-0000-0000-000000000001'), 'Front Brake Pad Set', 'product name is returned');
select tests.eq((select count(*) from public.enquiry_stats(30) where product_id is null)::text, '1', 'taps without a product form one row');
select tests.ok((select product_name is null and product_code is null and whatsapp_taps = 1 from public.enquiry_stats(30) where product_id is null), 'the no-product row has null name and code, and 1 WhatsApp tap');
select tests.eq((select product_id::text from public.enquiry_stats(30) limit 1), '90000000-0000-0000-0000-000000000001', 'rows are ordered by total taps, busiest first');
select tests.ok((select last_tap from public.enquiry_stats(30) where product_id = '90000000-0000-0000-0000-000000000001') > now() - interval '70 minutes', 'last_tap is the newest tap');
select tests.eq((select count(*) from public.enquiry_stats(5))::text, '3', 'p_days 5 leaves P01, P02, no-product (P03 is 10 days old)');
select tests.eq((select count(*) from public.enquiry_stats(150))::text, '4', 'p_days 150 includes the 100-day tap (still 4 groups)');
select tests.eq((select call_taps::text from public.enquiry_stats(150) where product_id = '90000000-0000-0000-0000-000000000002'), '2', 'p_days 150: P02 now has 2 calls');
select tests.eq((select count(*) from public.enquiry_stats(0))::text, '2', 'p_days 0 is clamped up to 1 day: only P01 and the no-product row (P02 tap is exactly 1 day old, excluded)');
select tests.eq((select count(*) from public.enquiry_stats(-9))::text, '2', 'negative p_days clamped like 0');
select tests.eq((select call_taps::text from public.enquiry_stats(100000) where product_id = '90000000-0000-0000-0000-000000000004'), '1', 'p_days 100000 is clamped to 400: the 399-day tap counts, the 401-day tap does not');
rollback;
