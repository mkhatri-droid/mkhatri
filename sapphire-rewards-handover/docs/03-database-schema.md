# 03 · Database schema

Files (`db/migrations/`, plain SQL for Postgres 15+/Supabase). **Validated** against a real PostgreSQL 16 with a stub `auth` schema: all three migrations apply cleanly and the invariants below were exercised (ledger UPDATE/DELETE blocked; overdraw rejected; before/after computed; gated rule enable rejected; approval without reviewer rejected; revoking CR-01 switches its rule off; review/testimonial rule names rejected; RLS: member sees only own rows, marketing sees no members/ledger, super admin sees all, anon sees nothing).

| File | Purpose |
|---|---|
| `0001_schema.sql` | Types, sequences, tables, triggers/guards |
| `0002_rls.sql` | `app.*` helper functions, role→permission rows, RLS policies, grants |
| `0003_seed_config.sql` | Configuration only: 14 compliance records, 11 rules, 5 tiers, 22 rewards (Draft), 12 campaigns (Draft). **No members or ledger rows.** Regenerate the compliance block with `node db/gen-compliance-seed.mjs` |

## Tables (summary)
`settings` (singleton: points_per_dollar, expiry_months, require_notice, qualifying flags, rate change) · `members` (unique lower(email) and phone_last10 where not anonymized; consent per channel; `anonymized_at`) · `profiles` (auth user → role, member_id; role=member ⇔ member_id set) · `role_permissions` · `consent_events` [R] · `member_log` · `expiry_notices` · `compliance_records` + `compliance_history` [R] · `earning_rules` · `tiers` · `rewards` · `referrals` + `referral_history` · `redemptions` + `redemption_history` · **`ledger_entries`** · `member_balances` (view) · `campaigns` · `sync_outbox` (unique `idempotency_key`) · `fub_webhook_events` · `recommendation_state` · **`audit_log`**.

## Invariants enforced in the database
| Invariant | Mechanism |
|---|---|
| Ledger append-only | `app.forbid_mutation()` triggers on UPDATE/DELETE of `ledger_entries` and `audit_log` |
| No negative balance; before/after computed | `app.ledger_guard()` BEFORE INSERT with a per-member advisory lock; pending entries don't count; adjustments must be non-zero |
| Duplicate award | `app.award_dedupe()` trigger: same `award_key` rejected while an earlier earned/pending entry is not reversed/declined (a plain unique index cannot see later reversals) |
| Retry safety | `ledger_entries.idempotency_key` unique [R] |
| One open redemption per member+reward | partial unique index |
| One open referral per person+category | partial unique indexes on email/phone |
| Consent before progressing | `referrals` check: stage past "Consent verification" requires `consent_verified` |
| No points for reviews/ratings/testimonials | `earning_rules` check on `name‖category` (eligibility text excluded, since it may say "pending legal review") |
| Compliance gating | `app.rule_gate_guard()` blocks enabling a rule whose gates aren't Approved/Approved with conditions; `app.compliance_cascade()` switches dependent rules off when a record is downgraded; approval needs a named reviewer and date; conditional approval needs conditions |
| Tier monotonic | `app.tier_guard()` |
| Role/member linkage | `profiles` check |

## To build on top of the schema [R]
1. **RPC functions** for each action in `docs/02-architecture.md` (`SECURITY DEFINER`, `set search_path`, check `app.has_perm`, write `audit_log`). Business-rule validation that is awkward in SQL (limits, notice window, 60-day rate rule, state machines) may live in server code, but any rule that protects the ledger must also have a DB guard.
2. **Anonymisation procedure** for deletion requests: null/scrub PII on `members` and related rows, set `anonymized_at`, keep ledger rows (record-retention duty), log in `audit_log`.
3. **Derived `award_key`** `member_id|rule_id|lower(reference)` is set by the award function.
4. **Points rate**: seed rewards store `points = value × 100` as a literal; derive from `settings.points_per_dollar` when a rate change takes effect (rewards need a re-price step).
5. Generate TypeScript types: `supabase gen types typescript`.
6. Add pgTAP or script tests (see `docs/10-testing-acceptance.md`) so the invariant list above stays enforced in CI.

## Known deviations from the prototype (all deliberate) [R]
- Only `Approved` rewards are redeemable (prototype also allowed `Illustrative`).
- Rewards and campaigns seed as `Draft`.
- Added: `consent_events`, `compliance_history`, `idempotency_key`, `audit_log` before/after/ip/request_id.
- Marketing role gets **no** access to member PII or ledger via RLS (prototype let Ali open limited reports).
