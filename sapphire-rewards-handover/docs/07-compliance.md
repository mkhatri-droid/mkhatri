# 07 · Compliance requirements

> **These are the prototype's research notes, not legal advice. No record has been reviewed by a lawyer, accountant, RECO, FSRA or a privacy/CASL advisor.** Claude Code must not mark any record Approved, soften a restriction, or publish member-facing terms on its own. Only a named professional's written approval, recorded by Mahesh in the Compliance Centre, clears a gate.

## How compliance is built into the system
1. **Compliance register** (`compliance_records`, seeded from `reference/seed/compliance.json`): 14 records (below). Status ∈ Not reviewed · Under review · Approved with conditions · Approved · Not permitted. Approval requires a **named reviewing professional** and **approval date**; "Approved with conditions" requires the conditions text. Every change is kept in `compliance_history` [R].
2. **Gating:** each earning rule lists `gates` (record ids). A rule is live only when all gates are Approved/Approved with conditions. PR-07 & PR-09 → CR-01; PR-08 & PR-10 → CR-02; PR-11 → CR-13. Downgrading a record switches dependent rules off. Approval of pending points re-checks the gate.
3. **General loyalty/education earning (PR-01..PR-06) is not gated** by a specific record in the prototype, but the Compliance Exceptions report flags live ungated rules as "Needs CR-06 before launch". **Do not open to real members until CR-05, CR-06, CR-09 are cleared.** [A: roadmap phase-1 gate "Every rule planned for launch has a named approval or is left disabled"]
4. **Hard stops:** no cash to unregistered referrers (CR-03); no points for reviews/ratings/testimonials (CR-14); referral/transaction rewards stay disabled until CR-01/CR-02/CR-13 are approved in writing.
5. **Banner discipline:** the Compliance Centre always shows the "research notes, not legal advice" notice.

## Time-sensitive item
**Ontario rewards-points consultation (released 2 Dec 2026): proposes points may lapse for inactivity only after 36 months, with notice 30–60 days before. Comments close 18 Dec 2026.** These are proposals, not law. Approved rule is 24 months (Q1). Do not publish terms with a 24-month period before legal advice (CR-05 restriction). Make `expiryMonths` a config value and keep the notice requirement on by default.

## Register (seed)
| ID | Category / line | Activity | Status | Required approval | Restriction (verbatim) |
|---|---|---|---|---|---|
| CR-01 | Real estate referral incentives / Real estate | Points, gift cards or travel for a real estate referral | Not reviewed | RECO-experienced lawyer and Broker of Record | Keep disabled. Assume not permitted for unregistered referrers until a lawyer says otherwise in writing. |
| CR-02 | Mortgage referral incentives / Mortgage | Points for a mortgage "simple referral" | Not reviewed | Affinity Mortgages principal broker and lawyer | Disabled. Would need written referrer disclosure captured before each referral. |
| CR-03 | Unregistered referrers / Both | Direct cash to unregistered referrers | Not permitted | Mahesh Khatri | No direct cash rewards to unregistered referrers. |
| CR-04 | Licensed professionals / Real estate | Referral fees to registered brokerages and agents | Not reviewed | Broker of Record | Keep separate from the client points wallet. |
| CR-05 | Consumer rewards / Both | Points expiry after 24 months of inactivity | Under review | Consumer protection lawyer | Do not publish terms with a 24-month period before legal advice. |
| CR-06 | Consumer rewards / Both | Points for joining, profile, education and community activities | Not reviewed | Consumer protection lawyer | Simulation only until terms are approved. |
| CR-07 | Privacy and consent / Both | Collecting a referred person's contact details | Not reviewed | Privacy advisor | Store details only with consent; verify it at first contact. |
| CR-08 | Commercial electronic messages / Both | Email, SMS and WhatsApp campaigns and referral outreach | Not reviewed | CASL advisor | No automated sends from this program before review. |
| CR-09 | Advertising and disclosures / Both | Program promotion and portal wording | Not reviewed | Broker of Record and principal broker | Show Sapphire Real Estate Inc., Brokerage and Affinity Mortgages FSRA #13093. |
| CR-10 | Record retention / Real estate | Real estate related records | Not reviewed | Broker of Record | Retain ledger and referral records at least six years. |
| CR-11 | Record retention / Mortgage | Mortgage related records | Not reviewed | Principal broker | Retain at least six years after term expiry. |
| CR-12 | Rewards accounting and taxation / Both | Liability for unredeemed points and tax on rewards | Not reviewed | Accountant (CPA) | Do not book a liability from demo figures. |
| CR-13 | Consumer rewards / Both | Rewards linked to completed transactions or milestones | Not reviewed | RECO-experienced lawyer | Never activate automatically. |
| CR-14 | Advertising and disclosures / Both | Points for reviews or testimonials | Not permitted | Mahesh Khatri | The rules engine refuses these. |

### Issues and sources

- **CR-01** – TRESA s.30 restricts paying remuneration to unregistered persons. RECO guidance has treated compensation to unregistered people for acts in furtherance of a trade as prohibited. Changing cash into points is unlikely to change that.  
  _Source:_ Trust in Real Estate Services Act, 2002, s.30; RECO guidance https://www.ontario.ca/laws/statute/02r30
- **CR-02** – An unlicensed person may receive a fee for a simple referral only if they first tell the borrower in writing about the fee and relationship, and give only lender contact details. Affinity Mortgages, as the licensed brokerage, must approve.  
  _Source:_ O. Reg. 407/07, s.1; FSRA disclosure guidance https://www.ontario.ca/laws/regulation/070407
- **CR-03** – Excluded by your approved design decision.  
  _Source:_ Approved program decision 
- **CR-04** – Fees to registrants go brokerage to brokerage under a written referral agreement, outside this points program. Disclose financial benefits to clients.  
  _Source:_ RECO Bulletin 3.3 (financial benefits) https://www.reco.on.ca/wp-content/uploads/RECO-Bulletin-3-3-Financial-benefits.pdf
- **CR-05** – Current Ontario rules allow expiry for no earning or redeeming over a stated period. A 2 Dec 2026 consultation proposes a minimum of 36 months plus a notice 30 to 60 days ahead. Comments close 18 Dec 2026.  
  _Source:_ O. Reg. 17/05 s.43.6; Ministry consultation (summarised by Legal500) https://www.legal500.com/intelligence/canada/consumer-protection/ontario-consults-on-new-rules-for-rewards-points-programs
- **CR-06** – Whether the rewards-points rules apply depends on the program design (for example a $50 item limit or no-purchase exemptions). Program terms, disclosure and change notices are needed.  
  _Source:_ O. Reg. 388/17 (amending O. Reg. 17/05) https://www.ontario.ca/laws/regulation/r17388
- **CR-07** – PIPEDA generally requires meaningful consent to collect and use personal information. The referred person must agree before details are stored or used.  
  _Source:_ Office of the Privacy Commissioner, guide for businesses https://www.priv.gc.ca/media/2038/guide_org_e.pdf
- **CR-08** – CASL needs consent, sender identification and unsubscribe. A first message after a referral has a narrow exemption: it must name the referrer and say it follows a referral. Phone calls fall under telemarketing rules instead.  
  _Source:_ CRTC CASL FAQ; SOR/2013-221 s.4 https://laws-lois.justice.gc.ca/eng/regulations/SOR-2013-221/FullText.html
- **CR-09** – Brokerage name must be clear. Mortgage content needs the licensed brokerage name and licence number. Do not imply cash or guaranteed rewards.  
  _Source:_ RECO bulletins; FSRA disclosure guidance https://www.fsrao.ca/industry/mortgage-brokering/compliance-and-other-resources/mortgage-brokerage-disclosure-requirements
- **CR-10** – Brokerages keep trade records at least six years after completion.  
  _Source:_ RECO Ask the Registrar; O. Reg. 579/05 https://www.reco.on.ca/news/ask-the-registrar-how-long-do-i-have-to-keep-old-files-to-be-compliant-do-we-require-written-permi
- **CR-11** – FSRA guidance: keep relevant records six years past expiry of the transaction.  
  _Source:_ FSRA: Keep good records https://www.fsrao.ca/industry/mortgage-brokering/compliance-and-other-resources/keep-good-records-protect-your-reputation
- **CR-12** – Accounting treatment, GST/HST on rewards and supplier purchases, and any reporting to members depend on the final design. The dollar figure shown here is an internal estimate only.  
  _Source:_ No authoritative source confirmed for this design 
- **CR-13** – A reward tied to a client's own trade may be treated differently from a referral reward (RECO has distinguished rebates to a party to the trade), but needs written agreement and review.  
  _Source:_ RECO: Commission rebates to clients and customers https://www.reco.on.ca/registrars-bulletin/commission-rebates-to-clients-and-customers/
- **CR-14** – Excluded by design. Positive reviews are never rewarded.  
  _Source:_ Approved program instruction 

## Obligations the software must support
| Area | Requirement | Implementation |
|---|---|---|
| Rewards-points rules (CR-05/06) | Program terms, disclosure, change notices, notice before expiry, no expiry without notice window | `requireNotice`, 30–60-day check, 90/60/30 reminders as FUB tasks/approved templates, 60-day notice for value-lowering rate change, published terms from approved text only |
| Referral rewards (CR-01/02/13) | Disabled until written approval; mortgage: written referrer disclosure before each referral reward; give lender contact only | gates; `disclosure` flag; `REF_AWARD` checks |
| Privacy (CR-07, PIPEDA) | Meaningful consent; collect only what's needed; access/correction/deletion; named privacy contact; confirm data location | consent checkbox gate, `consent_events`, MM-DD birthdays, anonymisation procedure, privacy page, named contact [Q: who], data-residency check for Supabase/Vercel regions |
| CASL / telemarketing (CR-08) | Consent, sender identification, unsubscribe; first message after referral must name the referrer and say it follows a referral; calls are separate rules | system **never sends**; campaign audience excludes non-consented; sender block + unsubscribe line in templates; referral outreach template review |
| Advertising/disclosure (CR-09) | Brokerage name clear; mortgage content shows licensed brokerage name + licence number; no implied cash/guaranteed rewards | footer text from config (Q5); portal copy "Points are not cash" |
| Records (CR-10/11) | Real estate ≥ 6 yrs after completion; mortgage ≥ 6 yrs after term expiry | append-only ledger/audit ≥ 6 yrs; anonymisation keeps ledger rows; no hard deletes |
| Accounting/tax (CR-12) | Liability and GST/HST treatment from accountant | dollar values labelled internal estimate; no booking from system |
| Licensed-professional referral fees (CR-04) | Brokerage-to-brokerage under written agreement, outside this program | not modelled in points wallet |

## Required sign-offs before each stage (see roadmap gates)
Phase 1 gate: lawyer review of terms and referral rules; accountant view; approved tiers/rewards/budget · Phase 3: privacy & security review · Phase 5: written go from Mahesh · Quarterly: compliance and reward review (review date seeded 2027-03-31).
