# 01 · Business rules (executable spec: `reference/engine/engine.mjs`)

`reference/engine/engine.mjs` is the **authoritative executable specification**. The production system must reproduce its behaviour server-side and pass the ported scenarios in `reference/engine/engine.test.mjs` (15 tests). Error messages below are the prototype's wording and should be kept. Labels: see `00-decisions.md`.

## 1. Ledger [A: D4, D5]

- One append-only ledger; **nothing is ever updated or deleted**. Corrections are new entries (`reversal`, `adjustment`, `reinstated`).
- Entry types: `earned, pending, approved, redeemed, expired, reinstated, adjustment, reversal`.
- `pending` is positive but does **not** count toward the balance until approved. Every other entry counts.
- Balance = sum of non-pending entries. **A posting that would take a balance below zero is rejected** ("This would take the balance below zero (N points available)."). Enforced in the database (`app.ledger_guard`), not just the app.
- Each entry stores `before_balance`/`after_balance` (computed by trigger under a per-member advisory lock), actor, rule, source, description, links (`ref_entry_id`, `expired_entry_id`, `redemption_id`, `referral_id`), and an `expiry_info` string.
- Display status (`statusOf`): pending → Awaiting approval/Approved/Declined; redeemed → the redemption's status; reversed → Reversed; expired → Posted/Partly reinstated/Reinstated.
- Wallet summary (`walletSummary`): available, pending, lifetime earned (earn + approved + positive adjustments, minus reversed), redeemed, expired, reinstated, reserved (open redemptions), engagement.

## 2. Earning rules [A for structure; values are P/sample]

Rule fields: id `PR-nn`, kind (`activity|referral`), line (`real-estate|mortgage` for referrals), name, points, category (`Membership, Profile, Education, Community, Campaign, Referral, Mortgage, Transaction`), eligibility, verification, requires_approval, max_points, monthly_limit, annual_limit (0 = none), effective_from/to, expiry_rule, enabled, gates (compliance record ids).

Seed (sample): PR-01 Joining 500 · PR-02 Optional homeowner profile 750 · PR-03 Educational event 1,000 (2/mo, 8/yr) · PR-04 Community event 750 (2/mo, 6/yr) · PR-05 Learning module 250 (4/mo, 12/yr) · PR-06 Approved loyalty campaign 500 (max 1,000) · PR-07..PR-11 referral/transaction rules, **disabled and gated** (CR-01, CR-02, CR-13).

**Hard rules**
- Points can never be awarded for reviews, ratings or testimonials (name/category check, DB constraint + app) – CR-14 "Not permitted".
- A rule is **live** only if enabled AND all its gates are `Approved`/`Approved with conditions` AND today is within effective dates (`ruleLive`, `ruleBlockReason`). New Referral/Transaction/Mortgage-category rules are born disabled and gated (Mortgage → CR-02, else CR-01).
- Changing a compliance record to a non-cleared status **switches off** every enabled rule that depends on it (cascade; DB trigger `compliance_cascade`).
- Compliance is re-checked **at approval time**, not just at submission.

**Awarding an activity (`SUBMIT`)** validates: rule is live; a non-blank *reference* (event name/date/record) is given; points is a whole number > 0 and ≤ rule max; idempotency key `memberId|ruleId|lower(reference)` is not already used by a live (non-reversed/declined) entry ("Duplicate: …"); monthly limit (same calendar month) and annual limit (rolling 365 days) are not exceeded. Referral rules cannot be awarded here ("Referral points are awarded only from a referral record."). If the rule requires approval the entry is `pending`, else `earned`. Awarding sets the member's `last_engagement`.

**Approval** (`APPROVE`/`DECLINE`): only a still-undecided pending entry; approve posts an `approved` entry referencing it; decline requires a reason and posts a zero-point `reversal` referencing it.

**Adjustment / reversal** (Super Admin only): adjustment is a whole non-zero number with a reason; reversal applies only to earned/approved/adjustment/reinstated entries not already reversed and posts the negative. To undo a redemption use cancel; to undo an expiry use reinstate.

## 3. Tiers [P: A1]

- Tier = highest tier where **engagement points** ≥ threshold AND whole months of membership (`floor(days/30.4)`) ≥ threshold.
- Engagement categories: Membership, Profile, Education, Community, Campaign. **Referral, Mortgage and Transaction points never count** toward tiers.
- Progress % = min(points ratio, months ratio) toward the next tier. Tier thresholds must be monotonic (a tier cannot need fewer points than the tier below or more than the tier above). Tier benefits carry an approval status (`Illustrative`/`Approved`); portal shows "Benefits are illustrative until approved."

## 4. Expiry [A: D6, D7; P: A2, A3; Q1]

- Clock starts at the member's last *qualifying* activity (default: earn/approved, redeem, reinstate; optionally event log, portal sign-in) or the join date. `expires_on = addMonths(last, expiryMonths)` (day clamped to month end). `expiryMonths` must be 12–60.
- A balance is **due** when balance > 0 and expiry date ≤ today.
- Expiry only runs if notice conditions hold: with `requireNotice` on, a notice must have been recorded **30 to 60 days (inclusive) before** the expiry date. Otherwise the balance is *held* ("The points stay usable"). The run fails with a clear message if nothing is due or everything due is held.
- Recording a notice (`NOTICE`): needs balance > 0, expiry still in the future, not already recorded today; queues FUB tag "Rewards Expiration Reminder". Recording a notice does not itself send anything.
- Expiry run is Super Admin only and posts a negative `expired` entry for the whole balance.
- **Reinstatement** (Super Admin): against a specific expired entry; amount 1..remaining; reason required; partial allowed; reinstated points restart the clock (reinstatement is qualifying activity). Status Partly reinstated / Reinstated.
- Reminder cadence: 90/60/30 days before expiry (daily job). Sample wording: "Hi %contact_first_name%, your Sapphire Rewards points are due to lapse in N days because there has been no recent activity. Earning or redeeming any points before then keeps them. Questions? Call or text 416-464-6568." Drafts only until approved and CASL-reviewed (CM-11 is `Pending approval`).
- **Deadline:** Ontario consultation comments close **18 Dec 2026** (Q1). The dashboard shows a red alert until that date.

## 5. Redemptions [A: D2; P: A4]

- Only rewards that are `Approved` may be redeemed in production **[R]** (the prototype also accepted `Illustrative`; do not carry that over). Reward must be available with stock > 0.
- One open (`Requested`/`Approved`) request per member+reward. Insufficient points: "Not enough points: X needed, Y available."
- On request: stock −1, a `redeemed` ledger entry is posted immediately (points **reserved**), tracking id `RD-nnnn`, FUB tag "Rewards Redemption Pending" queued.
- State machine: `Requested → Approved | Declined | Cancelled`; `Approved → Fulfilled | Cancelled`; Fulfilled/Declined/Cancelled are terminal. Decline requires a reason. Declined/Cancelled post an offsetting `reversal` (points restored) and restore stock.
- Permissions: approve/decline → `redemption.approve`; fulfil/cancel/notes → `redemption.process`; a member may cancel only their **own** request while `Requested`.
- Notes and escalation to management (`RED_NOTE`). Fulfilment confirmation text includes the tracking number; nothing is sent automatically.
- Retail value tracked per redemption for cost reporting (D9, internal estimate only).

## 6. Points ↔ dollars [A: D1, D9; P: A6]

- Rate default 100 points = $1. Dollar values are an **internal estimate, not an accounting figure**.
- Rate change: propose (Super Admin; rate > 0; reason; effective date not in the past; ≠ current). If the change **lowers point value** (more points per $1) the effective date must be ≥ 60 days away. Needs a second step "Approve" to take effect (`rateAt`).

## 7. Referrals [A: D3, D8]

- 10 stages: Referral received → Consent verification → Initial contact → Qualified opportunity → Consultation scheduled → Active client → Transaction in progress → Completed → Long-term nurture → Closed or declined.
- Categories: real estate (Residential buyer/seller, Move-up buyer, First-time homebuyer, Real estate investor, Commercial real estate) and mortgage (purchase, refinance, renewal, second mortgage, commercial financing).
- Creation requires: referring member, category, **consent confirmation** ("The referred person has given permission to be contacted" – without it details cannot be stored), name, a valid email or ≥10-digit phone; no open duplicate of the same category (same email or phone). A member (portal) may only submit as themselves.
- **Cannot move past "Consent verification" until consent is verified** (except to Closed or declined). Completed sets outcome "Transaction completed"; Closed sets "Closed without transaction".
- Mortgage referrals need the **written referrer disclosure** recorded (O. Reg. 407/07) before any reward.
- Reward (`REF_AWARD`): only if a live rule exists for the line (so: only after CR-01 / CR-02 approval), consent verified, disclosure (mortgage), not already awarded; goes through approval like any award. `referralRewardState`: Awarded / Eligible, awaiting approval / Not permitted / Disabled: compliance not approved.
- Portal wording: if no referral rule is live, say "Introductions do not currently earn points or payment of any kind." Never imply a reward before approval.
- Referral stages stay in the rewards system; the FUB person stage is never overwritten [P: A7]. Referral → FUB: "Referral received" tag on the **referrer's** record.
- `value` on a referral is *potential* pipeline value (sample), never revenue.

## 8. Referral Intelligence [A: no hidden score; no sensitive characteristics]

Implemented in `reference/engine/intelligence.mjs`: 12 segments (Past buyers, Past sellers, Mortgage clients, Upcoming mortgage renewals ≤180 days, Move-up prospects, Potential investors, Long-term homeowners ≥7 yrs since purchase, Highly engaged ≥5 log activities in 12 months, Inactive members >365 days, Previous referrers, Community ambassadors ≥2 referrals or ≥8 events, Clients requiring follow-up >120 days since personal contact) with the reason shown for each; and recommended actions (renewal info, birthday call, anniversary call, reconnect, market update, property value update, event invite, educational article) with priority 1–3. Suggestions appear **only for members with Express/Implied consent on at least one channel**, show the permitted channels, and can be marked Open/Done/Dismissed (dismissal needs a reason). Suggestions are for a person to act on; the system never contacts anyone.

## 9. Campaigns [A: planning only]

- 12 seeded campaigns (CM-01..CM-12; all start Draft in production). Audiences: All members; Joined last 90 days; Birthday next 30 days; Home anniversary next 30 days; Renewal within 180 days; Points expiring within 90 days; Highly engaged; Long-term homeowners; Inactive.
- Audience = segment ∩ consent for the campaign's channel (`campaignAudience`): Express always; Implied only when the campaign's consent requirement is not an "Express <channel> consent". UI shows "N of M may be contacted" and the excluded count. Production must also exclude anonymized members, "TSF - Stop All Contact", and Withdrawn consent.
- Workflow: Draft → Pending approval (campaign.edit) → Approved (campaign.approve). **Any edit returns the campaign to Draft.** Message template uses `%contact_first_name%`; sender block: Team Sapphire · Sapphire Real Estate Inc., Brokerage · 7885 Tranmere Dr, Unit 1, Mississauga L5W 0B7; electronic messages need a working unsubscribe. Metrics shown are sample; real metrics come from FUB later.
- **The application never sends email/SMS/WhatsApp or places calls.** Sending happens in Follow Up Boss by a person or an approved action plan.

## 10. Members

- Required: name, valid email, ≥10-digit phone; duplicate check on lower(email) or last-10 phone digits ("Possible duplicate: …"). Birthday stored as `MM-DD` only (data minimisation). Consent per channel (email, sms, whatsapp, phone) ∈ None/Express/Implied/Withdrawn, set to None on CSV import (max 100 rows, formula-injection-safe). Assigned to Mahesh Khatri / Rakhee Khatri / Diksha. Enrolment queues FUB tag "Sapphire Rewards Member".
- Timeline logging (Call, WhatsApp, Meeting, Event, Email, Portal sign-in, Learning): Call/WhatsApp/Meeting update `last_contact`; all update `last_engagement`.
- "Active" = engagement within 365 days.
- Member self-service: only own profile, points, introductions, redemptions, communication preferences.

## 11. Reports and dashboard

14 reports (all CSV-exportable with the formula-injection guard): Monthly membership growth; Referral performance; Referral conversion (stage reached); Program engagement; Points issued and redeemed; Outstanding points valuation (internal estimate); Expiration and reinstatement; Redemption costs (fulfilled vs committed, at retail); Reward popularity; Campaign performance; Team member activity; Membership tier distribution; Compliance exceptions; Program return on investment. Date ranges: 30/90/180/365 days, all time. Marketing (Ali) sees only: Campaign performance, Program engagement, Reward popularity.

**ROI rule:** ROI cannot be calculated until actual revenue is recorded; pipeline value is never presented as revenue; the "scenario calculator" shows the user's own assumptions (default cost $1,200) and is labelled "your assumptions, not results".

Dashboard "Needs attention": Ontario deadline (until 18 Dec 2026), expiry setting < 36 months, pending approvals, redemption requests, members expiring ≤60 days with no notice, balances past expiry, referral follow-ups due.

## 12. System settings (Super Admin only)

Rate (propose/approve), expiry months (12–60), require-notice toggle, qualifying-activity toggles, backup export/import (prototype only – production uses real backups; no "reset demo data").
