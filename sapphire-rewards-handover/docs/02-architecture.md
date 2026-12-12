# 02 · Technical architecture

Source: the artifact's own "Production architecture" tab [A], with implementation detail [R] added here.

## Stack [A]
| Layer | Choice |
|---|---|
| App | **Next.js (App Router, TypeScript)** on the existing **Vercel** account; one codebase serving the **admin area** and the **member portal** |
| Database | **Postgres in Supabase**. Insert-only ledger, unique award key, DB check against negative balance. Check existing Supabase projects/limits first and reuse before creating anything new |
| Auth | **Supabase Auth**: email one-time link/OTP for members; **MFA for staff**; Row-Level Security so a member reads only their own rows |
| Portal host | Subdomain such as `rewards.teamsapphire.ca` (confirm with whoever controls DNS) |
| Follow Up Boss | Server-side sync only; API key in server secrets; signed webhooks; write queue with retries; nightly reconciliation |
| Scheduler | Daily job: expiry checks, 90/60/30-day notices due, FUB reconcile. (Vercel Cron or Supabase pg_cron – [R] pg_cron/Edge Function so the job sits next to the data) |
| Backups | Daily DB backups, **quarterly restore test**, monthly ledger export stored separately |
| Audit | Every write records who/when/before/after; append-only; retained ≥ 6 years |

## Principles [R]
1. **The database is the source of truth and the last line of defence.** Money-like invariants (append-only ledger, no negative balance, compliance gates, one open redemption, award idempotency) are enforced by Postgres constraints/triggers (see `db/migrations`), then mirrored in app code for good error messages.
2. **All writes go through server code** (Route Handlers / Server Actions using the Supabase *service role* or `SECURITY DEFINER` RPCs). The browser client has **read-only** RLS access (migrations grant `select` only). No write policies exist.
3. **One rules module.** Port `reference/engine/engine.mjs` into `src/lib/rules/` as pure TypeScript functions with the same tests; server actions call it for validation, then persist via one transaction per action (ledger entry + audit row + outbox row together).
4. **Server-side actor identity.** Role comes from `profiles` via the JWT subject, never from a client-supplied value (the prototype's role switch is **not** security).
5. **No demo data in production.** Seed only configuration (migration 0003). Members/ledger start empty.
6. **Time:** store dates in `America/Toronto` business-date terms; "today" = Toronto date. The prototype's `SEED_TODAY` floor must not exist in production.

## Suggested repository layout
```
/ (Next.js app)
  src/app/(admin)/…        15 admin screens  (see docs/05-ui-ux.md)
  src/app/(portal)/…       member portal
  src/app/api/fub/webhook  FUB webhook receiver (verify FUB-Signature, enqueue, 200 < 10s)
  src/lib/rules/           ported engine + intelligence + tests
  src/lib/db/              typed queries (generated types from Supabase)
  src/lib/fub/             FUB client, matcher, outbox worker
  src/lib/auth/            role/permission guards (mirror role_permissions table)
  supabase/migrations/     copy of db/migrations/*.sql
  supabase/functions/      daily-expiry, outbox-worker, fub-reconcile
  tests/                   unit (rules), db (invariants, RLS), e2e (Playwright), a11y
```

## Server operations to implement (Postgres functions / server actions)
Each maps 1:1 to an action in `engine.mjs` and runs in a single transaction that also writes `audit_log` and, where noted, `sync_outbox`:
`member_save*, log_activity, submit_award, approve_award, decline_award, adjust, reverse, record_notice*, run_expiry, reinstate, referral_save*, referral_update, referral_award, redeem*, redemption_status, redemption_note, rule_save, rule_toggle, reward_save, tier_save, campaign_save, campaign_status, compliance_save, settings_save, rate_propose, rate_approve, recommendation_update, member_prefs`. (`*` = queues a FUB outbox event.) Validate permission server-side with `app.has_perm()`.

## Data flows
- **Admin action →** server action → rules validation → DB transaction (ledger/audit/outbox) → UI revalidate.
- **Outbox worker** (every minute + on demand): pick `Held for approval`→`Approved` rows, call FUB with idempotency key, back off, park + alert on failure.
- **FUB webhook →** verify signature → store in `fub_webhook_events` → ack → async processor updates member mirror fields (consent, renewal date, assigned, birthday) with "newest wins; Withdrawn always wins".
- **Daily job:** (1) expiry sweep per `noticeOk`; (2) compute notices due at 90/60/30 and create FUB tasks/tags (not sends); (3) nightly reconcile + balance/tier snapshot to FUB.

## Environments
`local` (Supabase CLI, fictional data) → `staging` (separate Supabase project + Vercel preview, fictional data) → `production`. See `docs/11-deployment.md`.

## Cost planning figures (from the artifact; verify before budgeting) [A]
Supabase paid plan US$0 if it fits an existing project else ≈US$25/mo · Vercel Pro ≈US$20/user/mo if not already paid (free plan excludes commercial use) · Follow Up Boss existing · legal & accounting review C$2,000–6,000 one-time (assumption until quoted) · build effort 80–120 hours for phases 2–4 · rewards themselves $10 per 1,000 points redeemed + supplier/delivery fees.
