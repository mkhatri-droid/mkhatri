# 11 · Production deployment instructions

Staged rollout [A]: **staging → internal only → pilot → staged invitations; each step needs a written go from Mahesh.** Hosting [A]: Vercel (app) + Supabase (Postgres/Auth). Subdomain such as `rewards.teamsapphire.ca` (confirm DNS owner).

## 0. Preconditions
- Compliance gate for the stage reached (docs/07). Q1 (expiry period) decided and terms text lawyer-approved before any member sees terms.
- Existing Supabase/Vercel projects audited and reused if they fit (artifact guidance); check plan limits. Vercel free plan excludes commercial use → Pro. Choose the Supabase region with privacy in mind (Canada if available) and record it.

## 1. Environments
| Env | Supabase | Vercel | Data |
|---|---|---|---|
| local | Supabase CLI | `next dev` | fictional |
| staging | separate project | preview/staging domain | fictional only |
| production | separate project | production domain | real, starts empty |
Never point staging at production data or the production FUB account (use FUB sandbox/test account or a read-only key + queue approval).

## 2. Database
1. Create the Supabase project; enable PITR/daily backups; enforce SSL.
2. Apply migrations in order: `supabase db push` with `db/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_seed_config.sql` (copy into `supabase/migrations/` with timestamp prefixes).
3. Verify: run `db/tests/invariants.sql` equivalent on **staging** (never production); `supabase db lint`; confirm RLS enabled on all `public` tables; `get_advisors` security check clean.
4. Create the first Super Admin: create auth user, insert `profiles` row (`role='super_admin'`), enroll MFA. Create Rakhee/Diksha/Ali profiles likewise.
5. Production ledger starts **empty**. No demo data, no opening balances (Q7).

## 3. Application (Vercel)
Environment variables (names; values via Vercel secrets, per environment):
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable), `SUPABASE_SERVICE_ROLE_KEY` (server only), `FUB_API_KEY`, `FUB_SYSTEM_NAME`, `FUB_SYSTEM_KEY`, `FUB_WEBHOOK_SECRET`, `APP_ORIGIN`, `CRON_SECRET`, `PROGRAM_TIMEZONE=America/Toronto`, brokerage/footer config (Q5), contact details config.
- Deploy `main` → production via protected branch + required CI (tests, lint, type-check, secret scan, axe). Preview deployments for PRs.
- Domain: add `rewards.teamsapphire.ca` in Vercel; DNS CNAME at the DNS owner; HTTPS only; HSTS.
- Supabase Auth settings: site URL = the production origin; redirect allow-list exact; OTP expiry short; email templates branded; rate limits on; SMTP via a verified sending domain (SPF/DKIM/DMARC) [CASL: transactional sign-in emails only].
- Scheduled jobs: daily expiry sweep + notices due + FUB reconcile; outbox worker every minute. Protect with `CRON_SECRET`; idempotent so reruns are safe; failures alert Diksha/Mahesh.

## 4. FUB (phase 4)
Register the system with FUB; account owner registers webhooks → `https://<origin>/api/fub/webhook`; verify field/tag names (`GET /v1/customFields`); create the proposed fields/tags/templates/action plan listed in docs/04; start read-only; enable writes only after Mahesh approves the field map and first write; keep "approval required" on for all writes in phase 1.

## 5. Release stages
1. **Staging:** all test layers green, fictional data, accessibility + mobile pass.
2. **Internal only:** Mahesh/Rakhee/Diksha/Ali with real staff accounts and test members clearly marked (add an `is_test` column in a new migration if wanted); no clients invited. Written go.
3. **Pilot:** 10–20 consenting past clients; Compliance Exceptions empty or explained; one full reward cycle incl. real fulfilment. Written go/no-go.
4. **Staged invitations:** batches; monitor complaints, opt-outs, sync errors; monthly reports.

## 6. Observability & operations
Error tracking (no PII), uptime check for portal + webhook, DB metrics/alerts, job-failure alerts, weekly review of sync queue + audit anomalies, **monthly reconciliation** of outstanding points, monthly dependency updates, quarterly compliance/reward review and **quarterly backup restore test**.

## 7. Rollback & incident
- App: Vercel instant rollback to previous deployment. Migrations are forward-only: ship a compensating migration; never edit applied migrations.
- Data: PITR/backup restore to a scratch project first; never "fix" the ledger by editing rows (it is append-only) – post correcting entries.
- FUB: pause the outbox worker (feature flag) to stop writes; parked items remain reviewable.
- Incident: freeze redemptions + expiry run (settings flag), preserve logs, assess privacy breach reporting (PIPEDA), notify Mahesh.

## 8. Go-live checklist
- [ ] Q1 decided; terms/privacy/disclosure text approved in writing (CR-05, CR-06, CR-09)
- [ ] CR-07 consent flow approved; CR-08 outreach templates reviewed
- [ ] Referral/transaction rules still disabled unless their CR is Approved in production register
- [ ] MFA enforced for all staff; RLS tests pass on production schema; no service key in client bundle
- [ ] Backups on, restore test done; monitoring/alerts live
- [ ] FUB field map approved; approval queue on
- [ ] Mobile/a11y signed off; pilot written go recorded
