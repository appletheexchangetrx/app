# app-orders Phase 7

This directory contains the proposed, source-controlled implementation for the existing
Supabase Edge Function `app-orders`. It is intentionally not deployed by this change.

## API contract

### Create order

`POST /functions/v1/app-orders`

Requires the existing custom-session bearer token.

```json
{
  "idempotency_key": "123e4567-e89b-42d3-a456-426614174000",
  "items": [
    { "product_id": 101, "quantity": 2 }
  ],
  "shipping_address": {
    "full_name": "Phase 7 Test",
    "phone": "+60123456789",
    "address_line1": "1 Test Street",
    "city": "Kuala Lumpur",
    "state": "Wilayah Persekutuan",
    "postcode": "50000",
    "country": "Malaysia"
  },
  "notes": "PHASE7-TEST-<unique-id>"
}
```

The client must send product IDs and quantities only. Product descriptions, prices,
line totals, subtotal, discount, shipping fee, total, currency, status, and payment
status are derived or fixed by the server. Sale pricing follows the catalog sale
price when no effective-date range is supplied, or while the supplied range is active.

The existing schema has no inventory quantity field and no trusted shipping-rate or
discount rules. This implementation therefore checks `availability = in_stock`,
sets shipping fee and discount to zero, and does not claim to reserve stock or charge
payment. Those policies need separate product/business requirements.

The UUID idempotency key maps to the existing unique `app_orders.order_number`
column (`TRX-<UUID>`), avoiding a schema migration. Reusing the key from the same
user returns the original order; using it from another user returns HTTP 409.

### Read orders

- `GET /functions/v1/app-orders` returns only the authenticated user's latest 100 orders.
- `GET /functions/v1/app-orders?id=<order-uuid>` returns one order only when it belongs
  to the authenticated user.
- Existing `order_number` filtering remains supported.

## Tests

Run from this directory with Deno:

```sh
deno test --allow-net validation_test.ts
```

No database migration, schema change, deployment, or real payment is part of this PR.
