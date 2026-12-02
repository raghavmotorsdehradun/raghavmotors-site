-- 31. Lead gate: submit_enquiry, require_gate, private settings, suspect flag.
-- Ids: 1e000000-0000-4000-8000-0000000003NN.

-- Gate off (default): direct visitor inserts work, the new column is not writable by visitors.
begin;
select tests.as_anon();
select tests.eq(tests.rows($$insert into public.enquiries (id, type, phone, page_path, source) values ('1e000000-0000-4000-8000-000000000301', 'product', '9812300301', '/', 'product_price')$$)::text,
  '1', 'gate off: a direct visitor insert still works');
select tests.throws($$insert into public.enquiries (type, phone, page_path, suspect) values ('product', '9812300302', '/', true)$$, '42501', 'a visitor cannot set suspect');
select tests.throws($$select * from public.lead_gate_settings$$, '42501', 'anon cannot read the gate settings');
select tests.throws($$update public.lead_gate_settings set require_gate = true$$, '42501', 'anon cannot change the gate settings');
select tests.throws($$select public.set_lead_gate('0123456789abcdef0123', false)$$, '42501', 'anon cannot call set_lead_gate');
select tests.reset();
select tests.as_admin();
select tests.throws($$select * from public.lead_gate_settings$$, '42501', 'a signed-in admin cannot read the gate settings either');
select tests.throws($$select public.set_lead_gate('0123456789abcdef0123', false)$$, '42501', 'an admin cannot call set_lead_gate from the browser');
select tests.reset();
rollback;

-- Before any secret is set, submit_enquiry refuses everyone.
begin;
select tests.as_anon();
select tests.throws($$select public.submit_enquiry('{"type":"product","phone":"9812300310","page_path":"/"}'::jsonb, 'anything')$$, '42501', 'submit_enquiry refuses while no gate secret is set');
select tests.reset();
rollback;

-- Gate on.
begin;
select tests.as_service();
select tests.lives($$select public.set_lead_gate('test-gate-secret-0123456789', true)$$, 'service role can switch the gate on');
select tests.throws($$select public.set_lead_gate('short', true)$$, '22023', 'a short secret is refused');
select tests.reset();
select tests.eq((select require_gate::text || ':' || (gate_secret_hash = encode(sha256('test-gate-secret-0123456789'::bytea), 'hex'))::text from public.lead_gate_settings), 'true:true', 'only the hash of the secret is stored');

select tests.as_anon();
select tests.throws($$insert into public.enquiries (type, phone, page_path, source) values ('product', '9812300320', '/', 'product_price')$$, '42501', 'gate on: a direct visitor insert is refused');
select tests.throws($$select public.submit_enquiry('{"type":"product","phone":"9812300320","page_path":"/"}'::jsonb, 'wrong-secret-wrong-secret')$$, '42501', 'wrong gate secret refused');
select tests.throws($$select public.submit_enquiry('{"type":"product","phone":"9812300320","page_path":"/"}'::jsonb, null)$$, '42501', 'missing gate secret refused');
select tests.throws($$select public.enquiry_gate_check()$$, '42501', 'trigger function is not callable by visitors');
select tests.lives($$select set_config('app.via_gate', 'on', true)$$, 'a visitor can set the flag in SQL ...');
select tests.throws($$insert into public.enquiries (type, phone, page_path, source) values ('product', '9812300321', '/', 'product_price')$$, '42501', '... but the wrong flag value does not open the gate');

select tests.eq(public.submit_enquiry('{"id":"1e000000-0000-4000-8000-000000000321","type":"product","name":" Gate Test ","phone":"+91 98123 00322","email":"G@Example.com","page_path":"/part/x","source":"product_price","product_ref":"x","product_name":"X","offers_ok":true}'::jsonb, 'test-gate-secret-0123456789')::text,
  '1e000000-0000-4000-8000-000000000321', 'submit_enquiry with the right secret saves and returns the id');
select tests.eq((public.submit_enquiry('{"type":"part_request","name":"Spam Bot","phone":"9812300323","message":"Clutch plate","page_path":"/request","source":"part_request_form","suspect":true,"status":"closed","admin_note":"hacked","created_at":"2001-01-01"}'::jsonb, 'test-gate-secret-0123456789') is not null)::text, 'true', 'a second row saves, suspect true');
select tests.eq((public.submit_enquiry('{"type":"product","phone":"9812300324","page_path":"/"}'::jsonb, 'test-gate-secret-0123456789') is not null)::text, 'true', 'an id is made when none is sent');
select tests.throws($$select public.submit_enquiry('{"type":"product","phone":"9812300325","page_path":"/","product_id":"90000000-0000-0000-0000-000000000005"}'::jsonb, 'test-gate-secret-0123456789')$$, '42501', 'a hidden catalogue product id is refused, as for a visitor');
select tests.throws($$select public.submit_enquiry('{"type":"product","page_path":"/"}'::jsonb, 'test-gate-secret-0123456789')$$, '23514', 'the lead rules still apply: no phone and no email is refused');
select tests.throws($$select public.submit_enquiry('{"type":"part_request","name":"A","phone":"9812300326","page_path":"/"}'::jsonb, 'test-gate-secret-0123456789')$$, '23514', 'a part request without a message is still refused');
select tests.throws($$select public.submit_enquiry('[1]'::jsonb, 'test-gate-secret-0123456789')$$, '22023', 'a payload that is not an object is refused');
select tests.reset();

select tests.eq((select name || '|' || phone || '|' || email || '|' || suspect::text from public.enquiries where id = '1e000000-0000-4000-8000-000000000321'), 'Gate Test|9812300322|g@example.com|false', 'the tidy-up trigger still runs on gated rows; suspect defaults to false');
select tests.eq((select (suspect and status = 'new' and admin_note is null and created_at > now() - interval '1 hour')::text from public.enquiries where phone = '9812300323'), 'true', 'suspect honoured; status, admin_note and created_at in the payload ignored');

select tests.as_service();
select tests.lives($$insert into public.enquiries (type, phone, page_path) values ('other', '9812300330', '/')$$, 'the service role is not blocked by the gate');
select tests.reset();

-- Flood guard still applies through the gate (5 per number in 10 minutes).
select tests.as_anon();
select tests.lives($$select public.submit_enquiry(jsonb_build_object('type','product','phone','9812300340','page_path','/','product_ref','p' || g), 'test-gate-secret-0123456789') from generate_series(1,5) g$$, 'five leads from one number are accepted');
select tests.throws($$select public.submit_enquiry('{"type":"product","phone":"9812300340","page_path":"/","product_ref":"p9"}'::jsonb, 'test-gate-secret-0123456789')$$, 'PT429', 'the sixth is stopped by the flood guard (429)');
select tests.reset();

-- Switch off again.
select tests.as_service();
select tests.lives($$select public.set_lead_gate('test-gate-secret-0123456789', false)$$, 'the gate can be switched off again');
select tests.as_anon();
select tests.eq(tests.rows($$insert into public.enquiries (type, phone, page_path) values ('other', '9812300350', '/')$$)::text, '1', 'gate off again: direct insert works');
select tests.reset();
rollback;

-- Admin views carry the suspect flag; only admins see them.
begin;
select tests.as_service();
select tests.lives($$insert into public.enquiries (id, type, name, phone, page_path, suspect) values ('1e000000-0000-4000-8000-000000000360', 'other', 'Maybe Bot', '9812300360', '/', true)$$, 'service role can store a suspect row');
select tests.lives($$insert into public.enquiries (id, type, name, phone, page_path) values ('1e000000-0000-4000-8000-000000000361', 'other', 'Real Person', '9812300361', '/')$$, 'and a normal row');
select tests.lives($$insert into public.enquiries (id, type, name, phone, page_path, suspect) values ('1e000000-0000-4000-8000-000000000362', 'other', 'Mixed', '9812300362', '/', true), ('1e000000-0000-4000-8000-000000000363', 'other', 'Mixed', '9812300362', '/', false)$$, 'a person with one suspect and one normal row');
select tests.reset();
select tests.as_admin();
select tests.eq((select suspect::text from public.admin_enquiry_list where id = '1e000000-0000-4000-8000-000000000360'), 'true', 'admin_enquiry_list shows suspect');
select tests.eq((select suspect::text from public.admin_leads where phone = '9812300360'), 'true', 'a person with only suspect enquiries is suspect');
select tests.eq((select suspect::text from public.admin_leads where phone = '9812300361'), 'false', 'a normal person is not');
select tests.eq((select suspect::text from public.admin_leads where phone = '9812300362'), 'false', 'a person with any normal enquiry is not suspect');
select tests.reset();
select tests.as_anon();
select tests.throws($$select suspect from public.admin_leads$$, '42501', 'anon cannot read admin_leads');
select tests.reset();
rollback;
