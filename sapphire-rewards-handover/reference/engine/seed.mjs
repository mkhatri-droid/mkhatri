// Seed configuration copied from the approved prototype (artifact version 1797097905-120b).
// This is CONFIGURATION, not demo data. The 28 fictional demo members, their ledger history, 18 demo
// referrals and demo redemptions in the prototype are deliberately NOT carried over. Never import
// them into production.
//
// IMPORTANT: statuses below are the prototype's starting positions. Nothing in the compliance
// register has been reviewed by a lawyer, accountant or the brokerage. Production must start with the
// same statuses and the same gates (referral / transaction rules OFF and blocked).

const cr = (id, category, line, activity, issue, source, url, approval, status, restrictions) => ({
  id, category, line, activity, issue, source, url, approval, reviewer: '', approvalDate: '', restrictions, reviewDate: '2027-03-31', status,
});

export const COMPLIANCE_REGISTER = [
  cr('CR-01', 'Real estate referral incentives', 'Real estate', 'Points, gift cards or travel for a real estate referral',
    'TRESA s.30 restricts paying remuneration to unregistered persons. RECO guidance has treated compensation to unregistered people for acts in furtherance of a trade as prohibited. Changing cash into points is unlikely to change that.',
    'Trust in Real Estate Services Act, 2002, s.30; RECO guidance', 'https://www.ontario.ca/laws/statute/02r30',
    'RECO-experienced lawyer and Broker of Record', 'Not reviewed',
    'Keep disabled. Assume not permitted for unregistered referrers until a lawyer says otherwise in writing.'),
  cr('CR-02', 'Mortgage referral incentives', 'Mortgage', 'Points for a mortgage "simple referral"',
    'An unlicensed person may receive a fee for a simple referral only if they first tell the borrower in writing about the fee and relationship, and give only lender contact details. Affinity Mortgages, as the licensed brokerage, must approve.',
    'O. Reg. 407/07, s.1; FSRA disclosure guidance', 'https://www.ontario.ca/laws/regulation/070407',
    'Affinity Mortgages principal broker and lawyer', 'Not reviewed',
    'Disabled. Would need written referrer disclosure captured before each referral.'),
  cr('CR-03', 'Unregistered referrers', 'Both', 'Direct cash to unregistered referrers',
    'Excluded by your approved design decision.', 'Approved program decision', '', 'Mahesh Khatri', 'Not permitted',
    'No direct cash rewards to unregistered referrers.'),
  cr('CR-04', 'Licensed professionals', 'Real estate', 'Referral fees to registered brokerages and agents',
    'Fees to registrants go brokerage to brokerage under a written referral agreement, outside this points program. Disclose financial benefits to clients.',
    'RECO Bulletin 3.3 (financial benefits)', 'https://www.reco.on.ca/wp-content/uploads/RECO-Bulletin-3-3-Financial-benefits.pdf',
    'Broker of Record', 'Not reviewed', 'Keep separate from the client points wallet.'),
  cr('CR-05', 'Consumer rewards', 'Both', 'Points expiry after 24 months of inactivity',
    'Current Ontario rules allow expiry for no earning or redeeming over a stated period. A 2 Dec 2026 consultation proposes a minimum of 36 months plus a notice 30 to 60 days ahead. Comments close 18 Dec 2026.',
    'O. Reg. 17/05 s.43.6; Ministry consultation (summarised by Legal500)', 'https://www.legal500.com/intelligence/canada/consumer-protection/ontario-consults-on-new-rules-for-rewards-points-programs',
    'Consumer protection lawyer', 'Under review', 'Do not publish terms with a 24-month period before legal advice.'),
  cr('CR-06', 'Consumer rewards', 'Both', 'Points for joining, profile, education and community activities',
    'Whether the rewards-points rules apply depends on the program design (for example a $50 item limit or no-purchase exemptions). Program terms, disclosure and change notices are needed.',
    'O. Reg. 388/17 (amending O. Reg. 17/05)', 'https://www.ontario.ca/laws/regulation/r17388',
    'Consumer protection lawyer', 'Not reviewed', 'Simulation only until terms are approved.'),
  cr('CR-07', 'Privacy and consent', 'Both', "Collecting a referred person's contact details",
    'PIPEDA generally requires meaningful consent to collect and use personal information. The referred person must agree before details are stored or used.',
    'Office of the Privacy Commissioner, guide for businesses', 'https://www.priv.gc.ca/media/2038/guide_org_e.pdf',
    'Privacy advisor', 'Not reviewed', 'Store details only with consent; verify it at first contact.'),
  cr('CR-08', 'Commercial electronic messages', 'Both', 'Email, SMS and WhatsApp campaigns and referral outreach',
    'CASL needs consent, sender identification and unsubscribe. A first message after a referral has a narrow exemption: it must name the referrer and say it follows a referral. Phone calls fall under telemarketing rules instead.',
    'CRTC CASL FAQ; SOR/2013-221 s.4', 'https://laws-lois.justice.gc.ca/eng/regulations/SOR-2013-221/FullText.html',
    'CASL advisor', 'Not reviewed', 'No automated sends from this program before review.'),
  cr('CR-09', 'Advertising and disclosures', 'Both', 'Program promotion and portal wording',
    'Brokerage name must be clear. Mortgage content needs the licensed brokerage name and licence number. Do not imply cash or guaranteed rewards.',
    'RECO bulletins; FSRA disclosure guidance', 'https://www.fsrao.ca/industry/mortgage-brokering/compliance-and-other-resources/mortgage-brokerage-disclosure-requirements',
    'Broker of Record and principal broker', 'Not reviewed', 'Show Sapphire Real Estate Inc., Brokerage and Affinity Mortgages FSRA #13093.'),
  cr('CR-10', 'Record retention', 'Real estate', 'Real estate related records',
    'Brokerages keep trade records at least six years after completion.',
    'RECO Ask the Registrar; O. Reg. 579/05', 'https://www.reco.on.ca/news/ask-the-registrar-how-long-do-i-have-to-keep-old-files-to-be-compliant-do-we-require-written-permi',
    'Broker of Record', 'Not reviewed', 'Retain ledger and referral records at least six years.'),
  cr('CR-11', 'Record retention', 'Mortgage', 'Mortgage related records',
    'FSRA guidance: keep relevant records six years past expiry of the transaction.',
    'FSRA: Keep good records', 'https://www.fsrao.ca/industry/mortgage-brokering/compliance-and-other-resources/keep-good-records-protect-your-reputation',
    'Principal broker', 'Not reviewed', 'Retain at least six years after term expiry.'),
  cr('CR-12', 'Rewards accounting and taxation', 'Both', 'Liability for unredeemed points and tax on rewards',
    'Accounting treatment, GST/HST on rewards and supplier purchases, and any reporting to members depend on the final design. The dollar figure shown here is an internal estimate only.',
    'No authoritative source confirmed for this design', '', 'Accountant (CPA)', 'Not reviewed', 'Do not book a liability from demo figures.'),
  cr('CR-13', 'Consumer rewards', 'Both', 'Rewards linked to completed transactions or milestones',
    "A reward tied to a client's own trade may be treated differently from a referral reward (RECO has distinguished rebates to a party to the trade), but needs written agreement and review.",
    'RECO: Commission rebates to clients and customers', 'https://www.reco.on.ca/registrars-bulletin/commission-rebates-to-clients-and-customers/',
    'RECO-experienced lawyer', 'Not reviewed', 'Never activate automatically.'),
  cr('CR-14', 'Advertising and disclosures', 'Both', 'Points for reviews or testimonials',
    'Excluded by design. Positive reviews are never rewarded.', 'Approved program instruction', '', 'Mahesh Khatri', 'Not permitted',
    'The rules engine refuses these.'),
];

const rule = (name, points, category, eligibility, verification, approval, max, monthly, annual, enabled, extra = {}, i) => ({
  id: 'PR-' + String(i).padStart(2, '0'), kind: 'activity', name, points, category, eligibility, verification, approval, max, monthly, annual,
  from: '2025-01-01', to: '', expiry: 'Program inactivity rule', enabled, gates: [], ...extra,
});
export const EARNING_RULES = [
  rule('Joining the rewards community', 500, 'Membership', 'Existing or past client who accepts the program terms', 'Signed or online acceptance', false, 500, 1, 1, true, {}, 1),
  rule('Optional homeowner profile', 750, 'Profile', 'Member chooses to complete it; never required', 'Team confirms profile saved', false, 750, 1, 1, true, {}, 2),
  rule('Educational event attendance', 1000, 'Education', 'Team Sapphire workshop or webinar', 'Attendance list', true, 1000, 2, 8, true, {}, 3),
  rule('Community event participation', 750, 'Community', 'Team Sapphire community or appreciation event', 'Check-in list', true, 750, 2, 6, true, {}, 4),
  rule('Homeowner learning module', 250, 'Education', 'Complete an approved guide or quiz', 'Completion record', false, 250, 4, 12, true, {}, 5),
  rule('Approved loyalty campaign', 500, 'Campaign', 'Campaign approved by management', 'Campaign record', true, 1000, 1, 4, true, {}, 6),
  rule('Making a referral: real estate', 2500, 'Referral', 'Disabled pending legal review', 'Consent and lawyer approval', true, 2500, 0, 0, false, { kind: 'referral', line: 'real-estate', gates: ['CR-01'] }, 7),
  rule('Making a referral: mortgage', 2500, 'Mortgage', 'Disabled pending brokerage and legal review', 'Written referrer disclosure', true, 2500, 0, 0, false, { kind: 'referral', line: 'mortgage', gates: ['CR-02'] }, 8),
  rule('Qualified introduction: real estate', 5000, 'Referral', 'Disabled pending legal review', 'Team qualification', true, 5000, 0, 0, false, { gates: ['CR-01'] }, 9),
  rule('Qualified introduction: mortgage', 5000, 'Mortgage', 'Disabled pending brokerage and legal review', 'Team qualification', true, 5000, 0, 0, false, { gates: ['CR-02'] }, 10),
  rule('Eligible homeownership milestone', 2500, 'Transaction', 'Disabled; never activates automatically', 'Broker of Record review', true, 2500, 0, 2, false, { gates: ['CR-13'] }, 11),
];

const reward = (i, name, category, value, description, supplier, delivery, stock, extra = {}) => ({
  id: 'RW-' + String(i).padStart(2, '0'), name, category, value, points: value * 100, description, supplier, delivery, stock, available: stock > 0,
  approval: 'Illustrative', image: '', terms: 'Illustrative sample. Not available for actual redemption. Final supplier terms would apply.', ...extra,
});
// ALL suppliers below are placeholders ("Sample ..."). approval 'Illustrative' => replace with real, approved suppliers before launch.
export const REWARD_CATALOGUE = [
  reward(1, '$25 local coffee card', 'Dining', 25, 'Coffee for two at a neighbourhood café.', 'Sample café partner', 'Gift card by email', 40),
  reward(2, '$50 grocery card', 'Shopping', 50, 'Stock the pantry after a busy week.', 'Sample grocer', 'Gift card by email', 30),
  reward(3, '$100 home improvement card', 'Home improvement', 100, 'Paint, hardware or garden supplies.', 'Sample home centre', 'Gift card by mail', 25),
  reward(4, '$250 dining experience', 'Premium rewards', 250, "A chef's dinner for two.", 'Sample restaurant', 'Voucher by email', 8),
  reward(5, '$500 travel reward', 'Travel', 500, 'Credit toward a flight or hotel stay.', 'Sample travel agency', 'Booking through supplier', 5),
  reward(6, 'Movie night for two', 'Entertainment', 40, 'Two tickets and popcorn.', 'Sample cinema', 'E-voucher', 50),
  reward(7, 'Furnace and AC tune-up', 'Home improvement', 150, 'Seasonal service visit by a licensed technician.', 'Sample HVAC company', 'Scheduled visit', 10),
  reward(8, 'Eavestrough cleaning', 'Home improvement', 180, 'Fall clean-out for a typical detached home.', 'Sample home services', 'Scheduled visit', 8),
  reward(9, 'Home cleaning session', 'Home improvement', 120, 'Three-hour deep clean.', 'Sample cleaners', 'Scheduled visit', 12),
  reward(10, 'Family zoo day', 'Family experiences', 110, 'Admission for a family of four.', 'Sample attraction', 'E-tickets', 20),
  reward(11, 'Pottery workshop', 'Local experiences', 90, 'Evening class for two.', 'Sample studio', 'Booking code', 14),
  reward(12, 'Farm and orchard pass', 'Family experiences', 60, 'Seasonal picking pass.', 'Sample farm', 'E-voucher', 25),
  reward(13, 'Theatre evening', 'Entertainment', 160, 'Two seats to a local production.', 'Sample theatre', 'E-tickets', 6),
  reward(14, 'Food bank donation', 'Charitable donations', 25, "Donation in the member's name.", 'Registered charity to be chosen', 'Donation confirmation', 999),
  reward(15, "Children's hospital donation", 'Charitable donations', 50, "Donation in the member's name.", 'Registered charity to be chosen', 'Donation confirmation', 999),
  reward(16, '$50 bookstore card', 'Gift cards', 50, 'Books and stationery.', 'Sample bookseller', 'Gift card by email', 30),
  reward(17, '$100 multi-store card', 'Gift cards', 100, 'Choose from several retailers.', 'Sample card issuer', 'Gift card by mail', 20),
  reward(18, 'Housewarming hamper', 'Shopping', 75, 'Ontario-made pantry goods.', 'Sample gift maker', 'Delivered to door', 15),
  reward(19, 'Smart thermostat', 'Home improvement', 200, 'Unit only; installation not included.', 'Sample retailer', 'Delivered to door', 0),
  reward(20, 'Niagara getaway night', 'Travel', 300, 'One night for two with breakfast.', 'Sample hotel', 'Booking through supplier', 4),
  reward(21, 'Dinner delivery credit', 'Dining', 35, 'Take the night off cooking.', 'Sample delivery service', 'Credit code', 40),
  reward(22, 'Golf afternoon for two', 'Premium rewards', 220, 'Green fees and cart.', 'Sample golf club', 'Booking code', 5, { approval: 'Draft' }),
];

const HI = 'Hi %contact_first_name%, ';
const camp = (i, name, objective, segment, channel, trigger, schedule, message, consent, status, metrics = null) => ({
  id: 'CM-' + String(i).padStart(2, '0'), name, objective, segment, channel, trigger, schedule, message, consent, status, metrics,
});
// The prototype showed fictional sample metrics on 4 campaigns (e.g. 'Birthday greetings' reached 9). They are intentionally dropped: production metrics start as null.
export const CAMPAIGNS = [
  camp(1, 'Rewards program introduction', 'Explain the program and invite clients to join', 'All members', 'Email', 'Launch approval', 'Once, at launch',
    HI + 'we are building a small thank-you community for the families we have helped. Joining is optional and costs nothing. Would you like the details?', 'Express or implied email consent', 'Draft'),
  camp(2, 'Member onboarding', 'Welcome new members and show the portal', 'Joined in last 90 days', 'Email', 'Member registered', 'Day 0, 3 and 14',
    HI + 'welcome to Sapphire Rewards. Your wallet shows your points, upcoming events and the catalogue. Reply any time with a question.', 'Express or implied email consent', 'Pending approval'),
  camp(3, 'Birthday greetings', 'Personal goodwill', 'Birthday in next 30 days', 'Telephone follow-up', 'Birthday date', 'On the day',
    HI + 'happy birthday from Rakhee and me. We hope the year ahead is a good one. No business, just wishing you well.', 'Phone consent', 'Approved'),
  camp(4, 'Home purchase anniversaries', 'Mark the date and offer a value update', 'Home anniversary in next 30 days', 'WhatsApp', 'Closing anniversary', 'On the day, sent by hand',
    HI + 'happy home anniversary! If a current value estimate would be useful, just say and I will prepare one.', 'Express WhatsApp consent', 'Approved'),
  camp(5, 'Mortgage renewal reminders', 'Give members time to compare options', 'Renewal within 180 days', 'Email', 'Renewal date', '180, 120, 90, 60, 30 days',
    HI + 'your mortgage renewal is coming up. We can walk through your options before you sign anything. Mortgage services through Affinity Mortgages, FSRA #13093.', 'Express or implied email consent', 'Pending approval'),
  camp(6, 'Seasonal greetings', 'Stay in touch', 'All members', 'Email', 'Calendar date', 'Thanksgiving, Diwali, Eid, Christmas, New Year',
    HI + 'warm wishes to you and your family this season from all of us at Team Sapphire.', 'Express or implied email consent', 'Approved'),
  camp(7, 'Client appreciation events', 'Bring the community together', 'Highly engaged members', 'Email', 'Event published', '3 weeks and 3 days before',
    HI + 'you are invited to our client appreciation evening. Family is welcome.', 'Express or implied email consent', 'Draft'),
  camp(8, 'Homeowner education', 'Share useful homeownership knowledge', 'Long-term homeowners', 'Email', 'Monthly', 'First Tuesday',
    HI + 'this month: a seasonal maintenance checklist that helps avoid costly repairs.', 'Express or implied email consent', 'Approved'),
  camp(9, 'Community engagement', 'Invite members to local activities', 'All members', 'SMS', 'Community event', '1 week before',
    HI + 'our food drive is next week. Drop by if you can. Reply STOP to opt out. Team Sapphire.', 'Express SMS consent', 'Draft'),
  camp(10, 'Rewards balance statements', 'Keep balances transparent', 'All members', 'Email', 'Quarter end', 'Quarterly',
    HI + 'your Sapphire Rewards statement is ready in your portal.', 'Express or implied email consent', 'Draft'),
  camp(11, 'Points expiration reminders', 'Give notice before points lapse', 'Points expiring within 90 days', 'Email', '90, 60, 30 days before expiry', 'Daily check',
    HI + 'some of your points are set to lapse for inactivity. Earn or redeem any points before the date in your portal to keep them.', 'Email consent; service notice wording to be reviewed', 'Pending approval'),
  camp(12, 'Member reactivation', 'Reconnect without selling', 'Inactive members', 'Telephone follow-up', '12 months without engagement', 'Monthly list',
    HI + 'it has been a while and we wanted to check in. How is the home treating you?', 'Phone consent', 'Draft'),
];
// NOTE: prototype status values for campaigns ('Approved' etc.) are demo positions. In production every campaign
// starts as 'Draft' regardless of this file, because no campaign has been approved by management or reviewed for CASL.
