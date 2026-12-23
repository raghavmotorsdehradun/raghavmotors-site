-- 35. Review counts: the four shop_settings columns, their date stamp, the version bump and
-- site_overlay().reviewCounts (20261223000100).

-- empty by default; visitors read but cannot write
begin;
select tests.ok((select google_review_count is null and google_review_count_date is null
                    and justdial_rating_count is null and justdial_rating_count_date is null
                   from public.shop_settings where id = 1), 'counts and dates are empty by default');
select tests.as_anon();
select tests.eq(tests.scalar($$select public.site_overlay() -> 'reviewCounts' ->> 'google'$$), null, 'overlay carries a null Google count by default');
select tests.eq(tests.scalar($$select public.site_overlay() -> 'reviewCounts' ->> 'justdial'$$), null, 'overlay carries a null Justdial count by default');
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'siteTheme'$$), 'dark', 'site_overlay() still carries siteTheme');
select tests.throws($$update public.shop_settings set google_review_count = 9999$$, '42501', 'anon cannot change the Google count');
select tests.throws($$update public.shop_settings set justdial_rating_count = 9999$$, '42501', 'anon cannot change the Justdial count');
rollback;

-- non-admin: the update changes nothing
begin;
select tests.as_user();
select tests.eq(tests.rows($$update public.shop_settings set google_review_count = 9999$$)::text, '0', 'non-admin update of a count changes 0 rows');
select tests.eq(tests.scalar('select google_review_count from public.shop_settings'), null, 'still empty after a non-admin try');
rollback;

-- admin: save, date stamp, version bump, overlay, limits
begin;
select tests.as_admin();
select tests.eq(tests.rows($$update public.shop_settings set google_review_count = 460 where id = 1$$)::text, '1', 'admin saves the Google count');
select tests.eq(tests.scalar('select public.get_site_version()'), '1', 'saving a count bumps the site version');
select tests.eq(tests.scalar('select google_review_count_date from public.shop_settings'),
                ((now() at time zone 'Asia/Kolkata')::date)::text, 'the Google date is stamped, India time');
select tests.eq(tests.scalar('select justdial_rating_count_date from public.shop_settings'), null, 'the Justdial date did not move');
select tests.eq(tests.scalar($$select public.site_overlay() -> 'reviewCounts' ->> 'google'$$), '460', 'overlay shows the saved Google count');
select tests.eq(tests.scalar($$select public.site_overlay() -> 'reviewCounts' ->> 'googleDate'$$),
                ((now() at time zone 'Asia/Kolkata')::date)::text, 'overlay shows the Google date');
select tests.eq(tests.scalar($$select public.site_overlay() -> 'reviewCounts' ->> 'justdial'$$), null, 'Justdial is still empty in the overlay');
select tests.eq(tests.rows($$update public.shop_settings set justdial_rating_count = 735$$)::text, '1', 'admin saves the Justdial count');
select tests.eq(tests.scalar('select public.get_site_version()'), '2', 'second save bumps again');
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'version'$$), '2', 'overlay version moved with it');
select tests.throws($$update public.shop_settings set google_review_count = 0$$, '23514', 'zero is refused');
select tests.throws($$update public.shop_settings set google_review_count = -5$$, '23514', 'a negative count is refused');
select tests.throws($$update public.shop_settings set justdial_rating_count = 100001$$, '23514', 'a count above the limit is refused');
select tests.as_anon();
select tests.eq(tests.scalar($$select public.site_overlay() -> 'reviewCounts' ->> 'justdial'$$), '735', 'anon sees the saved Justdial count');
rollback;

-- a date moves only with its own count; clearing a count clears its date
begin;
select tests.as_admin();
select tests.rows($$update public.shop_settings set google_review_count = 460, justdial_rating_count = 735$$);
select tests.rows($$update public.shop_settings set google_review_count_date = '2026-01-15', justdial_rating_count_date = '2026-01-15'$$);
select tests.rows($$update public.shop_settings set google_review_count = 461, justdial_rating_count = 735$$);
select tests.ok((select google_review_count_date = (now() at time zone 'Asia/Kolkata')::date
                   from public.shop_settings), 'a changed count gets a new date');
select tests.eq(tests.scalar('select justdial_rating_count_date from public.shop_settings'), '2026-01-15', 'an unchanged count keeps its date');
select tests.rows($$update public.shop_settings set google_review_count = null$$);
select tests.eq(tests.scalar('select google_review_count_date from public.shop_settings'), null, 'clearing a count clears its date');
rollback;

-- no settings row (should never happen): the overlay says null, the site uses its built-in numbers
begin;
select tests.as_service();
delete from public.shop_settings;
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'reviewCounts'$$), null, 'missing settings row gives no review counts');
rollback;

-- the migration is safe to run twice (applied once by the runner already; run it again here)
begin;
select tests.rows($$update public.shop_settings set google_review_count = 460$$);
\ir ../../migrations/20261223000100_review_counts.sql
select tests.eq((select count(*) from pg_constraint where conrelid = 'public.shop_settings'::regclass
                  and conname in ('shop_settings_google_review_count', 'shop_settings_justdial_rating_count'))::text, '2', 'run twice: still two check constraints');
select tests.eq((select count(*) from pg_trigger where tgrelid = 'public.shop_settings'::regclass and tgname = 'stamp_review_dates')::text, '1', 'run twice: still one date trigger');
select tests.eq((select google_review_count from public.shop_settings where id = 1)::text, '460', 'run twice: the saved count stays');
select tests.ok(not has_function_privilege('anon', 'public.shop_settings_review_dates()', 'EXECUTE'), 'anon may NOT execute the date trigger function');
rollback;
