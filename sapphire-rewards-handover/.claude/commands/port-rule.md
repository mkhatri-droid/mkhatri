---
description: Port one engine action into production server code
argument-hint: <ACTION_NAME e.g. REDEEM>
---
Port `actions.$ARGUMENTS` from `reference/engine/engine.mjs` into `src/lib/rules` and a server action: same permission key, same validation order, same error messages; one DB transaction writing ledger + audit (+ outbox if the engine queues one). Port its scenarios from `engine.test.mjs`, add a permission-table test and a DB-level test if it touches the ledger. Report any behaviour you could not match.
