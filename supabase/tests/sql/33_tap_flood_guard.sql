-- 33. Tap counts: at most 120 kept in any minute, extra ones skipped without an error (20261207000100).

begin;
select tests.as_service();
insert into public.enquiry_taps (channel, page_path) select 'call', '/x' from generate_series(1, 119);
select tests.as_anon();
select tests.eq(tests.rows($$insert into public.enquiry_taps (channel, page_path) values ('whatsapp', '/')$$)::text, '1', 'tap number 120 in a minute is kept');
select tests.eq(tests.rows($$insert into public.enquiry_taps (channel, page_path) values ('whatsapp', '/')$$)::text, '0', 'tap number 121 in a minute is skipped');
select tests.lives($$insert into public.enquiry_taps (channel, page_path) values ('call', '/y')$$, 'a skipped tap raises no error for the visitor');
select tests.as_service();
select tests.eq((select count(*) from public.enquiry_taps)::text, '120', 'only 120 rows stored');
update public.enquiry_taps set created_at = now() - interval '2 minutes';
select tests.as_anon();
select tests.eq(tests.rows($$insert into public.enquiry_taps (channel, page_path) values ('call', '/z')$$)::text, '1', 'older taps do not count: a new minute accepts again');
rollback;

begin;
select tests.ok(not has_function_privilege('anon', 'public.enquiry_tap_before_insert()', 'execute'), 'anon cannot call the guard function directly');
rollback;
