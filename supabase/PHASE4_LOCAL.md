# Phase 4 — app-orders local implementation

This branch contains a reconstructed Phase 4 implementation for review and local validation. It does not deploy to the linked Supabase project.

## Business rules

- Currency: MYR.
- Prices are resolved inside the database from `app_products`; client monetary fields are ignored.
- Sale price applies only when `sale_price_effective_date` contains a valid Meta-style `start/end` ISO-8601 interval and current time is inside the interval. Invalid periods fail closed to regular price.
- Discounts support percentage and fixed amounts, minimum subtotal, optional maximum discount, active window and usage limit.
- Shipping is a fixed fee selected by active shipping method.
- Initial order status is `pending`; payment status is `unpaid`.
- Checkout is serialized per user/idempotency key and coupon usage is updated in the same transaction as order insertion.
- Authentication remains Custom Session via SHA-256 token hash in `app_sessions`. No Supabase Auth is introduced.

## Local validation

Requirements: Docker, Supabase CLI, Deno. CI injects `supabase/tests/fixtures/phase4_production_baseline.sql` as a temporary local migration before reset; it is never deployed.

```sh
supabase start
cp supabase/tests/fixtures/phase4_production_baseline.sql supabase/migrations/202612090001_local_baseline.sql
supabase db reset --local
supabase test db --local
deno test --allow-env supabase/functions/tests/app-orders-domain-test.ts
deno check supabase/functions/app-orders/index.ts
# Serve app-orders in a separate terminal, then run the HTTP suite:
supabase functions serve app-orders --no-verify-jwt --env-file supabase/.env.test
deno test --allow-env --allow-net supabase/functions/tests/app-orders-http-test.ts
supabase stop --no-backup
```

## API

### GET /functions/v1/app-orders

Requires `Authorization: Bearer <custom-session-token>`. Returns the current user's newest 100 orders; optional `?order_number=...` filter.

### POST /functions/v1/app-orders

Requires Custom Session and an `Idempotency-Key` header (8–128 chars).

```json
{
  "items": [{ "product_id": 910001, "quantity": 1 }],
  "shipping_address": {},
  "payment_method": "bank_transfer",
  "shipping_method": "local-flat",
  "discount_code": "LOCAL10",
  "notes": null
}
```

Do not send or trust client-supplied prices, subtotal, discount, shipping fee, total, currency, order status or payment status. The SQL RPC computes those values from database records.

## Scope and safety

- This is a review branch, not a production migration approval.
- No remote Supabase migration, SQL execution, function deployment, or secret change is part of this work.
- Existing `app-users` and `app_sessions` are not modified.
- Before production approval, verify the frontend payment JSON contract and the exact sale-period format in product data.
- CI uses an isolated Supabase Local Stack; no project reference or production secrets are configured.


## Revision status
See [PR #6 P1/P2 revision package](../docs/reviews/PR-6-P1-P2-REVISION-PACKAGE.md). Production baseline parity is represented by a test-only fixture; HTTP integration and concurrency suites are added and remain unverified until CI passes.
