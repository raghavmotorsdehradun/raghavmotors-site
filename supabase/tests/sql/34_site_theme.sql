-- 34. Website look: shop_settings.site_theme, its version bump and site_overlay().siteTheme (20261208000100).

-- default and visitor read
begin;
select tests.eq(tests.scalar('select site_theme from public.shop_settings where id = 1'), 'dark', 'site_theme defaults to dark');
select tests.as_anon();
select tests.eq(tests.scalar('select site_theme from public.shop_settings'), 'dark', 'anon reads site_theme');
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'siteTheme'$$), 'dark', 'site_overlay() carries siteTheme dark by default');
select tests.throws($$update public.shop_settings set site_theme = 'light'$$, '42501', 'anon cannot change site_theme');
rollback;

-- non-admin: the update changes nothing
begin;
select tests.as_user();
select tests.eq(tests.rows($$update public.shop_settings set site_theme = 'light'$$)::text, '0', 'non-admin update of site_theme changes 0 rows');
select tests.eq(tests.scalar('select site_theme from public.shop_settings'), 'dark', 'still dark after a non-admin try');
rollback;

-- admin: change, check constraint, version bump, overlay
begin;
select tests.as_admin();
select tests.eq(tests.scalar('select public.get_site_version()'), '0', 'version 0 before the change');
select tests.eq(tests.rows($$update public.shop_settings set site_theme = 'light' where id = 1$$)::text, '1', 'admin sets site_theme to light');
select tests.eq(tests.scalar('select public.get_site_version()'), '1', 'a settings change bumps the site version');
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'siteTheme'$$), 'light', 'site_overlay() shows light');
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'version'$$), '1', 'overlay version moved with it');
select tests.throws($$update public.shop_settings set site_theme = 'blue'$$, '23514', 'only dark or light allowed');
select tests.throws($$update public.shop_settings set site_theme = null$$, '23502', 'site_theme cannot be null');
select tests.eq(tests.rows($$update public.shop_settings set site_theme = 'dark'$$)::text, '1', 'admin sets it back to dark');
select tests.eq(tests.scalar('select public.get_site_version()'), '2', 'second change bumps again');
select tests.as_anon();
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'siteTheme'$$), 'dark', 'anon sees dark again');
rollback;

-- no settings row (should never happen): the overlay still says dark
begin;
select tests.as_service();
delete from public.shop_settings;
select tests.eq(tests.scalar($$select public.site_overlay() ->> 'siteTheme'$$), 'dark', 'missing settings row reads as dark');
rollback;

-- the migration is safe to run twice (applied once by the runner already; run it again here)
begin;
\ir ../../migrations/20261208000100_site_theme.sql
select tests.eq((select count(*) from pg_constraint where conname = 'shop_settings_site_theme')::text, '1', 'run twice: still one check constraint');
select tests.eq((select count(*) from pg_trigger where tgrelid = 'public.shop_settings'::regclass and tgname = 'bump_upd')::text, '1', 'run twice: still one bump trigger');
select tests.eq(tests.scalar('select site_theme from public.shop_settings where id = 1'), 'dark', 'run twice: the row keeps its value');
rollback;
