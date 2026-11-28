-- Assertion helpers. Loaded by run.sh into the throwaway test database only.
-- Every assertion emits a NOTICE "TEST|ok|name" or "TEST|not ok|name (detail)";
-- notices survive ROLLBACK, so each test can run inside begin; ... rollback;.
create schema tests;
grant usage on schema tests to public;

create function tests.ok(cond boolean, name text) returns void language plpgsql as $$
begin
  raise notice 'TEST|%|%', case when cond is true then 'ok' else 'not ok' end, name;
end $$;

-- Compare as text.
create function tests.eq(got text, want text, name text) returns void language plpgsql as $$
begin
  if got is not distinct from want then
    raise notice 'TEST|ok|%', name;
  else
    raise notice 'TEST|not ok|% (got %, expected %)', name, coalesce(got, 'NULL'), coalesce(want, 'NULL');
  end if;
end $$;

-- First column of the first row of a query, as text (runs as the CURRENT role).
create function tests.scalar(sql text) returns text language plpgsql as $$
declare r text;
begin
  execute format('select (jsonb_each_text(to_jsonb(t))).value from (%s) t limit 1', sql) into r;
  return r;
end $$;

-- Rows affected by an INSERT/UPDATE/DELETE (runs as the CURRENT role).
create function tests.rows(sql text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute sql;
  get diagnostics n = row_count;
  return n;
end $$;

-- The statement must fail with this SQLSTATE.
create function tests.throws(sql text, state text, name text) returns void language plpgsql as $$
declare failed boolean := false; got_state text; got_msg text;
begin
  begin
    execute sql;
  exception when others then
    failed := true; got_state := sqlstate; got_msg := sqlerrm;
  end;
  if not failed then
    raise notice 'TEST|not ok|% (expected SQLSTATE %, but no error)', name, state;
  elsif got_state = state then
    raise notice 'TEST|ok|%', name;
  else
    raise notice 'TEST|not ok|% (expected SQLSTATE %, got % %)', name, state, got_state, got_msg;
  end if;
end $$;

-- The statement must succeed.
create function tests.lives(sql text, name text) returns void language plpgsql as $$
declare failed boolean := false; got_msg text;
begin
  begin
    execute sql;
  exception when others then
    failed := true; got_msg := sqlstate || ' ' || sqlerrm;
  end;
  if failed then raise notice 'TEST|not ok|% (error %)', name, got_msg;
  else raise notice 'TEST|ok|%', name; end if;
end $$;

-- Simulate PostgREST: role + JWT claims, for the rest of the transaction.
create function tests.as_(r text, uid uuid default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when uid is null then jsonb_build_object('role', r)::text
         else jsonb_build_object('sub', uid, 'role', r)::text end, true);
  execute format('set local role %I', r);
end $$;

create function tests.admin_id() returns uuid language sql immutable as $$ select 'aaaaaaaa-0000-0000-0000-000000000001'::uuid $$;
create function tests.user_id()  returns uuid language sql immutable as $$ select 'bbbbbbbb-0000-0000-0000-000000000001'::uuid $$;

create function tests.as_anon()    returns void language sql as $$ select tests.as_('anon') $$;
create function tests.as_service() returns void language sql as $$ select tests.as_('service_role') $$;
create function tests.as_admin()   returns void language sql as $$ select tests.as_('authenticated', tests.admin_id()) $$;
create function tests.as_user()    returns void language sql as $$ select tests.as_('authenticated', tests.user_id()) $$;
create function tests.reset() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;

grant execute on all functions in schema tests to public;
