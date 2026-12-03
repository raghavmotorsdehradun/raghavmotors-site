-- 32. Flood guard keeps suspect leads apart (20261203000300_lead_flood_split.sql).
-- Ids/phones: 98123004NN.

begin;
select tests.as_service();
select tests.lives($$select public.set_lead_gate('test-gate-secret-0123456789', true)$$, 'gate on for the flood tests');
-- 30 suspect rows in the last 10 minutes (the service role is not limited).
select tests.lives($$insert into public.enquiries (type, phone, page_path, suspect)
  select 'other', '98123' || lpad((40000 + g)::text, 5, '0'), '/', true from generate_series(1, 30) g$$, '30 suspect rows stored');
-- 5 suspect rows with one customer's number, and a suspect product enquiry.
select tests.lives($$insert into public.enquiries (type, phone, page_path, suspect)
  select 'other', '9812300450', '/', true from generate_series(1, 5)$$, '5 suspect rows with one number');
select tests.lives($$insert into public.enquiries (type, phone, page_path, source, product_ref, product_name, suspect)
  values ('product', '9812300460', '/part/x', 'product_price', 'brake-pad-x', 'Brake pad X', true)$$, 'a suspect product enquiry');
select tests.reset();

select tests.as_anon();
select tests.throws($$select public.submit_enquiry('{"type":"other","phone":"9812300470","page_path":"/","suspect":true}'::jsonb, 'test-gate-secret-0123456789')$$,
  'PT429', 'the 31st suspect lead in 10 minutes is stopped');
select tests.lives($$select public.submit_enquiry('{"type":"other","phone":"9812300471","page_path":"/"}'::jsonb, 'test-gate-secret-0123456789')$$,
  'a real lead still gets through while suspects are flooding');
select tests.lives($$select public.submit_enquiry('{"type":"other","phone":"9812300450","page_path":"/"}'::jsonb, 'test-gate-secret-0123456789')$$,
  'suspect rows with a customer''s number do not block that customer''s real lead');
select tests.lives($$select public.submit_enquiry('{"type":"product","phone":"9812300460","page_path":"/part/x","source":"product_price","product_ref":"brake-pad-x","product_name":"Brake pad X"}'::jsonb, 'test-gate-secret-0123456789')$$,
  'real product enquiry after a suspect one');
select tests.reset();
select tests.eq((select count(*)::text from public.enquiries where phone = '9812300460' and not suspect), '1',
  'a suspect row does not make the real enquiry a skipped repeat');
select tests.eq((select count(*)::text from public.enquiries where phone = '9812300450' and not suspect), '1',
  'the real row for the flooded number is stored');

-- Real leads keep their own limits.
select tests.as_anon();
select tests.lives($$select public.submit_enquiry(jsonb_build_object('type','product','phone','9812300480','page_path','/','product_ref','q' || g), 'test-gate-secret-0123456789') from generate_series(1,5) g$$, 'five real leads from one number');
select tests.throws($$select public.submit_enquiry('{"type":"product","phone":"9812300480","page_path":"/","product_ref":"q9"}'::jsonb, 'test-gate-secret-0123456789')$$, 'PT429', 'the sixth real one from that number is stopped');
select tests.reset();
rollback;

begin;
select tests.as_service();
select tests.lives($$insert into public.enquiries (type, phone, page_path)
  select 'other', '98123' || lpad((41000 + g)::text, 5, '0'), '/' from generate_series(1, 60) g$$, '60 real rows stored');
select tests.reset();
select tests.as_anon();
select tests.throws($$insert into public.enquiries (type, phone, page_path) values ('other', '9812300490', '/')$$, 'PT429', 'the 61st real lead in 10 minutes is stopped (gate off, direct insert)');
select tests.reset();
rollback;
