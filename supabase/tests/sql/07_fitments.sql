-- 7. Fitment rules.
begin;
select tests.as_admin();
select tests.throws($$insert into public.product_fitments (product_id, make_id, model_id) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001')$$, '23503', 'a model of another make is refused (Hyundai + Swift)');
select tests.lives($$insert into public.product_fitments (product_id, make_id, model_id) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001')$$, 'the right make + model is accepted');
select tests.throws($$insert into public.product_fitments (product_id, make_id, model_id) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001')$$, '23505', 'the exact same fitment twice is refused');
select tests.lives($$insert into public.product_fitments (product_id, make_id, model_id, year_from, year_to) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 2018, 2020)$$, 'same model with a different year range is a different fitment');
select tests.lives($$insert into public.product_fitments (product_id, make_id) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001')$$, 'a make-wide fitment is accepted');
select tests.throws($$insert into public.product_fitments (product_id, make_id) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001')$$, '23505', 'a make-wide fitment twice is refused (nulls do not defeat the unique index)');
select tests.throws($$insert into public.product_fitments (product_id, make_id, year_from, year_to) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002', 2020, 2015)$$, '23514', 'year_from > year_to refused');
select tests.lives($$insert into public.product_fitments (product_id, make_id, year_from, year_to) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002', 2015, 2015)$$, 'year_from = year_to accepted');
select tests.lives($$insert into public.product_fitments (product_id, make_id, year_from) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002', 2019)$$, 'open-ended range (only year_from) accepted');
select tests.throws($$insert into public.product_fitments (product_id, make_id, year_from) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002', 1900)$$, '23514', 'year before 1980 refused');
select tests.throws($$insert into public.product_fitments (product_id, make_id, note) values ('90000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002', repeat('n', 81))$$, '23514', 'note over 80 characters refused');
select tests.throws($$insert into public.product_fitments (product_id, make_id) values (gen_random_uuid(), 'e0000000-0000-0000-0000-000000000002')$$, '23503', 'fitment for an unknown product refused');
rollback;

begin;
select tests.as_admin();
select tests.throws($$delete from public.car_models where id = 'f0000000-0000-0000-0000-000000000001'$$, '23503', 'deleting a model that is used in a fitment is refused');
select tests.throws($$delete from public.car_makes where id = 'e0000000-0000-0000-0000-000000000001'$$, '23503', 'deleting a make that has models or fitments is refused');
select tests.throws($$update public.car_models set year_from = 2020, year_to = 2010 where id = 'f0000000-0000-0000-0000-000000000001'$$, '23514', 'model year_from > year_to refused');
rollback;

-- set_product_fitments
begin;
select tests.as_admin();
select tests.lives($$select public.set_product_fitments('90000000-0000-0000-0000-000000000004', jsonb_build_array(
    jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000001', 'model_id', 'f0000000-0000-0000-0000-000000000002', 'note', '  Petrol only  '),
    jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000001', 'model_id', 'f0000000-0000-0000-0000-000000000002', 'note', '  Petrol only  '),
    jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000002', 'note', '   ')))$$, 'set_product_fitments with a duplicate row runs');
select tests.eq(tests.scalar($$select count(*) from public.product_fitments where product_id = '90000000-0000-0000-0000-000000000004'$$), '2', 'identical rows collapse into one (2 fitments left)');
select tests.eq(tests.scalar($$select note from public.product_fitments where product_id = '90000000-0000-0000-0000-000000000004' and model_id is not null$$), 'Petrol only', 'note is trimmed');
select tests.ok((select note is null from public.product_fitments where product_id = '90000000-0000-0000-0000-000000000004' and model_id is null), 'blank note becomes null');
select tests.lives($$select public.set_product_fitments('90000000-0000-0000-0000-000000000004', '[]'::jsonb)$$, 'set_product_fitments with an empty list runs');
select tests.eq(tests.scalar($$select count(*) from public.product_fitments where product_id = '90000000-0000-0000-0000-000000000004'$$), '0', 'empty list removes all fitments');
select tests.lives($$select public.set_product_fitments('90000000-0000-0000-0000-000000000004', null)$$, 'set_product_fitments with null runs');
select tests.throws($$select public.set_product_fitments('90000000-0000-0000-0000-000000000004', jsonb_build_array(jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000002', 'model_id', 'f0000000-0000-0000-0000-000000000001')))$$, '23503', 'set_product_fitments refuses a model of another make');
rollback;

begin;
select tests.as_admin();
select tests.throws($$select public.set_product_fitments('90000000-0000-0000-0000-000000000001', jsonb_build_array(jsonb_build_object('make_id', 'e0000000-0000-0000-0000-000000000002', 'model_id', 'f0000000-0000-0000-0000-000000000001')))$$, '23503', 'a failed set_product_fitments keeps the old fitments (statement is atomic)');
select tests.eq(tests.scalar($$select count(*) from public.product_fitments where product_id = '90000000-0000-0000-0000-000000000001'$$), '1', 'old fitment still there after the failed call');
rollback;
