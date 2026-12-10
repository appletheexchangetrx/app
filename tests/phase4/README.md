# Phase 4 app-orders CI tests

This directory documents the CI boundary for checkout Phase 4.

## Execution boundary

- GitHub Actions runs Supabase Local Stack on an ephemeral GitHub-hosted runner.
- The workflow does not link a Supabase project, read repository secrets, or run remote migrations/deployments.
- The workflow only applies migrations found in this repository to the runner's local database.
- Test fixtures must be synthetic. Never put customer, payment-provider, or production session data in this repository.
- The workflow is deliberately gated: until the Phase 4 function, domain tests, and migration are present, it reports **waiting for implementation** and does not start a database.

## Required implementation inputs

The workflow expects these files from the separately prepared Phase 4 implementation:

- `supabase/functions/app-orders/index.ts`
- `supabase/functions/app-orders/domain.ts`
- `supabase/functions/tests/app-orders-domain-test.ts`
- A migration matching `supabase/migrations/*phase4*app_orders*.sql`

It also runs pgTAP tests under `supabase/tests/`.

## Test coverage

The database contract test in `supabase/tests/phase4_app_orders_contract.test.sql` checks that the Phase 4 migration created the order idempotency columns, discount and shipping tables, and the service-role-only order RPC.

The Deno test command runs the pure domain tests. Custom Session HTTP/integration tests must be added alongside the implementation before treating Phase 4 as fully validated. CI success on this scaffolding alone is not evidence that checkout is production-ready.

## Run locally

After installing Docker, Deno, and Supabase CLI:

```bash
supabase init
supabase start
supabase db reset
supabase test db
deno test --allow-env --allow-net supabase/functions/tests/app-orders-domain-test.ts
supabase stop --no-backup
```
