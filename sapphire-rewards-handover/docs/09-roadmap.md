# 09 · Development roadmap

Six phases, each with an approval gate. **Nothing moves to clients before compliance approval.** (Source: artifact Implementation Roadmap [A]; phase 1 is the "Next" step.) Build effort estimate in the artifact: **80–120 hours for phases 2–4**.

| Phase | Tasks | Owners | Depends on | Approval gate | Deliverables | Done when |
|---|---|---|---|---|---|---|
| **1. Program design & compliance** | Settle expiry period (Q1); lawyer review of terms and referral rules; accountant view on liability and tax; approve tiers, rewards and budget | Mahesh (decisions), lawyer, accountant, Affinity Mortgages principal broker | none | Written approvals recorded in the Compliance Centre | Program terms, privacy notice, approval register, reward budget | Every rule planned for launch has a named approval or is left disabled |
| **2. Internal rewards administration** | Build DB and ledger; sign-in and roles; member, points, redemption and audit screens | Mahesh (build), Diksha (testing) | Phase 1 business rules | Mahesh accepts ledger and permission tests | Secure admin app with empty production ledger | All acceptance tests pass against the real database |
| **3. Client portal** | Member sign-in; wallet, catalogue, statement, introductions, preferences; mobile testing | Mahesh (build), Ali (content), Rakhee (client experience) | Phase 2; approved terms & privacy notice | Privacy and security review | Portal on a teamsapphire.ca subdomain | A member can see only their own records; tested on phones |
| **4. Follow Up Boss integration** | Verify fields/tags; register system; read sync first, then approved writes; webhooks; error queue | Mahesh (build), Diksha (data checks) | Phase 2; FUB account-owner access | Mahesh approves the field map and first write | Sync service with audit log and retry queue | Two weeks of sync with no duplicates or lost consent changes |
| **5. Pilot** | Invite a small group of consenting past clients; run one reward cycle; collect feedback | Rakhee & Diksha (clients), Mahesh (approvals) | Phases 1–4; compliance approval | Written go/no-go from Mahesh | 10–20 pilot members and a findings note | Redemption delivered end to end; no unresolved complaints or exceptions |
| **6. Launch & optimization** | Staged invitations; monthly reports; quarterly compliance and reward review | Whole team | Successful pilot | Quarterly review by Mahesh | Launch campaign, dashboard routine, review calendar | Targets for engagement, introductions and cost agreed and tracked |

## Engineering work breakdown (for Claude Code) [R]
**Milestone 0 – Foundations (week 0):** repo scaffold (Next.js+TS, lint, test runner, CI), Supabase local stack, apply migrations 0001–0003, generate types, port `engine.mjs` + `intelligence.mjs` to `src/lib/rules` with the existing tests passing (Vitest), design tokens/CSS from `reference/artifact/styles.css`.
**Milestone 1 – Phase 2 core:** auth + MFA + `profiles`; permission guard; server actions for members, ledger actions (submit/approve/decline/adjust/reverse), redemption flow, rules/rewards/tiers/settings/compliance screens; audit log writes; DB invariant tests; RLS tests.
**Milestone 2 – Phase 2 completion:** expiry (notices, run, reinstate), referral management + pipeline board, Points Management tabs, dashboard, reports + CSV, campaigns (draft/approve), referral intelligence.
**Milestone 3 – Phase 3 portal:** member OTP login, all portal tabs, mobile/a11y pass, terms/privacy pages from approved text, preference changes → consent events.
**Milestone 4 – Phase 4 FUB:** field resolution, read sync, matcher, outbox with approval queue, webhooks, nightly reconcile, balance/tier snapshot.
**Milestone 5 – Hardening & pilot readiness:** security review items, backups + restore test, monitoring, staging soak, pilot runbook.

## Gating rules for Claude Code
- Do not begin a phase's *client-visible* release until the previous phase's approval gate is recorded by Mahesh.
- Referral/transaction reward rules remain disabled in every environment until the matching compliance record is Approved in that environment's register.
- Open questions (Q1–Q9) must not be silently answered in code; surface them in the PR description.
