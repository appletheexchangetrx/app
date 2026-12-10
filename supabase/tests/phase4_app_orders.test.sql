begin;
select plan(8);

insert into public.app_users(id,phone,full_name,is_active)
values ('10000000-0000-4000-8000-000000000001','+601100000001','Local Test User',true)
on conflict (id) do nothing;

insert into public.app_products(id,item_group_id,product_type,title,image_link,price,currency,availability)
values (910001,'local-test','device','Local Test Product','https://example.test/item.png',100.00,'MYR','in_stock')
on conflict (id) do update set price=excluded.price, currency=excluded.currency, availability=excluded.availability;

insert into public.app_shipping_methods(code,name,fee,currency,is_active)
values ('local-flat','Local Flat',10.00,'MYR',true)
on conflict (code) do update set fee=excluded.fee,is_active=true;

insert into public.app_discounts(code,discount_type,discount_value,minimum_subtotal,is_active)
values ('LOCAL10','percentage',10,0,true)
on conflict (code) do update set discount_type='percentage',discount_value=10,is_active=true,usage_count=0;

select is((select currency from public.app_products where id=910001),'MYR','product currency is MYR');
select is((select fee from public.app_shipping_methods where code='local-flat'),10.00::numeric,'flat shipping fee configured');
select is((select discount_type from public.app_discounts where code='LOCAL10'),'percentage','percentage discount exists');
select is((select status from public.app_orders where id='10000000-0000-4000-8000-000000000001'::uuid),null::text,'fixture order absent');
select ok(to_regprocedure('public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text)') is not null,'atomic checkout RPC exists');
select ok((select prosecdef from pg_proc where oid='public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text)'::regprocedure),'checkout RPC is security definer');
select ok(has_function_privilege('service_role','public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text)','EXECUTE'),'service role can execute checkout RPC');
select ok(not has_function_privilege('anon','public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text)','EXECUTE'),'anonymous cannot execute checkout RPC');

select * from finish();
rollback;
