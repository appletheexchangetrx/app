# PR #6 — P1/P2 revision package

Status: implementation revision staged on the PR branch; local/CI verification is required before merge.
Scope: Phase 4 `app-orders` only. No production database, Edge Function, secret, or Supabase Auth changes.

## Implemented in this revision

### P1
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

## Remaining blockers (must not be marked complete)
1. **Production-schema parity:** current migration still contains local bootstrap `CREATE TABLE IF NOT EXISTS` definitions for existing app tables. Before merge, replace this with a test-only baseline fixture and a strictly additive production migration, then run the migration against a schema snapshot matching production.
2. **HTTP integration:** add/execute Edge Function HTTP tests for valid, expired, revoked, malformed and cross-account sessions; verify GET isolation and POST ownership.
3. **Concurrency:** run two simultaneous requests with the same idempotency key and two requests competing for the last coupon usage. Assert one order/one coupon increment.
4. **Frontend contract:** confirm the final payment JSON and shipping-address shape against the actual frontend caller before merging.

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
