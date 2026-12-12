# 04 · Follow Up Boss (FUB) integration specification

Source: artifact → CRM Integration screen [A]. Machine-readable mapping: `reference/seed/fub-mapping.json`. **Phase 1: every FUB write waits for approval in the sync queue.**

## Principles [A]
- **FUB stays the contact and communication record.** The rewards ledger holds only points. No ledger entries, notes or financial details are sent to FUB.
- **Do not rebuild** the *Team Sapphire Family* 36-month client care program (email templates, consent and date fields, action plans, date automations). Rewards sits on top and adds only: member ID, tier, balance snapshot, and a few tags.
- **Referral stages live in the rewards system** (or a separate FUB Deals pipeline if wanted). Never overwrite a person's FUB lead stage.
- **Do not upgrade to Automations 2.0** without Mahesh's explicit permission (the applying-action-plans endpoint carries a deprecation notice).
- **"Existing" items must be verified in the live FUB account before connecting.** Custom-field API names in the prototype are *illustrative*: read the real names from `GET /v1/customFields` and store them in config.

## Field map
| Rewards | FUB | Direction | Status |
|---|---|---|---|
| Member email / phone | Person emails, phones | FUB → Rewards | Existing |
| FUB contact id | Person id | FUB → Rewards | Existing |
| Assigned team member | assignedTo | FUB → Rewards | Existing |
| Birthday | custom: Birthday | FUB → Rewards | Existing |
| Home anniversary | custom: Closing Anniversary | FUB → Rewards | Existing |
| Renewal date & status | Mortgage Renewal Date, Mortgage Renewal Status | FUB → Rewards | Existing |
| Consent by channel | Email Marketing Consent, SMS Consent, WhatsApp Consent | Both; **newest wins; Withdrawn always wins** | Existing |
| Preferred channel | Preferred Communication Channel | Both | Existing |
| Client category | Client Category | FUB → Rewards | Existing |
| Referral attribution | Referral Source, Referral Count | Rewards → FUB | Existing |
| Member ID | Rewards Member ID | Rewards → FUB | **Proposed** |
| Tier | Rewards Tier | Rewards → FUB | **Proposed** |
| Balance snapshot | Rewards Balance (read-only in FUB) | Rewards → FUB, nightly | **Proposed** |

Birthday is stored as `MM-DD` in rewards (no year).

## Tags
Existing: `TSF - Family Member` (care program), `TSF - Referral Made` (already triggers "TSF - Referral Thank You"), `TSF - Referral Advocate`, **`TSF - Stop All Contact`** (must suppress all rewards outreach).
Proposed: `Sapphire Rewards Member`, `Sapphire Rewards Gold`, `Sapphire Rewards Platinum`, `Sapphire Rewards Diamond`, `Referral Received`, `Referral Follow-Up`, `Rewards Redemption Pending`, `Rewards Expiration Reminder`.
**Tags must be merged with the person's existing tags, never replaced.**

## Outbound events (rewards → FUB)
| Event | FUB action |
|---|---|
| Member enrolled | add tag `Sapphire Rewards Member`; set Rewards Member ID |
| Referral received | add tag `Referral Received` on the **referrer's** record |
| Redemption pending | add tag `Rewards Redemption Pending` |
| Expiry notice | add tag `Rewards Expiration Reminder` (+ task/approved template) |
| Tier change (proposed) | add tier tag and set Rewards Tier (merge tags) |
| Nightly | Rewards Balance snapshot |

## Automations
- Reuse action plans: "Team Sapphire Family – 36 Month Client Care", "TSF - Referral Thank You", "TSF - Mortgage Renewal". Propose one new plan: **"Rewards Redemption Follow-Up"**.
- Call and WhatsApp reminders = FUB **tasks** a person completes by hand. **Nothing is auto-sent from a personal account.** SMS: action plans create tasks, not texts.
- Add email templates in the existing "TSF -" style: *Rewards welcome*, *Rewards balance statement*, *Rewards expiry notice*.
- Birthday, anniversary and renewal date triggers already exist in FUB – **do not build second copies**.

## Verified API capabilities (per the artifact) [A]
People read/write incl. custom fields prefixed `custom` ([docs](https://docs.followupboss.com/reference/people-post)); creating a person can request de-duplication (existing match returned unchanged); apply an action plan via `POST /actionPlansPeople` ([docs](https://docs.followupboss.com/reference/actionplanspeople-post)); webhooks cover people, tag, task and stage events – only the account owner can register them, two per event per system, signed with `FUB-Signature` ([docs](https://docs.followupboss.com/reference/webhooks-guide)); rate limit = sliding 10-second window, register the system for the higher limit ([docs](https://docs.followupboss.com/reference/rate-limiting)). **Re-verify against current FUB docs before coding.**

## Sync rules [A]
1. **Matching:** FUB id → email → phone. Two or more matches → a person decides (sync queue item "Needs review"); never auto-merge.
2. **One write queue** (`sync_outbox`) with an **idempotency key per event** so a retry never doubles a tag or plan.
3. **429:** wait for `Retry-After`. Other failures: retry with backoff, then **park and alert Diksha**.
4. **Webhooks:** answer within 10 seconds, process later; **verify the signature**; reconcile nightly.
5. **Suppression:** deleted people and `TSF - Stop All Contact` are suppressed, never re-created.
6. **Phase 1:** every write waits for human approval (`outbox` permission: Mahesh, Rakhee). Statuses: Held for approval → Approved → Sent | Failed (n attempts) | Rejected.
7. Server-side only: API key in server secrets, never in the browser or repo.

## Implementation plan [R]
1. Read-only sync first (people → member mirror fields + consent), two weeks without duplicates or lost consent changes (phase-4 done-when), **then** approved writes.
2. `src/lib/fub/client.ts` (typed fetch, auth, retry/backoff, X-System headers per FUB's "register your system" guidance), `matcher.ts` (unit-tested for 0/1/2+ matches), `outbox-worker.ts`, `webhook route`.
3. Config table for the real custom-field API names resolved from `GET /v1/customFields` at deploy time; fail loudly if a mapped field is missing.
4. Consent merge function with property tests: Withdrawn always wins; otherwise newest timestamp wins; every change recorded in `consent_events`.
5. Fake FUB server for tests (429, 5xx, duplicate webhook, bad signature).
