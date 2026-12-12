# 00 · Decisions, assumptions and open questions

Provenance labels used across this package:

- **[A] Approved** – stated as an approved decision by the source artifact (Implementation Roadmap → Decisions). These are *design* decisions, not confirmation that they are legally compliant.
- **[P] Prototype assumption** – a working assumption the prototype made. Implement it, make it configurable, and do not present it to users as settled.
- **[R] Recommended by this handover** – added when writing the package (security, schema hardening, tests). Needs Mahesh's sign-off; do not treat as approved.
- **[Q] Open question** – undecided. Build so either answer is a config change.

Source: artifact "Sapphire Rewards", slug `91094f2a-c8d1-49f2-a429-d21f9e7f0ad4`, version `1797097905-120b`. The artifact itself notes: *"No earlier written rewards specification was found, so this list comes from your brief."*

## Approved business decisions [A]

| # | Decision |
|---|---|
| D1 | 100 points = $1 in redemption value. |
| D2 | Points are redeemed for goods, experiences and travel. |
| D3 | No direct cash rewards to unregistered referrers. |
| D4 | Each member has an individual points wallet. |
| D5 | Every points movement is recorded in a ledger. |
| D6 | Points lapse after 24 months of inactivity (but see Q1). |
| D7 | Mahesh can reinstate expired points. |
| D8 | Referral-related rewards need legal and regulatory approval first. |
| D9 | Unredeemed points may carry an internal dollar value for accounting. |

Also approved by the brief and hard-coded as invariants: points are **never** given for reviews, ratings or testimonials; the program sits on top of the existing Follow Up Boss "Team Sapphire Family" build and must not rebuild it; campaigns are plan/draft only (the system never sends messages).

## Prototype assumptions [P]

| # | Assumption | Where implemented |
|---|---|---|
| A1 | Tier thresholds (engagement points / months): 0/0, 2,000/3, 3,500/9, 5,500/18, 8,000/24. Illustrative. | `tiers` table, `DEFAULT_TIERS` |
| A2 | Expiry is **held** unless a notice was recorded 30–60 days (inclusive) before the expiry date. | `settings.require_notice`, `noticeOk` |
| A3 | Earning, redeeming and reinstatement count as activity. Event attendance and portal sign-in do not unless switched on. | `settings.qualifying` |
| A4 | Points are reserved at redemption request and restored if declined or cancelled. | `REDEEM`, `RED_STATUS` |
| A5 | Rewards are priced at retail value, no markup. | seed |
| A6 | A rate change that lowers what a point is worth needs ≥ 60 days' notice. | `RATE_PROPOSE` |
| A7 | Referral stages live in the rewards system, **not** in the Follow Up Boss person stage. | FUB spec |
| A8 | Rakhee may approve points, redemptions, campaigns but not adjustments, reinstatements, settings or compliance. | role matrix |
| A9 | Diksha submits points and processes redemptions but cannot approve. | role matrix |

## Open questions for Mahesh [Q]

| # | Question | Default until answered |
|---|---|---|
| Q1 | **24 or 36 months?** Ontario's 2 Dec 2026 consultation proposes a 36-month minimum with notice 30–60 days before expiry. These are proposals, not law. **Comments close 18 Dec 2026 – time-sensitive.** Moving to 36 now avoids changing published terms later. | `expiryMonths = 24` (setting allows 12–60) |
| Q2 | Drop real estate referral rewards from the design entirely? Research suggests points to unregistered referrers are likely not permitted (TRESA s.30). | PR-07/PR-09 stay disabled, gated on CR-01 |
| Q3 | Will Affinity Mortgages allow a mortgage "simple referral" reward? Needs principal-broker approval, written disclosure, legal advice on whether points count. | PR-08/PR-10 disabled, gated on CR-02 |
| Q4 | What approval privileges should Rakhee have? | A8 |
| Q5 | Is "Affinity Mortgages, FSRA #13093" still the correct brokerage disclosure? Appears in portal footer and mortgage templates. | Keep in a config value, not hard-coded |
| Q6 | Yearly rewards budget and per-member ceiling? Needed before earning values are final. (1,000 points costs $10 at D1.) | none – no ceiling enforced |
| Q7 | Opening balances for past clients at launch? "Gratuitous points have their own rules; ask the lawyer." | no opening balances; adjustments need a reason |
| Q8 | Which suppliers fulfil rewards, on what terms? All catalogue items are placeholders. | all rewards seeded as Draft |
| Q9 | How are the liability and reward costs booked? For the accountant (CR-12). | internal estimate only |

## Provenance of numbers

Earning values (500/750/1,000/…), limits, the 22 sample rewards and 12 sample campaigns are **sample/illustrative** data from the prototype. They are seeded as configuration but rewards and campaigns start `Draft`, and nothing in them is approved. No demo members or demo ledger entries are carried into production.
