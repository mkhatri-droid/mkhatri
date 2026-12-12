# Database invariant checks

`invariants.sql` is a manual smoke script (run with `psql -d <db> -f db/tests/invariants.sql` on a **scratch** database after applying migrations 0001-0003 and a stub `auth` schema; see `stub-auth.sql`). Lines marked `should FAIL` must raise an error. Convert to pgTAP/CI tests in the real project (docs/10-testing-acceptance.md).
