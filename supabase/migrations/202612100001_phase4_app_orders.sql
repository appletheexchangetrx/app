-- Phase 4 checkout implementation.
-- Additive migration. Existing app_users, app_sessions, app_products and app_orders
-- are preserved; CREATE TABLE IF NOT EXISTS is only a local-stack bootstrap fallback.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  full_name text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.app_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.app_products (
  id bigint primary key,
  item_group_id text not null default '',
  product_type text not null default '',
  title text not null,
  image_link text not null default '',
  price numeric(12,2),
  sale_price numeric(12,2),
  sale_price_effective_date text,
  currency varchar(3) default 'MYR',
  availability text default 'in_stock',
  created_at timestamptz default now()
);

create table if not exists public.app_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique,
  user_id uuid references public.app_users(id) on delete set null,
  user_phone text,
  items jsonb not null default '[]'::jsonb,
  shipping_address jsonb not null default '{}'::jsonb,
  payment jsonb not null default '{}'::jsonb,
  tracking jsonb not null default '[]'::jsonb,
  subtotal numeric(12,2),
  discount numeric(12,2) not null default 0,
  shipping_fee numeric(12,2) not null default 0,
  total numeric(12,2),
  currency varchar(3) not null default 'MYR',
  status text not null default 'pending',
  payment_status text not null default 'unpaid',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.app_orders add column if not exists idempotency_key text;
alter table public.app_orders add column if not exists idempotency_request_hash text;
alter table public.app_orders add column if not exists discount_code text;
alter table public.app_orders add column if not exists shipping_method_code text;

create unique index if not exists app_orders_user_id_idempotency_key_uidx
  on public.app_orders(user_id, idempotency_key)
  where idempotency_key is not null;

create table if not exists public.app_discounts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('percentage','fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  minimum_subtotal numeric(12,2) not null default 0,
  maximum_discount numeric(12,2),
  usage_limit integer,
  usage_count integer not null default 0,
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (usage_limit is null or usage_limit >= 0),
  check (usage_count >= 0),
  check (minimum_subtotal >= 0),
  check (maximum_discount is null or maximum_discount >= 0),
  check (discount_type <> 'percentage' or discount_value <= 100)
);

create table if not exists public.app_shipping_methods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  fee numeric(12,2) not null check (fee >= 0),
  currency varchar(3) not null default 'MYR',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.app_create_order_phase4(
  p_user_id uuid,
  p_items jsonb,
  p_shipping_address jsonb,
  p_payment_method text,
  p_shipping_method text,
  p_discount_code text,
  p_notes text,
  p_idempotency_key text,
  p_request_hash text,
  p_session_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_existing public.app_orders%rowtype;
  v_session public.app_sessions%rowtype;
  v_user public.app_users%rowtype;
  v_order public.app_orders%rowtype;
  v_subtotal numeric(12,2) := 0;
  v_discount numeric(12,2) := 0;
  v_shipping numeric(12,2);
  v_total numeric(12,2);
  v_discount_row public.app_discounts%rowtype;
  v_shipping_row public.app_shipping_methods%rowtype;
  v_item jsonb;
  v_product public.app_products%rowtype;
  v_qty integer;
  v_unit numeric(12,2);
  v_sale_start timestamptz;
  v_sale_end timestamptz;
  v_lines jsonb := '[]'::jsonb;
  v_code text;
begin
  if p_user_id is null or p_session_id is null
     or p_idempotency_key is null or p_idempotency_key <> trim(p_idempotency_key)
     or length(p_idempotency_key) not between 8 and 128
     or p_request_hash is null or p_request_hash !~ '^[0-9a-f]{64}(hashtextextended(p_user_id::text || ':' || p_idempotency_key, 0));
  select * into v_existing from public.app_orders
    where user_id=p_user_id and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.idempotency_request_hash is distinct from p_request_hash then
      raise exception using errcode='23505', message='idempotency_conflict';
    end if;
    return jsonb_build_object('order',to_jsonb(v_existing),'replayed',true);
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception using errcode='22023', message='invalid_items';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object'
       or coalesce(v_item->>'product_id','') !~ '^[0-9]{1,19}
      raise exception using errcode='22023', message='invalid_item';
    end if;
    begin
      v_qty := (v_item->>'quantity')::integer;
    exception when numeric_value_out_of_range then
      raise exception using errcode='22023', message='invalid_quantity';
    end;
    if v_qty not between 1 and 99 then
      raise exception using errcode='22023', message='invalid_quantity';
    end if;
    select * into v_product from public.app_products where id=(v_item->>'product_id')::bigint for share;
    if not found or coalesce(v_product.availability,'in_stock') <> 'in_stock'
       or v_product.price is null or v_product.price < 0
       or coalesce(v_product.currency,'MYR') <> 'MYR' then
      raise exception using errcode='22023', message='product_unavailable_or_invalid';
    end if;
    v_unit := round(v_product.price,2);
    if v_product.sale_price is not null then
      begin
        v_sale_start := split_part(v_product.sale_price_effective_date,'/',1)::timestamptz;
        v_sale_end := split_part(v_product.sale_price_effective_date,'/',2)::timestamptz;
        if v_sale_start <= now() and now() <= v_sale_end and v_product.sale_price >= 0
           and v_product.sale_price <= v_product.price then
          v_unit := round(v_product.sale_price,2);
        end if;
      exception when others then
        -- Invalid sale period fails closed: use regular database price.
        v_unit := round(v_product.price,2);
      end;
    end if;
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product.id,'title',v_product.title,'image_link',v_product.image_link,
      'quantity',v_qty,'unit_price',v_unit,'line_total',round(v_unit*v_qty,2),'currency','MYR'
    ));
  end loop;

  select * into v_shipping_row from public.app_shipping_methods
   where code=p_shipping_method and is_active=true and currency='MYR' for share;
  if not found then raise exception using errcode='22023', message='shipping_method_unavailable'; end if;
  v_shipping := v_shipping_row.fee;

  if nullif(trim(coalesce(p_discount_code,'')),'') is not null then
    select * into v_discount_row from public.app_discounts
      where upper(code)=upper(trim(p_discount_code)) for update;
    if not found or not v_discount_row.is_active
       or (v_discount_row.starts_at is not null and v_discount_row.starts_at > now())
       or (v_discount_row.expires_at is not null and v_discount_row.expires_at < now())
       or v_discount_row.usage_count >= coalesce(v_discount_row.usage_limit,2147483647)
       or v_subtotal < v_discount_row.minimum_subtotal then
      raise exception using errcode='22023', message='discount_unavailable';
    end if;
    if v_discount_row.discount_type='percentage' then
      v_discount := round(v_subtotal * v_discount_row.discount_value / 100,2);
    else
      v_discount := least(v_subtotal,v_discount_row.discount_value);
    end if;
    if v_discount_row.maximum_discount is not null then
      v_discount := least(v_discount,v_discount_row.maximum_discount);
    end if;
    v_discount := least(v_subtotal,v_discount);
    update public.app_discounts set usage_count=usage_count+1 where id=v_discount_row.id;
  end if;

  v_total := greatest(0,v_subtotal-v_discount+v_shipping);
  v_code := 'TRX-' || to_char(now() at time zone 'UTC','YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.app_orders(
    order_number,user_id,user_phone,items,shipping_address,payment,subtotal,discount,
    shipping_fee,total,currency,status,payment_status,notes,idempotency_key,
    idempotency_request_hash,discount_code,shipping_method_code
  )
  select v_code,p_user_id,u.phone,v_lines,coalesce(p_shipping_address,'{}'::jsonb),
    jsonb_build_object('method',p_payment_method),v_subtotal,v_discount,v_shipping,v_total,
    'MYR','pending','unpaid',p_notes,p_idempotency_key,p_request_hash,
    nullif(upper(trim(coalesce(p_discount_code,''))),''),v_shipping_row.code
  from public.app_users u where u.id=p_user_id and u.is_active=true
  returning * into v_order;
  if not found then raise exception using errcode='42501', message='user_inactive_or_missing'; end if;
  return jsonb_build_object('order',to_jsonb(v_order),'replayed',false);
end;
$$;

revoke all on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text,uuid) to service_role;

     or p_payment_method is null or length(trim(p_payment_method)) not between 1 and 64
     or p_shipping_method is null or length(trim(p_shipping_method)) not between 1 and 80
     or (p_notes is not null and length(p_notes) > 2000)
     or p_shipping_address is null or jsonb_typeof(p_shipping_address) <> 'object' then
    raise exception using errcode='22023', message='invalid_checkout_identity_or_payload';
  end if;

  -- Revalidate and lock the exact Custom Session inside the checkout transaction.
  -- A concurrent logout/revocation waits for this transaction; no Supabase Auth is used.
  select s.* into v_session
  from public.app_sessions s
  join public.app_users u on u.id = s.user_id
  where s.id = p_session_id
    and s.user_id = p_user_id
    and s.revoked_at is null
    and s.expires_at > now()
    and u.is_active = true
  for share of s;
  if not found then
    raise exception using errcode='42501', message='session_invalid';
  end if;

  select * into v_user from public.app_users where id = p_user_id and is_active = true for share;
  if not found then
    raise exception using errcode='42501', message='user_inactive_or_missing';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_idempotency_key, 0));
  select * into v_existing from public.app_orders
    where user_id=p_user_id and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.idempotency_request_hash <> p_request_hash then
      raise exception using errcode='23505', message='idempotency_conflict';
    end if;
    return jsonb_build_object('order',to_jsonb(v_existing),'replayed',true);
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception using errcode='22023', message='invalid_items';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if (v_item->>'product_id') !~ '^[0-9]+$' or (v_item->>'quantity') !~ '^[0-9]+$' then
      raise exception using errcode='22023', message='invalid_item';
    end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty not between 1 and 99 then
      raise exception using errcode='22023', message='invalid_quantity';
    end if;
    select * into v_product from public.app_products where id=(v_item->>'product_id')::bigint for share;
    if not found or coalesce(v_product.availability,'in_stock') <> 'in_stock'
       or v_product.price is null or v_product.price < 0
       or coalesce(v_product.currency,'MYR') <> 'MYR' then
      raise exception using errcode='22023', message='product_unavailable_or_invalid';
    end if;
    v_unit := round(v_product.price,2);
    if v_product.sale_price is not null then
      begin
        v_sale_start := split_part(v_product.sale_price_effective_date,'/',1)::timestamptz;
        v_sale_end := split_part(v_product.sale_price_effective_date,'/',2)::timestamptz;
        if v_sale_start <= now() and now() <= v_sale_end and v_product.sale_price >= 0
           and v_product.sale_price <= v_product.price then
          v_unit := round(v_product.sale_price,2);
        end if;
      exception when others then
        -- Invalid sale period fails closed: use regular database price.
        v_unit := round(v_product.price,2);
      end;
    end if;
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product.id,'title',v_product.title,'image_link',v_product.image_link,
      'quantity',v_qty,'unit_price',v_unit,'line_total',round(v_unit*v_qty,2),'currency','MYR'
    ));
  end loop;

  select * into v_shipping_row from public.app_shipping_methods
   where code=p_shipping_method and is_active=true and currency='MYR' for share;
  if not found then raise exception using errcode='22023', message='shipping_method_unavailable'; end if;
  v_shipping := v_shipping_row.fee;

  if nullif(trim(coalesce(p_discount_code,'')),'') is not null then
    select * into v_discount_row from public.app_discounts
      where upper(code)=upper(trim(p_discount_code)) for update;
    if not found or not v_discount_row.is_active
       or (v_discount_row.starts_at is not null and v_discount_row.starts_at > now())
       or (v_discount_row.expires_at is not null and v_discount_row.expires_at < now())
       or v_discount_row.usage_count >= coalesce(v_discount_row.usage_limit,2147483647)
       or v_subtotal < v_discount_row.minimum_subtotal then
      raise exception using errcode='22023', message='discount_unavailable';
    end if;
    if v_discount_row.discount_type='percentage' then
      v_discount := round(v_subtotal * v_discount_row.discount_value / 100,2);
    else
      v_discount := least(v_subtotal,v_discount_row.discount_value);
    end if;
    if v_discount_row.maximum_discount is not null then
      v_discount := least(v_discount,v_discount_row.maximum_discount);
    end if;
    v_discount := least(v_subtotal,v_discount);
    update public.app_discounts set usage_count=usage_count+1 where id=v_discount_row.id;
  end if;

  v_total := greatest(0,v_subtotal-v_discount+v_shipping);
  v_code := 'TRX-' || to_char(now() at time zone 'UTC','YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.app_orders(
    order_number,user_id,user_phone,items,shipping_address,payment,subtotal,discount,
    shipping_fee,total,currency,status,payment_status,notes,idempotency_key,
    idempotency_request_hash,discount_code,shipping_method_code
  )
  select v_code,p_user_id,u.phone,v_lines,coalesce(p_shipping_address,'{}'::jsonb),
    jsonb_build_object('method',p_payment_method),v_subtotal,v_discount,v_shipping,v_total,
    'MYR','pending','unpaid',p_notes,p_idempotency_key,p_request_hash,
    nullif(upper(trim(coalesce(p_discount_code,''))),''),v_shipping_row.code
  from public.app_users u where u.id=p_user_id and u.is_active=true
  returning * into v_order;
  if not found then raise exception using errcode='42501', message='user_inactive_or_missing'; end if;
  return jsonb_build_object('order',to_jsonb(v_order),'replayed',false);
end;
$$;

revoke all on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) to service_role;

       or coalesce(v_item->>'quantity','') !~ '^[0-9]{1,2}
      raise exception using errcode='22023', message='invalid_item';
    end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty not between 1 and 99 then
      raise exception using errcode='22023', message='invalid_quantity';
    end if;
    select * into v_product from public.app_products where id=(v_item->>'product_id')::bigint for share;
    if not found or coalesce(v_product.availability,'in_stock') <> 'in_stock'
       or v_product.price is null or v_product.price < 0
       or coalesce(v_product.currency,'MYR') <> 'MYR' then
      raise exception using errcode='22023', message='product_unavailable_or_invalid';
    end if;
    v_unit := round(v_product.price,2);
    if v_product.sale_price is not null then
      begin
        v_sale_start := split_part(v_product.sale_price_effective_date,'/',1)::timestamptz;
        v_sale_end := split_part(v_product.sale_price_effective_date,'/',2)::timestamptz;
        if v_sale_start <= now() and now() <= v_sale_end and v_product.sale_price >= 0
           and v_product.sale_price <= v_product.price then
          v_unit := round(v_product.sale_price,2);
        end if;
      exception when others then
        -- Invalid sale period fails closed: use regular database price.
        v_unit := round(v_product.price,2);
      end;
    end if;
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product.id,'title',v_product.title,'image_link',v_product.image_link,
      'quantity',v_qty,'unit_price',v_unit,'line_total',round(v_unit*v_qty,2),'currency','MYR'
    ));
  end loop;

  select * into v_shipping_row from public.app_shipping_methods
   where code=p_shipping_method and is_active=true and currency='MYR' for share;
  if not found then raise exception using errcode='22023', message='shipping_method_unavailable'; end if;
  v_shipping := v_shipping_row.fee;

  if nullif(trim(coalesce(p_discount_code,'')),'') is not null then
    select * into v_discount_row from public.app_discounts
      where upper(code)=upper(trim(p_discount_code)) for update;
    if not found or not v_discount_row.is_active
       or (v_discount_row.starts_at is not null and v_discount_row.starts_at > now())
       or (v_discount_row.expires_at is not null and v_discount_row.expires_at < now())
       or v_discount_row.usage_count >= coalesce(v_discount_row.usage_limit,2147483647)
       or v_subtotal < v_discount_row.minimum_subtotal then
      raise exception using errcode='22023', message='discount_unavailable';
    end if;
    if v_discount_row.discount_type='percentage' then
      v_discount := round(v_subtotal * v_discount_row.discount_value / 100,2);
    else
      v_discount := least(v_subtotal,v_discount_row.discount_value);
    end if;
    if v_discount_row.maximum_discount is not null then
      v_discount := least(v_discount,v_discount_row.maximum_discount);
    end if;
    v_discount := least(v_subtotal,v_discount);
    update public.app_discounts set usage_count=usage_count+1 where id=v_discount_row.id;
  end if;

  v_total := greatest(0,v_subtotal-v_discount+v_shipping);
  v_code := 'TRX-' || to_char(now() at time zone 'UTC','YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.app_orders(
    order_number,user_id,user_phone,items,shipping_address,payment,subtotal,discount,
    shipping_fee,total,currency,status,payment_status,notes,idempotency_key,
    idempotency_request_hash,discount_code,shipping_method_code
  )
  select v_code,p_user_id,u.phone,v_lines,coalesce(p_shipping_address,'{}'::jsonb),
    jsonb_build_object('method',p_payment_method),v_subtotal,v_discount,v_shipping,v_total,
    'MYR','pending','unpaid',p_notes,p_idempotency_key,p_request_hash,
    nullif(upper(trim(coalesce(p_discount_code,''))),''),v_shipping_row.code
  from public.app_users u where u.id=p_user_id and u.is_active=true
  returning * into v_order;
  if not found then raise exception using errcode='42501', message='user_inactive_or_missing'; end if;
  return jsonb_build_object('order',to_jsonb(v_order),'replayed',false);
end;
$$;

revoke all on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) to service_role;

     or p_payment_method is null or length(trim(p_payment_method)) not between 1 and 64
     or p_shipping_method is null or length(trim(p_shipping_method)) not between 1 and 80
     or (p_notes is not null and length(p_notes) > 2000)
     or p_shipping_address is null or jsonb_typeof(p_shipping_address) <> 'object' then
    raise exception using errcode='22023', message='invalid_checkout_identity_or_payload';
  end if;

  -- Revalidate and lock the exact Custom Session inside the checkout transaction.
  -- A concurrent logout/revocation waits for this transaction; no Supabase Auth is used.
  select s.* into v_session
  from public.app_sessions s
  join public.app_users u on u.id = s.user_id
  where s.id = p_session_id
    and s.user_id = p_user_id
    and s.revoked_at is null
    and s.expires_at > now()
    and u.is_active = true
  for share of s;
  if not found then
    raise exception using errcode='42501', message='session_invalid';
  end if;

  select * into v_user from public.app_users where id = p_user_id and is_active = true for share;
  if not found then
    raise exception using errcode='42501', message='user_inactive_or_missing';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_idempotency_key, 0));
  select * into v_existing from public.app_orders
    where user_id=p_user_id and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.idempotency_request_hash <> p_request_hash then
      raise exception using errcode='23505', message='idempotency_conflict';
    end if;
    return jsonb_build_object('order',to_jsonb(v_existing),'replayed',true);
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception using errcode='22023', message='invalid_items';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if (v_item->>'product_id') !~ '^[0-9]+$' or (v_item->>'quantity') !~ '^[0-9]+$' then
      raise exception using errcode='22023', message='invalid_item';
    end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty not between 1 and 99 then
      raise exception using errcode='22023', message='invalid_quantity';
    end if;
    select * into v_product from public.app_products where id=(v_item->>'product_id')::bigint for share;
    if not found or coalesce(v_product.availability,'in_stock') <> 'in_stock'
       or v_product.price is null or v_product.price < 0
       or coalesce(v_product.currency,'MYR') <> 'MYR' then
      raise exception using errcode='22023', message='product_unavailable_or_invalid';
    end if;
    v_unit := round(v_product.price,2);
    if v_product.sale_price is not null then
      begin
        v_sale_start := split_part(v_product.sale_price_effective_date,'/',1)::timestamptz;
        v_sale_end := split_part(v_product.sale_price_effective_date,'/',2)::timestamptz;
        if v_sale_start <= now() and now() <= v_sale_end and v_product.sale_price >= 0
           and v_product.sale_price <= v_product.price then
          v_unit := round(v_product.sale_price,2);
        end if;
      exception when others then
        -- Invalid sale period fails closed: use regular database price.
        v_unit := round(v_product.price,2);
      end;
    end if;
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product.id,'title',v_product.title,'image_link',v_product.image_link,
      'quantity',v_qty,'unit_price',v_unit,'line_total',round(v_unit*v_qty,2),'currency','MYR'
    ));
  end loop;

  select * into v_shipping_row from public.app_shipping_methods
   where code=p_shipping_method and is_active=true and currency='MYR' for share;
  if not found then raise exception using errcode='22023', message='shipping_method_unavailable'; end if;
  v_shipping := v_shipping_row.fee;

  if nullif(trim(coalesce(p_discount_code,'')),'') is not null then
    select * into v_discount_row from public.app_discounts
      where upper(code)=upper(trim(p_discount_code)) for update;
    if not found or not v_discount_row.is_active
       or (v_discount_row.starts_at is not null and v_discount_row.starts_at > now())
       or (v_discount_row.expires_at is not null and v_discount_row.expires_at < now())
       or v_discount_row.usage_count >= coalesce(v_discount_row.usage_limit,2147483647)
       or v_subtotal < v_discount_row.minimum_subtotal then
      raise exception using errcode='22023', message='discount_unavailable';
    end if;
    if v_discount_row.discount_type='percentage' then
      v_discount := round(v_subtotal * v_discount_row.discount_value / 100,2);
    else
      v_discount := least(v_subtotal,v_discount_row.discount_value);
    end if;
    if v_discount_row.maximum_discount is not null then
      v_discount := least(v_discount,v_discount_row.maximum_discount);
    end if;
    v_discount := least(v_subtotal,v_discount);
    update public.app_discounts set usage_count=usage_count+1 where id=v_discount_row.id;
  end if;

  v_total := greatest(0,v_subtotal-v_discount+v_shipping);
  v_code := 'TRX-' || to_char(now() at time zone 'UTC','YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.app_orders(
    order_number,user_id,user_phone,items,shipping_address,payment,subtotal,discount,
    shipping_fee,total,currency,status,payment_status,notes,idempotency_key,
    idempotency_request_hash,discount_code,shipping_method_code
  )
  select v_code,p_user_id,u.phone,v_lines,coalesce(p_shipping_address,'{}'::jsonb),
    jsonb_build_object('method',p_payment_method),v_subtotal,v_discount,v_shipping,v_total,
    'MYR','pending','unpaid',p_notes,p_idempotency_key,p_request_hash,
    nullif(upper(trim(coalesce(p_discount_code,''))),''),v_shipping_row.code
  from public.app_users u where u.id=p_user_id and u.is_active=true
  returning * into v_order;
  if not found then raise exception using errcode='42501', message='user_inactive_or_missing'; end if;
  return jsonb_build_object('order',to_jsonb(v_order),'replayed',false);
end;
$$;

revoke all on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) to service_role;
 then
      raise exception using errcode='22023', message='invalid_item';
    end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty not between 1 and 99 then
      raise exception using errcode='22023', message='invalid_quantity';
    end if;
    select * into v_product from public.app_products where id=(v_item->>'product_id')::bigint for share;
    if not found or coalesce(v_product.availability,'in_stock') <> 'in_stock'
       or v_product.price is null or v_product.price < 0
       or coalesce(v_product.currency,'MYR') <> 'MYR' then
      raise exception using errcode='22023', message='product_unavailable_or_invalid';
    end if;
    v_unit := round(v_product.price,2);
    if v_product.sale_price is not null then
      begin
        v_sale_start := split_part(v_product.sale_price_effective_date,'/',1)::timestamptz;
        v_sale_end := split_part(v_product.sale_price_effective_date,'/',2)::timestamptz;
        if v_sale_start <= now() and now() <= v_sale_end and v_product.sale_price >= 0
           and v_product.sale_price <= v_product.price then
          v_unit := round(v_product.sale_price,2);
        end if;
      exception when others then
        -- Invalid sale period fails closed: use regular database price.
        v_unit := round(v_product.price,2);
      end;
    end if;
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product.id,'title',v_product.title,'image_link',v_product.image_link,
      'quantity',v_qty,'unit_price',v_unit,'line_total',round(v_unit*v_qty,2),'currency','MYR'
    ));
  end loop;

  select * into v_shipping_row from public.app_shipping_methods
   where code=p_shipping_method and is_active=true and currency='MYR' for share;
  if not found then raise exception using errcode='22023', message='shipping_method_unavailable'; end if;
  v_shipping := v_shipping_row.fee;

  if nullif(trim(coalesce(p_discount_code,'')),'') is not null then
    select * into v_discount_row from public.app_discounts
      where upper(code)=upper(trim(p_discount_code)) for update;
    if not found or not v_discount_row.is_active
       or (v_discount_row.starts_at is not null and v_discount_row.starts_at > now())
       or (v_discount_row.expires_at is not null and v_discount_row.expires_at < now())
       or v_discount_row.usage_count >= coalesce(v_discount_row.usage_limit,2147483647)
       or v_subtotal < v_discount_row.minimum_subtotal then
      raise exception using errcode='22023', message='discount_unavailable';
    end if;
    if v_discount_row.discount_type='percentage' then
      v_discount := round(v_subtotal * v_discount_row.discount_value / 100,2);
    else
      v_discount := least(v_subtotal,v_discount_row.discount_value);
    end if;
    if v_discount_row.maximum_discount is not null then
      v_discount := least(v_discount,v_discount_row.maximum_discount);
    end if;
    v_discount := least(v_subtotal,v_discount);
    update public.app_discounts set usage_count=usage_count+1 where id=v_discount_row.id;
  end if;

  v_total := greatest(0,v_subtotal-v_discount+v_shipping);
  v_code := 'TRX-' || to_char(now() at time zone 'UTC','YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.app_orders(
    order_number,user_id,user_phone,items,shipping_address,payment,subtotal,discount,
    shipping_fee,total,currency,status,payment_status,notes,idempotency_key,
    idempotency_request_hash,discount_code,shipping_method_code
  )
  select v_code,p_user_id,u.phone,v_lines,coalesce(p_shipping_address,'{}'::jsonb),
    jsonb_build_object('method',p_payment_method),v_subtotal,v_discount,v_shipping,v_total,
    'MYR','pending','unpaid',p_notes,p_idempotency_key,p_request_hash,
    nullif(upper(trim(coalesce(p_discount_code,''))),''),v_shipping_row.code
  from public.app_users u where u.id=p_user_id and u.is_active=true
  returning * into v_order;
  if not found then raise exception using errcode='42501', message='user_inactive_or_missing'; end if;
  return jsonb_build_object('order',to_jsonb(v_order),'replayed',false);
end;
$$;

revoke all on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) to service_role;

     or p_payment_method is null or length(trim(p_payment_method)) not between 1 and 64
     or p_shipping_method is null or length(trim(p_shipping_method)) not between 1 and 80
     or (p_notes is not null and length(p_notes) > 2000)
     or p_shipping_address is null or jsonb_typeof(p_shipping_address) <> 'object' then
    raise exception using errcode='22023', message='invalid_checkout_identity_or_payload';
  end if;

  -- Revalidate and lock the exact Custom Session inside the checkout transaction.
  -- A concurrent logout/revocation waits for this transaction; no Supabase Auth is used.
  select s.* into v_session
  from public.app_sessions s
  join public.app_users u on u.id = s.user_id
  where s.id = p_session_id
    and s.user_id = p_user_id
    and s.revoked_at is null
    and s.expires_at > now()
    and u.is_active = true
  for share of s;
  if not found then
    raise exception using errcode='42501', message='session_invalid';
  end if;

  select * into v_user from public.app_users where id = p_user_id and is_active = true for share;
  if not found then
    raise exception using errcode='42501', message='user_inactive_or_missing';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_idempotency_key, 0));
  select * into v_existing from public.app_orders
    where user_id=p_user_id and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.idempotency_request_hash <> p_request_hash then
      raise exception using errcode='23505', message='idempotency_conflict';
    end if;
    return jsonb_build_object('order',to_jsonb(v_existing),'replayed',true);
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception using errcode='22023', message='invalid_items';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if (v_item->>'product_id') !~ '^[0-9]+$' or (v_item->>'quantity') !~ '^[0-9]+$' then
      raise exception using errcode='22023', message='invalid_item';
    end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty not between 1 and 99 then
      raise exception using errcode='22023', message='invalid_quantity';
    end if;
    select * into v_product from public.app_products where id=(v_item->>'product_id')::bigint for share;
    if not found or coalesce(v_product.availability,'in_stock') <> 'in_stock'
       or v_product.price is null or v_product.price < 0
       or coalesce(v_product.currency,'MYR') <> 'MYR' then
      raise exception using errcode='22023', message='product_unavailable_or_invalid';
    end if;
    v_unit := round(v_product.price,2);
    if v_product.sale_price is not null then
      begin
        v_sale_start := split_part(v_product.sale_price_effective_date,'/',1)::timestamptz;
        v_sale_end := split_part(v_product.sale_price_effective_date,'/',2)::timestamptz;
        if v_sale_start <= now() and now() <= v_sale_end and v_product.sale_price >= 0
           and v_product.sale_price <= v_product.price then
          v_unit := round(v_product.sale_price,2);
        end if;
      exception when others then
        -- Invalid sale period fails closed: use regular database price.
        v_unit := round(v_product.price,2);
      end;
    end if;
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id',v_product.id,'title',v_product.title,'image_link',v_product.image_link,
      'quantity',v_qty,'unit_price',v_unit,'line_total',round(v_unit*v_qty,2),'currency','MYR'
    ));
  end loop;

  select * into v_shipping_row from public.app_shipping_methods
   where code=p_shipping_method and is_active=true and currency='MYR' for share;
  if not found then raise exception using errcode='22023', message='shipping_method_unavailable'; end if;
  v_shipping := v_shipping_row.fee;

  if nullif(trim(coalesce(p_discount_code,'')),'') is not null then
    select * into v_discount_row from public.app_discounts
      where upper(code)=upper(trim(p_discount_code)) for update;
    if not found or not v_discount_row.is_active
       or (v_discount_row.starts_at is not null and v_discount_row.starts_at > now())
       or (v_discount_row.expires_at is not null and v_discount_row.expires_at < now())
       or v_discount_row.usage_count >= coalesce(v_discount_row.usage_limit,2147483647)
       or v_subtotal < v_discount_row.minimum_subtotal then
      raise exception using errcode='22023', message='discount_unavailable';
    end if;
    if v_discount_row.discount_type='percentage' then
      v_discount := round(v_subtotal * v_discount_row.discount_value / 100,2);
    else
      v_discount := least(v_subtotal,v_discount_row.discount_value);
    end if;
    if v_discount_row.maximum_discount is not null then
      v_discount := least(v_discount,v_discount_row.maximum_discount);
    end if;
    v_discount := least(v_subtotal,v_discount);
    update public.app_discounts set usage_count=usage_count+1 where id=v_discount_row.id;
  end if;

  v_total := greatest(0,v_subtotal-v_discount+v_shipping);
  v_code := 'TRX-' || to_char(now() at time zone 'UTC','YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.app_orders(
    order_number,user_id,user_phone,items,shipping_address,payment,subtotal,discount,
    shipping_fee,total,currency,status,payment_status,notes,idempotency_key,
    idempotency_request_hash,discount_code,shipping_method_code
  )
  select v_code,p_user_id,u.phone,v_lines,coalesce(p_shipping_address,'{}'::jsonb),
    jsonb_build_object('method',p_payment_method),v_subtotal,v_discount,v_shipping,v_total,
    'MYR','pending','unpaid',p_notes,p_idempotency_key,p_request_hash,
    nullif(upper(trim(coalesce(p_discount_code,''))),''),v_shipping_row.code
  from public.app_users u where u.id=p_user_id and u.is_active=true
  returning * into v_order;
  if not found then raise exception using errcode='42501', message='user_inactive_or_missing'; end if;
  return jsonb_build_object('order',to_jsonb(v_order),'replayed',false);
end;
$$;

revoke all on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.app_create_order_phase4(uuid,jsonb,jsonb,text,text,text,text,text,text) to service_role;
