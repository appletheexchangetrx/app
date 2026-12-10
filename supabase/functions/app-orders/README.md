# app-orders Phase 7

This directory contains the proposed, source-controlled implementation for the existing
Supabase Edge Function `app-orders`. It is intentionally not deployed by this change.

## API contract

### Create order

`POST /functions/v1/app-orders`

Requires the existing custom-session bearer token.

```json
{
  "order_number": "TRX-PHASE7-UNIQUE-REQUEST-ID",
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

The request shape remains compatible with the existing `app-orders` POST API.
The client should provide product IDs and quantities. Existing cart item shapes are
accepted through `product_id`, `productId`, `id`, or nested `product.id`.
Product descriptions, prices, line totals, subtotal, discount, shipping fee, total,
currency, status, and payment status are derived or fixed by the server.

The existing optional `order_number` field is used as the idempotency key when supplied.
A request without it receives a server-generated unique order number. Reusing the same
order number from the same user returns the original order; using it from another user
returns HTTP 409. This uses the existing unique column and requires no schema migration.

Sale pricing follows the catalog sale price when no effective-date range is supplied,
or while the supplied range is active.

The existing schema has no inventory quantity field and no trusted shipping-rate or
discount rules. This implementation therefore checks `availability = in_stock`,
sets shipping fee and discount to zero, and does not claim to reserve stock or charge
payment. Those policies need separate product/business requirements.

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
