-- 6. Two-level categories, slugs, name rules, protected deletes.
begin;
select tests.as_admin();
select tests.throws($$insert into public.categories (parent_id, name) values ('c0000000-0000-0000-0000-000000000002', 'Too deep')$$, '23514', 'a sub-subcategory is refused');
select tests.throws($$update public.categories set parent_id = 'c0000000-0000-0000-0000-000000000004' where id = 'c0000000-0000-0000-0000-000000000001'$$, '23514', 'moving a category that has subcategories under another is refused');
select tests.throws($$update public.categories set parent_id = 'c0000000-0000-0000-0000-000000000002' where id = 'c0000000-0000-0000-0000-000000000004'$$, '23514', 'moving a category under a subcategory is refused');
select tests.throws($$update public.categories set parent_id = id where id = 'c0000000-0000-0000-0000-00000000000a'$$, '23514', 'a category cannot be its own parent');
select tests.lives($$update public.categories set parent_id = 'c0000000-0000-0000-0000-000000000004' where id = 'c0000000-0000-0000-0000-00000000000a'$$, 'a childless top-level category CAN become a subcategory');
select tests.lives($$update public.categories set parent_id = null where id = 'c0000000-0000-0000-0000-000000000005'$$, 'a subcategory can be promoted to top level');
rollback;

begin;
select tests.as_admin();
insert into public.categories (parent_id, name) values ('c0000000-0000-0000-0000-000000000001', 'Other'), ('c0000000-0000-0000-0000-000000000004', 'Other'), ('c0000000-0000-0000-0000-000000000008', 'Other');
select tests.eq((select string_agg(slug, ',' order by slug) from public.categories where name = 'Other'), 'other,other-2,other-3', 'three subcategories named Other get other, other-2, other-3');
insert into public.categories (name) values ('Front Brake Pads (Swift)!');
select tests.eq((select slug from public.categories where name like 'Front Brake%'), 'front-brake-pads-swift', 'slug is auto-filled and cleaned from the name');
select tests.eq((select slug from public.categories where id = 'c0000000-0000-0000-0000-000000000001'), 'brakes', 'fixture slug "brakes"');
update public.categories set name = 'Brakes and more' where id = 'c0000000-0000-0000-0000-000000000001';
select tests.eq((select slug from public.categories where id = 'c0000000-0000-0000-0000-000000000001'), 'brakes', 'renaming does not change an existing slug');
insert into public.categories (name) values ('!!!');
select tests.ok(exists (select 1 from public.categories where slug = 'item'), 'a name with no letters falls back to slug "item"');
select tests.throws($$insert into public.categories (name, slug) values ('Explicit', 'brakes')$$, '23505', 'explicit duplicate slug refused');
select tests.throws($$insert into public.categories (name, slug) values ('Explicit', 'Bad Slug')$$, '23514', 'invalid explicit slug refused');
rollback;

begin;
select tests.as_admin();
select tests.throws($$insert into public.categories (parent_id, name) values ('c0000000-0000-0000-0000-000000000001', 'Brake pads')$$, '23505', 'duplicate name under the same parent refused');
select tests.throws($$insert into public.categories (parent_id, name) values ('c0000000-0000-0000-0000-000000000001', 'BRAKE PADS')$$, '23505', 'duplicate name is case-insensitive');
select tests.throws($$insert into public.categories (name) values ('brakes')$$, '23505', 'duplicate top-level name refused');
select tests.lives($$insert into public.categories (parent_id, name) values ('c0000000-0000-0000-0000-000000000004', 'Brake pads')$$, 'same name under a different parent is allowed');
select tests.throws($$insert into public.categories (name) values ('   ')$$, '23514', 'blank name refused');
select tests.throws($$insert into public.categories (name) values (repeat('x', 61))$$, '23514', 'name of 61 characters refused');
select tests.throws($$insert into public.categories (name, description) values ('Desc', repeat('x', 301))$$, '23514', 'description over 300 characters refused');
rollback;

begin;
select tests.as_admin();
select tests.throws($$delete from public.categories where id = 'c0000000-0000-0000-0000-000000000002'$$, '23503', 'deleting a category that has products is refused');
select tests.throws($$delete from public.categories where id = 'c0000000-0000-0000-0000-000000000001'$$, '23503', 'deleting a category that has subcategories is refused');
rollback;
