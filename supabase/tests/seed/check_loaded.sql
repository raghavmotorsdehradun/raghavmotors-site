-- Run after supabase/seed.sql has been loaded (as superuser, then as anon).
select tests.ok((select count(*) from public.products) >= 20, 'seed: at least 20 sample products');
select tests.ok((select count(*) from public.categories where parent_id is null) >= 4, 'seed: top-level categories exist');
select tests.ok((select count(*) from public.categories where parent_id is not null) >= 4, 'seed: subcategories exist');
select tests.ok((select count(*) from public.brands) >= 3, 'seed: brands exist');
select tests.ok((select count(*) from public.car_makes) >= 3, 'seed: car makes exist');
select tests.ok((select count(*) from public.car_models) >= 6, 'seed: car models exist');
select tests.ok((select count(*) from public.product_fitments) >= 10, 'seed: fitments exist');
select tests.ok((select count(*) from public.product_images) >= 10, 'seed: photos exist');
select tests.eq((select count(*) from public.enquiry_taps)::text, '0', 'seed: no enquiry taps');
select tests.eq((select count(*) from public.shop_settings)::text, '1', 'seed: exactly one shop_settings row');
select tests.eq((select shop_name || '|' || phone || '|' || whatsapp from public.shop_settings), 'Raghav Motors|09719191710|919719191710', 'seed: real shop name, phone and WhatsApp');
select tests.eq((select phone_alt from public.shop_settings), '07536013474', 'seed: second shop number (calls only)');
select tests.ok((select address from public.shop_settings) ilike '%87 Rajpur Road%Dehradun%248001%', 'seed: real address');
select tests.eq((select map_url || '|' || google_profile_url || '|' || instagram_url || '|' || facebook_url from public.shop_settings),
                'https://maps.app.goo.gl/DxaD2XCvkRdXesK8A|https://share.google/Of6qn0ZFUJcKalFS8|https://www.instagram.com/raghav_motors/|https://www.facebook.com/Raghavmotors1/', 'seed: map and social links as given by the owner');
select tests.eq((select hours_text from public.shop_settings), 'Open 10 AM to 8 PM, all 7 days', 'seed: opening hours wording (no "counter", owner review 28 Nov 2026)');
select tests.ok((select banner_title is null and banner_text is null and banner_image_path is null from public.shop_settings), 'seed: banner is left null (nothing invented)');
select tests.eq((select count(distinct code) from public.products)::text, (select count(*) from public.products)::text, 'seed: RM codes are unique');
select tests.eq((select string_agg(code, ',' order by code) from public.products where code not between 'RM1001' and 'RM1031'), 'RM1099', 'seed: codes are RM1001..RM1031 plus RM1099 (ids and codes are stable for fixtures)');
select tests.eq((select count(*) from public.products)::text, '32', 'seed: 32 sample products');
select tests.ok((select last_value from public.product_code_seq) >= 1099, 'seed: the code sequence is moved past RM1099, so new products do not collide');
select tests.eq((select count(*) from public.products where part_number is not null and part_number !~ '^SAMPLE-PN-[0-9]{3}(-[A-Z0-9-]+)?$')::text, '0', 'seed: every part number is a plainly fake SAMPLE-PN-0NN');
select tests.ok((select length(name) >= 100 and length(part_number) >= 39 and (select count(*) from public.product_fitments f where f.product_id = p.id) >= 8
                   from public.products p where code = 'RM1099'), 'seed: RM1099 has a long name, a long part number and at least 8 fitments');
select tests.ok(exists (select 1 from public.categories c join public.categories pc on pc.id = c.parent_id
                         where c.name = 'Brake fluid' and pc.name = 'Brakes' and c.is_visible
                           and not exists (select 1 from public.products p where p.category_id = c.id)), 'seed: visible but empty subcategory Brake fluid under Brakes');
select tests.eq((select count(*) from public.products p, unnest(p.alt_part_numbers) a where a !~ '^SAMPLE-ALT-[0-9]{3}-[0-9]$')::text, '0', 'seed: every alternate part number is a plainly fake SAMPLE-ALT-0NN-k');
select tests.ok((select count(*) from public.products where cardinality(alt_part_numbers) > 0) >= 5, 'seed: some products have alternate part numbers');
select tests.ok((select count(*) from public.products where search_text = '' or search_text is null) = 0, 'seed: every product has search text (trigger ran)');
select tests.ok((select count(*) from public.products where slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$') = 0, 'seed: every product has a valid slug');
select tests.ok((select count(*) from public.admin_product_list where not_live_reason is null) >= 10, 'seed: at least 10 live products');
select tests.ok((select count(distinct not_live_reason) from public.admin_product_list where not_live_reason in ('hidden','needs_photo','category_hidden')) = 3,
                'seed: hidden, needs_photo and category_hidden examples all exist');
select tests.ok((select count(*) from public.products where is_featured) between 4 and 6, 'seed: 4 to 6 featured products');
select tests.ok((select count(*) from public.products where is_universal) >= 3, 'seed: at least 3 universal products');

select set_config('tests.live', (select count(*) from public.admin_product_list where not_live_reason is null)::text, false);
begin;
select tests.as_anon();
select tests.eq(tests.scalar('select count(*) from public.products'),
                current_setting('tests.live'),
                'seed: anon sees exactly the live products');
select tests.eq(tests.scalar($$select count(*) from public.search_products('samplepn001')$$), '1', 'seed: part number without dashes finds the product');
select tests.eq(tests.scalar($$select code from public.search_products('SAMPLE-PN-001')$$), 'RM1001', 'seed: part number with dashes finds RM1001');
rollback;
select set_config('tests.public_cats', (select count(*) from public.categories c left join public.categories pc on pc.id = c.parent_id
                                          where c.is_visible and coalesce(pc.is_visible, true))::text, false);
begin;
select tests.as_anon();
select tests.eq(tests.scalar('select count(*) from public.categories'), current_setting('tests.public_cats'),
                'seed: anon sees only categories whose parent is visible too (hidden Seasonal hides Winter care)');
rollback;
