# 05 · UI/UX design specification

Source: artifact [A]. The full stylesheet is `reference/artifact/styles.css` (copied verbatim) – **start from it** or port the tokens into Tailwind/CSS variables. Visual direction is approved: restrained, ink-and-gold, serif headings.

## Tokens
- Colours: ink `#1A1A1A`, gold `#C5A059`, gold-text `#7D5F22` (use for text on light backgrounds for contrast), background `#F5F4F1`; chart gold `#B48A3C`, chart slate `#2F3A4A`. Status chips: good / warn / bad / gold.
- Type: headings **Fraunces**, body **Hanken Grotesk**. Cards, chips, toolbar, tabs, kpi tiles, modal dialogs, toast, pager, tables with sort/search/pagination.
- Breakpoints 1100px and 780px (tables collapse to labelled rows via `data-h`; sidebar becomes a Menu button).
- Accessibility: visible focus rings, `aria-current`, `role=tablist/tab/dialog/status/alert/progressbar`, table sort via buttons with `aria-sort`, keyboard-activatable rows, reduced-motion support, charts with titles/aria-labels and text alternatives. Target **WCAG 2.2 AA**.
- Copy rules: plain, calm, no jargon; money-like figures labelled "internal estimate"; banner "Demonstration · fictional data · nothing is live" **removed** in production, but "Sample"/"Illustrative" badges stay on any unapproved reward or benefit.

## Admin app (15 screens; access in `06-roles-permissions.md`)
1. **Executive Dashboard** – hero: outstanding points (+ est. liability "internal estimate, not an accounting figure"), Members (active/inactive), Referrals received (qualified, % completed); KPI tiles (points issued/redeemed, expiring 30/60/90 days, real-estate & mortgage opportunities, completed transactions, pending redemptions, referral conversion); charts (issued vs redeemed by month; referrals by month); "Needs attention" alerts with action buttons; top referring members. Date-range filter.
2. **Members** – table (search name/email/phone/ID; filters tier, active, assigned; sortable); member drawer with stats (Available, Pending, Lifetime, Redeemed, Expired, Reinstated) and tabs Overview · Statement · Timeline · Referrals & deals · Opportunities; register/edit form (all fields incl. consent per channel); log conversation; CSV import (name,email,phone; 100 rows max).
3. **Referral Management** – table and **pipeline board** over the 10 stages; filters; referral drawer with clickable stage bar, consent verified flag, disclosure flag (mortgage), follow-up date, outcome, value (potential), reward state, award button.
4. **Points Management** – tabs: Ledger · Award points · Approvals · Rules engine · Expiration · Audit history (see §Points screens).
5. **Rewards Catalogue** – card grid, search/category/sort, details modal, add/edit (Draft/Illustrative/Approved, image upload resized to 480×270).
6. **Redemption Requests** – status bar counters, table, detail modal with history timeline and actions (Approve/Decline/Cancel/Note/Escalate/Fulfil).
7. **Loyalty Tiers** – tier cards with counts, requirements & benefits table, member progress table, configure modal.
8. **Campaigns** – plan/draft only (banner), channel/status filters, audience "N of M may be contacted", detail modal with message and sender block, request/approve.
9. **Referral Intelligence** – 12 segment tiles (click filters), segment member chips, Recommended actions table (Open/Done/Dismissed; update modal).
10. **Client Portal Preview** – staff can preview as any member (banner "Previewing the client view as").
11. **CRM Integration** – tabs Preview · Field and tag mapping · Automations · Rules and errors · Sync queue (production: real data; "Read from FUB" / "Would write to FUB" JSON preview is useful for approvals).
12. **Reports & Analytics** – 14 reports, date range, chart/bars, table, **Export CSV**, ROI scenario calculator.
13. **Compliance Centre** – banner "Research notes, not legal advice. No record here has been reviewed by a lawyer or accountant." + red Ontario-consultation banner (until 18 Dec 2026); two status cards (Real estate / Mortgage referral rewards: Cleared/Blocked); category & status filters; register table; edit modal (Super Admin) with warning "Only record an approval that a named professional has actually given in writing".
14. **System Settings** – rate, expiry & qualifying activity, role/permission table, (production: remove demo reset/import; keep export of config).
15. **Implementation Roadmap** – tabs Phases · Decisions & questions · Production architecture (content in docs/00, 09).

### Points screens
Ledger table (date, member, activity, points, balance, status, type; click row → detail modal with before/after, source, expiry info, admin, referral id, linked entry; Super Admin "Reverse this entry"); Award form (member, rule, reference, points override ≤ max); Approvals queue (approve / decline-with-reason; compliance re-checked); Rules engine table (activity, points, limits, approval, compliance chips, Live/Disabled, edit/enable); Expiration (window filter 30/60/90/all, balance, last qualifying activity + why, expiry date + days, notice status incl. "Outside 30 to 60 days, so expiry is held", Record notice, Run expiry processing [Super Admin], expired balances with Reinstate, 90/60/30 sample reminders as drafts); Audit history (searchable). Manual adjustment (member, signed points, reason).

## Client portal (member) [A]
Mobile-first, brand header "Sapphire Rewards · Team Sapphire | Sapphire Real Estate Inc., Brokerage". Tagline "Your Friends in Real Estate and Mortgages." Tabs:
- **Home** – welcome, big available balance ("points available · worth $X in rewards"), tier pill, pending/reserved, progress bar to next tier with "Still needed: N engagement points and M months"; Upcoming expiration card (date, "Earning or redeeming any points moves this date forward", warning at ≤90 days); Membership benefits (illustrative note).
- **Rewards** – approved rewards sorted by points; "N more needed" disabled state; redeem confirmation modal (points reserved, points left after, reward terms); redemption history with Cancel while Requested.
- **Activity** – statement: Available/Pending/Lifetime/Redeemed/Expired + ledger table.
- **Introduce** – form (opportunity type, their name/email/phone, note "no financial or health details", consent checkbox, mortgage disclosure checkbox) + "Your introductions" with friendly statuses (Received / We are looking after them / Completed / Closed). Never imply a reward unless a referral rule is live.
- **Learn & contact** – 4 accordion resources (seasonal home maintenance checklist, preparing for a mortgage renewal, understanding your property value, planning a renovation), contact block (Mahesh Khatri Broker of Record · Mortgage Agent Level 2; Rakhee Khatri Sales Representative; 416-464-6568; 7885 Tranmere Dr, Unit 1, Mississauga, Ontario L5W 0B7; teamsapphire.ca). **Contact email: confirm which address to publish (the prototype shows a personal Gmail address; consider a role mailbox).**
- **Terms & privacy** – draft program terms (free & optional; points ≠ cash; lapse after N months with notice; management may reinstate; never for reviews/testimonials; no points/payment for introductions unless legally approved; "must be reviewed by a lawyer before the program opens"); communication preferences (channel + per-channel consent checkboxes; writing Withdrawn on uncheck); privacy blurb (collect only what's needed; access/correction/deletion subject to retention).
- Footer: "Team Sapphire | Sapphire Real Estate Inc., Brokerage · Mortgage services: Mahesh Khatri, Mortgage Agent Level 2, licence M12002403, Affinity Mortgages, FSRA #13093" (**Q5: confirm; keep in config**). Terms/disclosure text in production **must be the lawyer-approved version**, not these drafts.

## Interaction rules
- Every action returns a toast ("Approved", etc.) or an inline `role=alert` error using the engine's exact messages.
- Destructive/consequential actions (decline, cancel, reverse, expire, reinstate) require a reason where the engine requires one; reversal modal text: "This adds a new offsetting entry. The original stays on record."
- Nothing in the UI may suggest a message was sent when it was only drafted/queued ("Notice recorded. Nothing was sent.").
- Charts have a text readout and table alternative; tables paginate (12–20 rows).
