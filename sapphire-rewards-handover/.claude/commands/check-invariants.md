---
description: Run the reference engine tests and the database invariant checks
---
1. Run `node --test reference/engine/engine.test.mjs` and report pass/fail counts.
2. Start a scratch Postgres (never production), apply `db/tests/stub-auth.sql` then `db/migrations/0001..0003`, then run `db/tests/invariants.sql`. Confirm every line marked "should FAIL" errors and the others succeed.
3. Summarise differences from the expected invariants in `docs/03-database-schema.md`.
