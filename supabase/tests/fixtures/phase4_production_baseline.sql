-- Test-only TRX baseline snapshot for Phase 4 Local Stack validation.
-- CI copies this file into supabase/migrations immediately before db reset.
-- It is deliberately stored outside migrations and must never be deployed.

create extension if not exists pgcrypto with schema extensions;

create table public.app_users (
 id uuid primary key default gen_random_uuid(),
 phone text not null unique,
 full_name text not null,
 email text,
 password_hash text,
 avatar_url text,
 is_active boolean not null default true,
 preferences jsonb not null default '{}'::jsonb,
 metadata jsonb not null default '{}'::jsonb,
 user_addresses jsonb not null default '[]'::jsonb,
 user_wishlist jsonb not null default '[]'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 role text not null default 'user'
);

create table public.app_sessions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.app_users(id) on delete cascade,
 token_hash text not null unique,
 expires_at timestamptz not null,
 revoked_at timestamptz,
 created_at timestamptz not null default now(),
 last_used_at timestamptz
);

create table public.app_products (
 id bigint primary key,
 item_group_id text not null,
 title text not null,
 brand text default 'Apple',
 availability text default 'in_stock',
 condition text default 'new',
 link text,
 google_product_category text,
 product_type text,
 created_at timestamptz default now(),
 updated_at timestamptz default now(),
 rich_text_description text,
 custom_label_0 text,
 sale_price_effective_date text,
 custom_label_1 text,
 custom_label_2 text,
 color text,
 size text,
 price numeric,
 currency varchar(3),
 sale_price numeric,
 image_link text not null default '',
 additional_image_link jsonb,
 additional_image_links text[],
 quantity_to_sell_on_facebook integer,
 description text,
 mpn text,
 gtin text,
 last_synced_at timestamptz,
 custom_number_0 integer,
 custom_data json
);

create table public.app_orders (
 id uuid primary key default gen_random_uuid(),
 order_number text unique,
 user_id uuid references public.app_users(id) on delete set null,
 user_phone text,
 items jsonb not null default '[]'::jsonb,
 shipping_address jsonb not null default '{}'::jsonb,
 payment jsonb not null default '{}'::jsonb,
 tracking jsonb not null default '[]'::jsonb,
 subtotal numeric,
 total numeric,
 status text not null default 'pending',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 discount numeric not null default 0,
 shipping_fee numeric not null default 0,
 currency varchar(3) not null default 'MYR',
 payment_status text not null default 'unpaid',
 notes text
);

alter table public.app_users enable row level security;
alter table public.app_sessions enable row level security;
alter table public.app_products enable row level security;
alter table public.app_orders enable row level security;
