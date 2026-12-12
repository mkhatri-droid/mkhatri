# CLAUDE.md – Sapphire Rewards & Referral Intelligence (production build)

You are building the **production** version of the approved "Sapphire Rewards" prototype for **Team Sapphire | Sapphire Real Estate Inc., Brokerage** (Mahesh Khatri, Broker of Record + Mortgage Agent Level 2; Rakhee Khatri; Diksha; Ali). The planning is finished. **Do not repeat the planning process and do not change an approved decision.** This file is your master instruction set. Read it fully, then the docs in the order below.

## 0. Read order
1. `docs/00-decisions.md` – what is approved **[A]**, assumed **[P]**, recommended **[R]**, or open **[Q]**.
2. `docs/01-business-rules.md` + `reference/engine/engine.mjs` (+ `engine.test.mjs`, `intelligence.mjs`) – executable spec.
3. `docs/02-architecture.md`, `docs/03-database-schema.md`, `db/migrations/*.sql`.
4. `docs/06-roles-permissions.md`, `docs/07-compliance.md`, `docs/08-security.md`.
5. `docs/04-follow-up-boss-integration.md`, `docs/05-ui-ux-spec.md` (+ `reference/artifact/styles.css`).
6. `docs/09-roadmap.md`, `docs/10-testing-acceptance.md`, `docs/11-deployment.md`.
7. `reference/artifact/ARTIFACT_SOURCE.md` – how the original prototype relates to this package (and its limits).

## 1. Source-of-truth hierarchy
1. Mahesh's written instructions in the current session.
2. Items labelled **[A]** in `docs/00-decisions.md`.
3. `reference/engine/engine.mjs` behaviour and error messages (tests encode them).
4. The migrations (DB invariants).
5. Other docs. **[P]** items: implement but keep configurable and never present as settled. **[R]** items: follow unless Mahesh objects. **[Q]**: never decide silently – implement the safe default listed, make it a config value, and raise it in your PR/summary.

If two sources conflict, stop and report the conflict; do not pick quietly.

## 2. Non-negotiables (violating any is a defect)
1. **100 points = $1** (configurable setting, default 100). Dollar values are an *internal estimate*, never an accounting figure.
2. Points redeem for **goods, experiences, travel**. **No cash to unregistered referrers.** Points are never cash.
3. **Never award points for reviews, ratings or testimonials.**
4. **Referral/transaction rewards stay disabled** until the matching compliance record (CR-01 real estate, CR-02 mortgage, CR-13 transaction milestones) is **Approved** with a named professional + date. Never flip a compliance status yourself, never seed one as Approved, never bypass a gate.
5. **The ledger is append-only, per-member wallet, never negative.** No UPDATE/DELETE. Corrections are new entries. Enforced in Postgres, not just in app code.
6. **The app never sends** email/SMS/WhatsApp or places calls. Campaigns are planning/drafts. Outbound communication happens in Follow Up Boss by a person or an approved action plan. UI must never imply something was sent when it was only recorded/queued.
7. **Expiry:** default 24 months (Q1 pending; setting 12–60), held unless a notice was recorded 30–60 days before; Mahesh alone can run expiry and reinstate.
8. **Consent first:** a referred person's details are stored only with consent; no stage progress past "Consent verification" without verification; marketing only to Express/Implied consent on that channel; Withdrawn always wins; "TSF - Stop All Contact" suppresses everything.
9. **Follow Up Boss stays the contact/communication record.** Never rebuild the Team Sapphire Family program; reuse its action plans/templates/automations; never overwrite a person's FUB stage; **merge tags, never replace**; no ledger/notes/financials to FUB; **do not upgrade to Automations 2.0** without Mahesh's explicit permission; Phase 1: every FUB write waits for human approval.
10. **No demo/fictional data in production** (members, ledger, redemptions). The prototype's "Demonstration" banner, localStorage persistence, role switcher, "reset demo data" and fixed `SEED_TODAY` must not exist in production.
11. **Rewards must be `Approved` to be redeemable**; sample rewards/campaigns/tier benefits are placeholders (Draft/Illustrative).
12. **No legal conclusions.** Compliance content is "research notes, not legal advice". Don't write or publish member-facing terms/privacy/disclosures except as clearly-marked drafts for lawyer review. Keep brokerage/licence disclosure text in configuration (Q5).
13. **Server-side authorization always.** Role from `profiles` via the verified session; RLS on; service-role key never in the browser; secrets never in the repo.

## 3. Stack and commands
- Next.js (App Router) + TypeScript on Vercel; Supabase Postgres + Auth (email OTP members, MFA staff); Playwright + Vitest; migrations in `supabase/migrations` (copy of `db/migrations`).
- Reference engine tests (no deps): `node --test reference/engine/engine.test.mjs` – must pass before and after porting.
- DB migration check: apply 0001→0003 to a scratch Postgres with `db/tests/stub-auth.sql`, then run `db/tests/invariants.sql` (see `db/tests/README.md`). Do this after **any** schema change; add a test for each new invariant.
- Never run destructive SQL, resets or seed scripts against production. Never commit `.env*`.

## 4. How to work
- Start by scaffolding per `docs/09-roadmap.md` Milestone 0, then proceed milestone by milestone; each milestone ends with tests green and a short written summary (what was built, what is still [Q]/[P], anything that contradicted a doc).
- Port, don't reinvent: convert `engine.mjs`/`intelligence.mjs` to typed modules with the **same error messages** and tests. Every server action = permission check → input validation → rules → one DB transaction (ledger/audit/outbox together).
- Smallest viable change; no speculative features. Anything not in the docs and not obviously required → ask Mahesh (list it as [Q]).
- Label new decisions you must make as **[R]** in `docs/00-decisions.md` in the same PR. Never relabel [P]/[R] as [A].
- UI: follow `docs/05-ui-ux-spec.md` and the tokens in `reference/artifact/styles.css` (ink #1A1A1A, gold #C5A059, gold text #7D5F22, bg #F5F4F1; Fraunces + Hanken Grotesk); plain calm copy; WCAG 2.2 AA; mobile-first portal.
- Use fictional data only in local/staging. Don't put the client's real names/emails into prompts, logs, issue trackers or third-party services.
- Git: work on a feature branch; small commits; never force-push shared branches; don't open PRs unless asked.

## 5. Known gaps in this handover (be aware)
- The prototype's original single-file HTML (minified React bundle) is **not** in this package; the CSS, rules engine, seed data and specs were transcribed. See `reference/artifact/ARTIFACT_SOURCE.md` for how to export the original and compare behaviour.
- The 12 sample rewards' suppliers, earning values, tier thresholds and benefits are illustrative. FUB custom-field API names are illustrative – resolve from `GET /v1/customFields`.
- Nothing has been legally reviewed. The 18 Dec 2026 Ontario consultation deadline (Q1) is time-sensitive.
- The DB layer is validated on PostgreSQL 16 with a stub `auth` schema, **not yet on a real Supabase project**; run the checks there first.

## 6. When unsure
Prefer the safer option: leave a rule disabled, queue instead of send, ask instead of assume, fail closed on permissions and consent.
