# PR #6 — P1/P2 revision package

Status: implementation revision staged on the PR branch; local/CI verification is required before merge.
Scope: Phase 4 `app-orders` only. No production database, Edge Function, secret, or Supabase Auth changes.

## Implemented in this revision

### P1
- Production migration no longer bootstraps or redefines existing `app_users`, `app_sessions`, `app_products`, or `app_orders` tables.
- CI injects a test-only production baseline fixture outside the migrations directory before `supabase db reset`; this fixture is not deployable.
- SQL RPC requires a non-empty bounded idempotency key and a lowercase SHA-256 request hash.
- Idempotency replay compares hashes with `IS DISTINCT FROM`, preventing NULL from bypassing conflict detection.
- SQL rejects NULL/non-array items and malformed item objects/identifiers/quantities.
- SQL revalidates the exact Custom Session inside the same checkout transaction, checks expiry/revocation/user activity, and locks the session row against concurrent logout.
- HTTP handler maps malformed JSON to 400, uses an explicit order projection, and avoids returning raw database errors to clients.
- Unit/SQL tests cover invalid hashes, NULL items, revoked session at RPC boundary, item bounds and canonicalization.

### P2
- Discount schema constrains minimum subtotal, maximum discount and percentage ceiling.
- Shipping address is required to be a bounded JSON object and canonicalized with stable key ordering.
- Payment/shipping method lengths and notes length are bounded.
- Local PostgreSQL major version is aligned to production major version 17.

## P1 verification added in this revision
- HTTP tests invoke the locally served Edge Function with real Custom Session rows.
- Coverage includes malformed, expired and revoked sessions; malformed JSON; GET account isolation; POST ownership; concurrent identical idempotency requests; and competing requests for the final coupon usage.
- CI starts the Edge Function against the isolated Local Stack and runs the HTTP integration suite.
- pgTAP asserts baseline table identities/types and additive checkout columns.

## Remaining blockers (must not be marked complete)
1. **Execute and inspect CI:** verify test-only baseline, SQL tests, HTTP tests and concurrency checks all pass.
2. **Frontend contract:** confirm payment JSON and shipping-address shape against the actual frontend caller before merging.

## Required local verification

```sh
deno test --allow-env supabase/functions/tests/app-orders-domain-test.ts
supabase start
supabase db reset --local
supabase test db --local
deno check supabase/functions/app-orders/index.ts
supabase stop --no-backup
```

CI must be green after the revision. A green local bootstrap run alone is not proof of production schema parity.

## Safety gate
- Do not deploy Edge Functions.
- Do not run production migrations or SQL writes.
- Do not merge PR #6 until all remaining blockers are resolved and reviewed.
