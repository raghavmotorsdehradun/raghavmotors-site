-- 15. Policies on storage.objects (stand-in table: the policies are what we test here)
insert into storage.objects (bucket_id, name) values ('product-images', 'products/seed/a-1200.webp'), ('site-images', 'banner/seed.webp');
insert into storage.buckets (id, name, public) values ('other-bucket', 'other-bucket', true);
insert into storage.objects (bucket_id, name) values ('other-bucket', 'x/seed.webp');

select tests.eq((select count(*) from storage.buckets where id in ('product-images', 'site-images') and public)::text, '2', 'both buckets exist and are public');
select tests.eq((select file_size_limit::text from storage.buckets where id = 'product-images'), '400000', 'product-images size cap is 400 KB (enforced by the Storage server, only recorded here)');
select tests.eq((select file_size_limit::text from storage.buckets where id = 'site-images'), '600000', 'site-images size cap is 600 KB');
select tests.eq((select allowed_mime_types::text from storage.buckets where id = 'product-images'), '{image/webp,image/jpeg}', 'product-images allows webp and jpeg only');
select tests.eq((select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects')::text, '7', 'exactly 7 storage policies exist (4 catalogue + 3 enquiry-photos)');

begin;
select tests.as_anon();
select tests.eq(tests.scalar('select count(*) from storage.objects'), '0', 'anon cannot list objects (select returns 0 rows)');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('product-images', 'products/x/anon.webp')$$, '42501', 'anon cannot insert into product-images');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('site-images', 'banner/anon.webp')$$, '42501', 'anon cannot insert into site-images');
select tests.eq(tests.rows($$update storage.objects set name = name || 'x'$$)::text, '0', 'anon cannot update objects');
select tests.eq(tests.rows($$delete from storage.objects$$)::text, '0', 'anon cannot delete objects');
rollback;

begin;
select tests.as_user();
select tests.eq(tests.scalar('select count(*) from storage.objects'), '0', 'non-admin cannot list objects');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('product-images', 'products/x/user.webp')$$, '42501', 'non-admin cannot insert into product-images');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('site-images', 'banner/user.webp')$$, '42501', 'non-admin cannot insert into site-images');
select tests.eq(tests.rows($$update storage.objects set name = name || 'x'$$)::text, '0', 'non-admin cannot update objects');
select tests.eq(tests.rows($$delete from storage.objects$$)::text, '0', 'non-admin cannot delete objects');
rollback;

begin;
select tests.as_admin();
select tests.eq(tests.scalar('select count(*) from storage.objects'), '2', 'admin lists objects of both buckets (not the third bucket)');
select tests.eq(tests.rows($$insert into storage.objects (bucket_id, name) values ('product-images', 'products/x/admin.webp')$$)::text, '1', 'admin inserts into product-images');
select tests.eq(tests.rows($$insert into storage.objects (bucket_id, name) values ('site-images', 'banner/admin.webp')$$)::text, '1', 'admin inserts into site-images');
select tests.eq(tests.rows($$update storage.objects set name = 'products/x/renamed.webp' where name = 'products/x/admin.webp'$$)::text, '1', 'admin updates an object');
select tests.eq(tests.rows($$delete from storage.objects where name = 'products/x/renamed.webp'$$)::text, '1', 'admin deletes an object in product-images');
select tests.eq(tests.rows($$delete from storage.objects where name = 'banner/admin.webp'$$)::text, '1', 'admin deletes an object in site-images');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('other-bucket', 'x/admin.webp')$$, '42501', 'admin cannot insert into another bucket');
select tests.eq(tests.rows($$delete from storage.objects where bucket_id = 'other-bucket'$$)::text, '0', 'admin cannot delete from another bucket');
select tests.eq(tests.rows($$update storage.objects set name = 'x/renamed.webp' where bucket_id = 'other-bucket'$$)::text, '0', 'admin cannot update objects of another bucket');
select tests.throws($$update storage.objects set bucket_id = 'other-bucket' where name = 'banner/seed.webp'$$, '42501', 'admin cannot move an object into another bucket (WITH CHECK)');
rollback;
