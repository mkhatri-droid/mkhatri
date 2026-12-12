# 10 · Testing and acceptance criteria

Source: the artifact lists "Automated tests for ledger rules and permissions, a staging copy with fictional data, pilot before launch" [A]. Detail below is [R] unless stated.

## Test layers
1. **Rules unit tests** – port `reference/engine/engine.test.mjs` (15 scenarios) to Vitest against `src/lib/rules`. Covered: ledger balance & negative-balance rejection; award validation (reference required, max, duplicate, monthly/annual limits); pending/approve/decline; compliance gating & cascade; tiers (engagement vs months; referral points don't count); expiry (24-month clock, notice window 30–60 days, held vs due, partial/full reinstatement, reinstatement restarts clock); redemption reserve/restore/state machine/permissions; rate change 60-day rule; referral consent/disclosure gates; permissions matrix; intelligence segments, no-consent => no suggestions, campaign audience consent logic. **Add** property tests: ledger never negative under random sequences; reversal then re-award; idempotent retry.
2. **Database tests** (pgTAP or `db/tests/invariants.sql` converted): ledger UPDATE/DELETE blocked; overdraw blocked; before/after correct under concurrent inserts (two parallel transactions on one member); duplicate award blocked then allowed after reversal; gated rule cannot be enabled; compliance downgrade switches rule off; review/testimonial rule refused; audit_log append-only; one open redemption per member+reward; duplicate member email/phone refused.
3. **RLS tests** with two member JWTs + each staff role: member A cannot read B's members/ledger/referrals/redemptions; marketing sees no PII; management sees compliance; admin cannot see compliance; anon sees nothing; **no role can write** via the client API.
4. **Permission tests** – table-driven: each server action × each role → allowed/denied exactly per `06-roles-permissions.md`. Member can cancel only own `Requested` redemption.
5. **FUB integration tests** against a fake server: match 0/1/2+; duplicate webhook; bad signature; 429 with Retry-After; 5xx backoff → park + alert; tag merge never replaces; Stop-All-Contact/deleted suppression; consent conflict (Withdrawn wins; newest wins); idempotency key prevents double tag.
6. **Security tests** – CSV formula injection (`=cmd`, `+1`, `@x`, `-2+3`, plain `-5` stays numeric); IDOR attempts on every `[id]` route; rate-limit behaviour; CSP/headers; dependency audit; secret scan.
7. **E2E (Playwright, fictional data)** – staff flows (register member → award → approve → redeem → approve → fulfil), expiry notice → expiry run → reinstate, referral consent → stages, campaign draft → approve; member flows (login OTP, see own wallet, redeem, cancel, introduce someone, change preferences).
8. **Accessibility** – axe on every screen; keyboard-only run of the main flows; focus order in modals (Escape closes; focus returns); contrast of gold text (use `#7D5F22`); reduced motion; screen-reader names for charts/progress. Target WCAG 2.2 AA.
9. **Responsive/mobile** – portal on 360–430px phones, admin down to 780px/1100px breakpoints; table collapse labelling.
10. **Backup/restore** – restore the latest backup to a scratch project and verify ledger sums match (quarterly, also before pilot).

## Acceptance criteria (by phase; mirrors the roadmap "Done when")
**Phase 2:** all rules tests, DB invariant tests, RLS tests and permission tests pass against the real database; ledger balances reconcile; an empty production ledger; Mahesh accepts ledger and permission tests (gate).
**Phase 3:** a member can see **only** their own records (verified with two real accounts); redeem/cancel/introduce/preferences work; tested on phones; terms/privacy are the approved text; privacy & security review signed.
**Phase 4:** two weeks of sync with **no duplicates and no lost consent changes**; every write approved in the queue during phase 1 of the integration; reconciliation job clean.
**Phase 5 (pilot):** 10–20 consenting past clients; a redemption delivered end to end; no unresolved complaints or exceptions; Compliance Exceptions report empty or each item explained.
**Phase 6:** agreed and tracked targets (engagement, introductions, cost); monthly reports; quarterly review calendar.

## Definition of done for any change [R]
Tests added/updated and green; no rule change without an update to `docs/01-business-rules.md`/`engine` tests; migrations are forward-only and reviewed; error messages unchanged unless the doc is updated; a11y check passed; no new PII in logs; any new decision labelled [P]/[R]/[Q] in `docs/00-decisions.md`.

## Ported scenario checklist (must stay green)
Ledger & negative balance · award validation · duplicate guard · limits · approval/decline · adjust/reverse (Super Admin only) · compliance gate & cascade · tier calculation · expiry notice window (2025-12-30 too late → held; 2025-12-04 = 42 days → OK) · partial/full reinstatement · reinstatement restarts expiry · redemption reserve/decline/cancel restore · redemption state machine · rate-change 60 days · referral consent/disclosure · permissions · intelligence & campaign audience.
