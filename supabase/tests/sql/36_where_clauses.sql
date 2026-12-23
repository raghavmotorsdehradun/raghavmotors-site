-- 36. No function may run UPDATE or DELETE without a WHERE clause (20261223000200): Supabase loads
-- pg_safeupdate for Data API calls, which refuses them (21000) and undoes the whole save. This plain
-- Postgres has no pg_safeupdate, so the function bodies are read instead.

begin;
create temp table bare on commit drop as
  select p.proname, s.stmt
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
    cross join lateral regexp_split_to_table(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), ';') as s(stmt)
   where s.stmt ~* '\m(update\s+[a-z_."]+(\s+(as\s+)?[a-z_]+)?\s+set|delete\s+from)\M'
     and s.stmt !~* '\mwhere\M';
select tests.eq((select string_agg(distinct proname, ', ') from bare), null, 'no function has an UPDATE or DELETE without WHERE');
rollback;

-- the bump still works for every kind of shop save
begin;
select tests.as_admin();
select tests.lives($$select public.set_shop_featured(array['catalogue-one', 'catalogue-two'])$$, 'admin saves the bestsellers');
select tests.eq(tests.scalar('select count(*) from public.shop_featured'), '2', 'both are in the list');
select tests.ok(tests.scalar('select public.get_site_version()')::int > 0, 'saving the bestsellers bumps the site version');
select tests.eq(tests.scalar('select count(*) from public.shop_meta'), '1', 'the version is still one row');
rollback;
