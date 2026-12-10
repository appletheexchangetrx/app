begin;

select plan(10);

select has_table('public', 'app_orders', 'app_orders exists');
select has_column('public', 'app_orders', 'idempotency_key', 'order idempotency key exists');
select has_column('public', 'app_orders', 'idempotency_request_hash', 'request hash exists');
select has_table('public', 'app_discounts', 'discount rules table exists');
select has_table('public', 'app_shipping_methods', 'shipping methods table exists');

select ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'app_create_order_phase4'
  ),
  'public order-creation RPC exists'
);

select ok(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'app_create_order_phase4'
      and (
        has_function_privilege('anon', p.oid, 'EXECUTE')
        or has_function_privilege('authenticated', p.oid, 'EXECUTE')
      )
  ),
  'order-creation RPC is not executable by anon or authenticated'
);

select ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'app_create_order_phase4'
      and has_function_privilege('service_role', p.oid, 'EXECUTE')
  ),
  'service_role can execute order-creation RPC'
);

select ok(
  exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'app_orders'
      and c.relrowsecurity
  ),
  'app_orders has row-level security enabled'
);

select ok(
  exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'app_discounts'
      and c.relrowsecurity
  ),
  'app_discounts has row-level security enabled'
);

select * from finish();

rollback;
