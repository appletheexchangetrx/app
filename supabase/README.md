# Supabase project assets

This directory is the repository home for Supabase CLI configuration and reviewed database migrations.

## Connected project

- Project: `appletheexchangetrx`
- Project ref: `axednjikcambzbkxyqpp`
- Region: `ap-southeast-1`
- Authoritative backend: the existing Supabase project.

## Existing product table: `public.app_products`

The table already exists in the connected project. It is RLS-enabled and currently contains 199 rows (observed during the repository setup audit on 2026-12-11).

| Column | PostgreSQL type | Notes |
| --- | --- | --- |
| `id` | `bigint` | Identity (BY DEFAULT), primary key |
| `item_group_id` | `text` | Product/variant grouping |
| `product_type` | `text` | Product category/type |
| `title` | `text` | Product title |
| `color` | `text` | Nullable |
| `image_link` | `text` | Product image URL |
| `size` | `text` | Nullable |
| `price` | `numeric` | Nullable |
| `description` | `text` | Nullable |
| `brand` | `text` | Nullable |
| `currency` | `varchar` | Nullable |
| `sale_price` | `numeric` | Nullable |
| `sale_price_effective_date` | `text` | Nullable |
| `availability` | `text` | Nullable |
| `condition` | `text` | Nullable |
| `link` | `text` | Nullable |
| `additional_image_links` | `text[]` | Nullable |
| `mpn` | `text` | Nullable |
| `gtin` | `text` | Nullable |
| `google_product_category` | `text` | Nullable |
| `created_at` | `timestamptz` | Nullable; default `now()` |
| `updated_at` | `timestamptz` | Nullable; default `now()` |
| `last_synced_at` | `timestamptz` | Nullable |
| `custom_label_0` | `text` | Nullable |
| `custom_number_0` | `integer` | Nullable |
| `custom_data` | `json` | Nullable |

## Migration and change policy

- Keep migrations in `supabase/migrations/` and commit each reviewed schema change with its corresponding migration.
- Generate migration files with the Supabase CLI; do not invent migration timestamps or reconstruct a baseline from an incomplete schema listing.
- The live `public.app_products` table is an existing resource, not a request to create or replace it.
- Do not apply migrations, alter tables, policies, grants, triggers, functions, or production data as part of repository scaffolding.
- Before adding a migration, compare it against the live schema and the application API contract. Obtain separate approval before any remote database change or production deployment.
- Never commit access tokens, service-role keys, database passwords, or other secrets.

This initial directory addition is documentation-only. No database schema or Supabase project configuration is changed.
