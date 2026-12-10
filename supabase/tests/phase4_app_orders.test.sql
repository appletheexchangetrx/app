begin;
select plan(43);
insert into public.app_users(id,phone,full_name,is_active)
values ('10000000-0000-4000-8000-000000000001','+601100000001','Local Test User',true)
on conflict (id) do nothing;
insert into public.app_products(id,item_group_id,product_type,title,image_link,price,currency,availability)
values (910001,'local-test','device','Local Test Product','https://example.test/item.png',100.00,'MYR','in_stock')
on conflict (id) do update set price=excluded.price,sale_price=null,sale_price_effective_date=null,currency=excluded.currency,availability=excluded.availability;
insert into public.app_shipping_methods(code,name,fee,currency,is_active)
values ('local-flat','Local Flat',10.00,'MYR',true)
on conflict (code) do update set fee=excluded.fee,is_active=true;
insert into public.app_discounts(code,discount_type,discount_value,minimum_subtotal,is_active,usage_count)
values ('LOCAL10','percentage',10,0,true,0),('LOCALFIX','fixed',5,0,true,0)
on conflict (code) do update set discount_type=excluded.discount_type,discount_value=excluded.discount_value,is_active=true,usage_count=0;
insert into public.app_sessions(id,user_id,token_hash,expires_at,revoked_at)
values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','local-active-session-hash',now()+interval '1 hour',null),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','local-expired-session-hash',now()-interval '1 hour',null),
 ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','local-revoked-session-hash',now()+interval '1 hour',now())
on conflict (id) do nothing;

select ok(exists(select 1 from public.app_sessions s join public.app_users u on u.id=s.user_id where s.token_hash='local-active-session-hash' and s.revoked_at is null and s.expires_at>now() and u.is_active),'valid Custom Session belongs to active user');
select ok(not exists(select 1 from public.app_sessions s where s.token_hash='local-expired-session-hash' and s.revoked_at is null and s.expires_at>now()),'expired Custom Session is rejected');
select ok(not exists(select 1 from public.app_sessions s where s.token_hash='local-revoked-session-hash' and s.revoked_at is null and s.expires_at>now()),'revoked Custom Session is rejected');
select is((select currency from public.app_products where id=910001),'MYR','product currency is MYR');
select is((select fee from public.app_shipping_methods where code='local-flat'),10.00::numeric,'flat shipping fee configured');
select is((select discount_type from public.app_discounts where code='LOCAL10'),'percentage','percentage discount exists');
select is((select discount_type from public.app_discounts where code='LOCALFIX'),'fixed','fixed discount exists');
select ok(to_regprocedure('public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text,uuid)') is not null,'atomic checkout RPC exists');
select ok((select prosecdef from pg_proc where oid='public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text,uuid)'::regprocedure),'checkout RPC is security definer');
select ok(has_function_privilege('service_role','public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text,uuid)','EXECUTE'),'service role can execute checkout RPC');
select ok(not has_function_privilege('anon','public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text,uuid)','EXECUTE'),'anonymous cannot execute checkout RPC');

select has_table('public','app_users','existing app_users baseline table is present');
select has_table('public','app_sessions','existing app_sessions baseline table is present');
select col_type_is('public','app_products','id','bigint','existing app_products id remains bigint');
select col_type_is('public','app_orders','id','uuid','existing app_orders id remains uuid');
select has_column('public','app_users','role','existing app_users role column is preserved');
select has_column('public','app_sessions','last_used_at','existing app_sessions last_used_at column is preserved');
select has_column('public','app_orders','idempotency_key','phase4 idempotency key is additive');
select has_column('public','app_orders','idempotency_request_hash','phase4 request hash is additive');
select has_column('public','app_orders','discount_code','phase4 discount code is additive');
select has_column('public','app_orders','shipping_method_code','phase4 shipping method is additive');
select ok((select relrowsecurity from pg_class where oid='public.app_discounts'::regclass),'discount configuration table has RLS enabled');
select ok((select relrowsecurity from pg_class where oid='public.app_shipping_methods'::regclass),'shipping configuration table has RLS enabled');
select ok(not has_table_privilege('anon','public.app_discounts','SELECT'),'anon cannot read discount rules directly');
select ok(not has_table_privilege('authenticated','public.app_shipping_methods','SELECT'),'authenticated cannot read shipping fees directly');

create temp table phase4_checkout_result(label text,result jsonb);
insert into phase4_checkout_result(label,result)
select 'regular',public.app_create_order_phase4(
 '10000000-0000-4000-8000-000000000001','[{"product_id":910001,"quantity":1}]'::jsonb,'{}'::jsonb,
 'bank_transfer','local-flat','LOCAL10',null,'local-idempotency-001',
 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
 '20000000-0000-4000-8000-000000000001');
select is((select (result->'order'->>'subtotal')::numeric from phase4_checkout_result),100.00::numeric,'regular price is read from database');
select is((select (result->'order'->>'discount')::numeric from phase4_checkout_result),10.00::numeric,'percentage discount is calculated');
select is((select (result->'order'->>'shipping_fee')::numeric from phase4_checkout_result),10.00::numeric,'flat shipping fee is calculated');
select is((select (result->'order'->>'total')::numeric from phase4_checkout_result),100.00::numeric,'checkout total is calculated by database');
select is((select result->'order'->>'status' from phase4_checkout_result),'pending','new order status is pending');
select is((select result->'order'->>'payment_status' from phase4_checkout_result),'unpaid','new payment status is unpaid');
select ok(not ((select result->'order' from phase4_checkout_result) ? 'idempotency_key') and not ((select result->'order' from phase4_checkout_result) ? 'idempotency_request_hash'),'RPC response does not expose internal idempotency fields');
select is((select (public.app_create_order_phase4(
 '10000000-0000-4000-8000-000000000001','[{"product_id":910001,"quantity":1}]'::jsonb,'{}'::jsonb,
 'bank_transfer','local-flat','LOCAL10',null,'local-idempotency-001',
 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
 '20000000-0000-4000-8000-000000000001')->>'replayed')::boolean),true,'same idempotency request replays prior order');
select is((select usage_count from public.app_discounts where code='LOCAL10'),1,'coupon usage increments only once on replay');
select throws_ok($$select public.app_create_order_phase4(
 '10000000-0000-4000-8000-000000000001','[{"product_id":910001,"quantity":1}]'::jsonb,'{}'::jsonb,
 'bank_transfer','local-flat','LOCAL10',null,'local-idempotency-001',
 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
 '20000000-0000-4000-8000-000000000001')$$,'23505','idempotency_conflict','same key with different request is rejected');

update public.app_products set sale_price=80.00,sale_price_effective_date=(now()-interval '1 day')::text||'/'||(now()+interval '1 day')::text where id=910001;
insert into phase4_checkout_result(label,result)
select 'sale',public.app_create_order_phase4(
 '10000000-0000-4000-8000-000000000001','[{"product_id":910001,"quantity":1}]'::jsonb,'{}'::jsonb,
 'bank_transfer','local-flat','LOCALFIX',null,'local-idempotency-002',
 'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
 '20000000-0000-4000-8000-000000000001');
select is((select (result->'order'->>'subtotal')::numeric from phase4_checkout_result where label='sale'),80.00::numeric,'sale price applies inside valid period');
select is((select (result->'order'->>'discount')::numeric from phase4_checkout_result where label='sale'),5.00::numeric,'fixed discount is calculated');
select is((select usage_count from public.app_discounts where code='LOCALFIX'),1,'fixed coupon usage is counted');

select throws_ok($$select public.app_create_order_phase4(
 '10000000-0000-4000-8000-000000000001','[{"product_id":910001,"quantity":1}]'::jsonb,'{}'::jsonb,
 'bank_transfer','local-flat',null,null,'local-idempotency-null-hash',null,
 '20000000-0000-4000-8000-000000000001')$$,'22023',null,'NULL request hash is rejected');
select throws_ok($$select public.app_create_order_phase4(
 '10000000-0000-4000-8000-000000000001',null,'{}'::jsonb,'bank_transfer','local-flat',null,null,
 'local-idempotency-null-items','dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
 '20000000-0000-4000-8000-000000000001')$$,'22023',null,'NULL items are rejected');
select throws_ok($select public.app_create_order_phase4(
 '10000000-0000-4000-8000-000000000001','{"not":"an array"}'::jsonb,'{}'::jsonb,
 'bank_transfer','local-flat',null,null,'local-idempotency-object-items',
 'abababababababababababababababababababababababababababababababab',
 '20000000-0000-4000-8000-000000000001')$,
 '22023',null,'object items are rejected with a validation error');
select throws_ok($$select public.app_create_order_phase4(
 '10000000-0000-4000-8000-000000000001','[{"product_id":910001,"quantity":1}]'::jsonb,'{}'::jsonb,
 'bank_transfer','local-flat',null,null,'local-idempotency-bad-session',
 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
 '20000000-0000-4000-8000-000000000003')$$,'42501',null,'revoked Custom Session is rejected by RPC');
select throws_ok($select public.app_create_order_phase4(
 '10000000-0000-4000-8000-000000000001','[{"product_id":910001,"quantity":1}]'::jsonb,'{}'::jsonb,
 'bank_transfer','local-flat',null,null,'local-idempotency-expired-session',
 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
 '20000000-0000-4000-8000-000000000002')$,
 '42501',null,'expired Custom Session is rejected by RPC');
select * from finish();
rollback;
