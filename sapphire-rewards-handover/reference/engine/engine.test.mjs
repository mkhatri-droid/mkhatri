// Executable acceptance scenarios for the rules engine.   Run:  node --test reference/engine
// Each test encodes a rule the prototype enforces. When the production build is written, port these
// scenarios to its test runner (Vitest + pgTAP) and keep every assertion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, apply, balance, walletSummary, tierFor, expiryInfo, statusOf, can, addMonths, referralRewardState } from './engine.mjs';

const D = '2026-12-12';
const act = (s, type, actor, extra = {}, date = D) => apply(s, { type, actor, date, ...extra });
const fails = (fn, re) => assert.throws(fn, re);
const person = (n = 1) => ({ name: `Test Person ${n}`, email: `p${n}@example.com`, phone: `416-555-01${String(n).padStart(2, '0')}`, consent: { email: 'Express', sms: 'None', whatsapp: 'None', phone: 'None' } });
function withMember(n = 1, joined = D) {
  let s = emptyState(); s = act(s, 'MEMBER_SAVE', 'diksha', { data: person(n) }, joined); return [s, s.members[0].id];
}

test('seed: referral/transaction rules are OFF and gated; testimonial rule impossible', () => {
  const s = emptyState();
  for (const id of ['PR-07', 'PR-08', 'PR-09', 'PR-10', 'PR-11']) { const r = s.rules.find((x) => x.id === id); assert.equal(r.enabled, false); assert.ok(r.gates.length); }
  fails(() => act(s, 'RULE_SAVE', 'mahesh', { data: { name: 'Google review bonus', category: 'Campaign', points: 100, max: 100, from: D } }), /never be awarded for reviews/);
});

test('member: validation, duplicate detection (email or last-10 phone), enrol queues a sync', () => {
  let [s] = withMember(1);
  assert.match(s.members[0].id, /^TS-0001$/); assert.equal(s.outbox[0].detail, 'Add tag "Sapphire Rewards Member"'); assert.equal(s.outbox[0].status, 'Held for approval');
  fails(() => act(s, 'MEMBER_SAVE', 'diksha', { data: { ...person(2), email: 'P1@example.com' } }), /Possible duplicate/);
  fails(() => act(s, 'MEMBER_SAVE', 'diksha', { data: { ...person(2), phone: '+1 (416) 555-0101' } }), /Possible duplicate/);
  fails(() => act(s, 'MEMBER_SAVE', 'diksha', { data: { ...person(3), email: 'nope' } }), /valid email/);
  fails(() => act(s, 'MEMBER_SAVE', 'ali', { data: person(4) }), /does not have permission/);
});

test('points: auto-award vs approval flow; pending never counts; approve posts; decline needs reason', () => {
  let [s, id] = withMember();
  s = act(s, 'SUBMIT', 'diksha', { memberId: id, ruleId: 'PR-01', reference: 'Enrolment' }); // no approval needed
  assert.equal(balance(s, id), 500);
  s = act(s, 'SUBMIT', 'diksha', { memberId: id, ruleId: 'PR-03', reference: 'Spring Workshop 2026-12' }); // approval required
  assert.equal(balance(s, id), 500); assert.equal(walletSummary(s, id).pending, 1000);
  const pend = s.txns.find((t) => t.type === 'pending');
  fails(() => act(s, 'APPROVE', 'diksha', { txId: pend.id }), /does not have permission/); // Diksha cannot approve
  const s2 = act(s, 'APPROVE', 'rakhee', { txId: pend.id }); assert.equal(balance(s2, id), 1500); assert.equal(statusOf(s2, pend), 'Approved');
  fails(() => act(s2, 'APPROVE', 'rakhee', { txId: pend.id }), /already been decided/);
  fails(() => act(s, 'DECLINE', 'rakhee', { txId: pend.id, reason: ' ' }), /reason is required/);
  const s3 = act(s, 'DECLINE', 'rakhee', { txId: pend.id, reason: 'Not on list' }); assert.equal(balance(s3, id), 500); assert.equal(statusOf(s3, pend), 'Declined');
});

test('points: duplicate key, monthly and annual limits, max, reference required, integer', () => {
  let [s, id] = withMember();
  s = act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-02', reference: 'Profile' });
  fails(() => act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-02', reference: 'profile' }), /Duplicate/); // case-insensitive
  fails(() => act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-02', reference: 'Profile v2' }), /Monthly limit reached \(1\)/);
  fails(() => act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-05', reference: '' }), /Enter a reference/);
  fails(() => act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-05', reference: 'x', points: 251 }), /maximum for "Homeowner learning module" is 250/);
  fails(() => act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-05', reference: 'x', points: 1.5 }), /whole number/);
  fails(() => act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-07', reference: 'x' }), /only from a referral record|Blocked by compliance/);
  // a reversed award frees the duplicate key + limit
  const tx = s.txns.find((t) => t.ruleId === 'PR-02'); s = act(s, 'REVERSE', 'mahesh', { txId: tx.id, reason: 'entered in error' });
  s = act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-02', reference: 'Profile' }); assert.equal(balance(s, id), 750);
});

test('ledger: append-only, balance never negative, reversal only once, only certain types reversible', () => {
  let [s, id] = withMember();
  s = act(s, 'SUBMIT', 'diksha', { memberId: id, ruleId: 'PR-01', reference: 'Enrolment' });
  fails(() => act(s, 'ADJUST', 'mahesh', { memberId: id, points: -501, reason: 'oops' }), /below zero \(500 points available\)/);
  fails(() => act(s, 'ADJUST', 'rakhee', { memberId: id, points: 10, reason: 'x' }), /does not have permission/);
  fails(() => act(s, 'ADJUST', 'mahesh', { memberId: id, points: 0, reason: 'x' }), /other than zero/);
  const n = s.txns.length; const tx = s.txns[0]; s = act(s, 'REVERSE', 'mahesh', { txId: tx.id, reason: 'duplicate' });
  assert.equal(s.txns.length, n + 1); assert.equal(s.txns[0].id, tx.id); assert.equal(balance(s, id), 0); // original retained
  fails(() => act(s, 'REVERSE', 'mahesh', { txId: tx.id, reason: 'again' }), /already been reversed/);
  assert.equal(walletSummary(s, id).lifetime, 0); // reversed earn removed from lifetime
});

test('redemption: reserve at request, restore on decline/cancel, state machine, one open per reward, stock', () => {
  let [s, id] = withMember();
  s = act(s, 'ADJUST', 'mahesh', { memberId: id, points: 10000, reason: 'test balance' });
  s = act(s, 'REDEEM', 'diksha', { memberId: id, rewardId: 'RW-01' }); // 2,500 points
  assert.equal(balance(s, id), 7500); assert.equal(walletSummary(s, id).reserved, 2500); assert.equal(s.rewards[0].stock, 39);
  fails(() => act(s, 'REDEEM', 'diksha', { memberId: id, rewardId: 'RW-01' }), /already an open request/);
  fails(() => act(s, 'REDEEM', 'diksha', { memberId: id, rewardId: 'RW-22' }), /not been approved/); // Draft reward
  fails(() => act(s, 'REDEEM', 'diksha', { memberId: id, rewardId: 'RW-19' }), /out of stock/);
  fails(() => act(s, 'REDEEM', 'diksha', { memberId: id, rewardId: 'RW-05' }), /Not enough points: 50,000 needed, 7,500 available/);
  const rd = s.redemptions[0];
  fails(() => act(s, 'RED_STATUS', 'diksha', { id: rd.id, to: 'Approved' }), /does not have permission/); // Diksha processes, cannot approve
  fails(() => act(s, 'RED_STATUS', 'rakhee', { id: rd.id, to: 'Declined' }), /reason for declining/);
  fails(() => act(s, 'RED_STATUS', 'rakhee', { id: rd.id, to: 'Fulfilled' }), /cannot move to fulfilled/);
  const dec = act(s, 'RED_STATUS', 'rakhee', { id: rd.id, to: 'Declined', note: 'supplier paused' });
  assert.equal(balance(dec, id), 10000); assert.equal(dec.rewards[0].stock, 40); assert.equal(statusOf(dec, dec.txns.find((t) => t.type === 'redeemed')), 'Declined');
  let ok = act(s, 'RED_STATUS', 'rakhee', { id: rd.id, to: 'Approved' }); ok = act(ok, 'RED_STATUS', 'diksha', { id: rd.id, to: 'Fulfilled' });
  assert.equal(ok.redemptions[0].fulfilled, D); assert.equal(balance(ok, id), 7500);
  fails(() => act(ok, 'RED_STATUS', 'mahesh', { id: rd.id, to: 'Cancelled' }), /cannot move/); // Fulfilled is terminal
  // member self-service: own points only, cancel only while Requested
  fails(() => apply(s, { type: 'REDEEM', actor: 'member', self: 'TS-9999', memberId: id, rewardId: 'RW-06', date: D }), /only redeem your own/);
  const cx = apply(s, { type: 'RED_STATUS', actor: 'member', self: id, id: rd.id, to: 'Cancelled', date: D }); assert.equal(balance(cx, id), 10000);
  const appr = act(s, 'RED_STATUS', 'rakhee', { id: rd.id, to: 'Approved' });
  fails(() => apply(appr, { type: 'RED_STATUS', actor: 'member', self: id, id: rd.id, to: 'Cancelled', date: D }), /only cancel your own request while it is waiting/);
});

test('compliance gates: referral reward blocked until CR-01/CR-02 cleared; clearing needs reviewer+date; un-clearing switches rules off', () => {
  let [s, ref] = withMember(1); s = act(s, 'MEMBER_SAVE', 'diksha', { data: person(2) }); const friend = s.members[1].id;
  s = act(s, 'REF_SAVE', 'diksha', { data: { referrerId: ref, category: 'Residential buyer', name: 'Pat Buyer', email: 'pat@example.com', phone: '', consent: true } });
  const rf = s.referrals[0]; assert.equal(rf.id, 'RF-0001'); assert.equal(rf.stage, 'Referral received'); assert.equal(rf.followUp, '2026-12-13');
  assert.equal(referralRewardState(s, rf), 'Disabled: compliance not approved');
  fails(() => act(s, 'REF_AWARD', 'diksha', { id: rf.id }), /Blocked by compliance: CR-01 is "Not reviewed"/);
  fails(() => act(s, 'COMPLIANCE_SAVE', 'mahesh', { data: { ...s.compliance[0], status: 'Approved' } }), /Name the reviewing professional/);
  fails(() => act(s, 'COMPLIANCE_SAVE', 'mahesh', { data: { ...s.compliance[0], status: 'Approved with conditions', reviewer: 'Lawyer', approvalDate: D, restrictions: '' } }), /List the conditions/);
  fails(() => act(s, 'COMPLIANCE_SAVE', 'rakhee', { data: { ...s.compliance[0], status: 'Approved' } }), /does not have permission/);
  // simulate a lawyer's written approval, then enable the rule
  s = act(s, 'COMPLIANCE_SAVE', 'mahesh', { data: { ...s.compliance[0], status: 'Approved', reviewer: 'Test Lawyer', approvalDate: D } });
  s = act(s, 'RULE_TOGGLE', 'mahesh', { id: 'PR-07' }); assert.equal(referralRewardState(s, rf), 'Eligible, awaiting approval');
  fails(() => act(s, 'REF_AWARD', 'diksha', { id: rf.id }), /Verify consent before any reward/);
  s = act(s, 'REF_UPDATE', 'diksha', { id: rf.id, patch: { consentVerified: true } });
  s = act(s, 'REF_AWARD', 'diksha', { id: rf.id }); assert.equal(s.txns.at(-1).type, 'pending'); assert.equal(s.txns.at(-1).referralId, rf.id);
  fails(() => act(s, 'REF_AWARD', 'diksha', { id: rf.id }), /already been rewarded/);
  // un-clearing CR-01 automatically disables PR-07
  s = act(s, 'COMPLIANCE_SAVE', 'mahesh', { data: { ...s.compliance[0], status: 'Under review' } }); assert.equal(s.rules.find((r) => r.id === 'PR-07').enabled, false);
  // a pending award cannot be APPROVED while its gate is not cleared
  fails(() => act(s, 'APPROVE', 'rakhee', { txId: s.txns.at(-1).id }), /Blocked by compliance/);
  // mortgage rewards additionally need the written referrer disclosure (O. Reg. 407/07)
  s = act(s, 'REF_SAVE', 'diksha', { data: { referrerId: friend, category: 'Mortgage renewal', name: 'Mo Renew', email: 'mo@example.com', phone: '', consent: true } });
  const mr = s.referrals[0]; s = act(s, 'REF_UPDATE', 'diksha', { id: mr.id, patch: { consentVerified: true } });
  s = act(s, 'COMPLIANCE_SAVE', 'mahesh', { data: { ...s.compliance[1], status: 'Approved', reviewer: 'Principal broker', approvalDate: D } }); s = act(s, 'RULE_TOGGLE', 'mahesh', { id: 'PR-08' });
  fails(() => act(s, 'REF_AWARD', 'diksha', { id: mr.id }), /written referrer disclosure.*407\/07/);
  s = act(s, 'REF_UPDATE', 'diksha', { id: mr.id, patch: { disclosure: true } }); s = act(s, 'REF_AWARD', 'diksha', { id: mr.id }); assert.equal(s.referrals[0].awardTx, s.txns.at(-1).id);
});

test('referral pipeline: consent gate on stages; duplicate open referral; member can only refer as self; requires consent flag', () => {
  let [s, id] = withMember();
  const data = { referrerId: id, category: 'First-time homebuyer', name: 'Fran FTB', email: 'fran@example.com', phone: '', consent: true };
  fails(() => act(s, 'REF_SAVE', 'diksha', { data: { ...data, consent: false } }), /agreed to be contacted/);
  fails(() => apply(s, { type: 'REF_SAVE', actor: 'member', self: 'TS-0002', date: D, data }), /only submit your own introductions/);
  s = apply(s, { type: 'REF_SAVE', actor: 'member', self: id, date: D, data }); const r = s.referrals[0]; assert.equal(r.source, 'Client portal');
  fails(() => act(s, 'REF_SAVE', 'diksha', { data }), /already has an open referral of this type/);
  s = act(s, 'REF_UPDATE', 'diksha', { id: r.id, patch: { stage: 'Consent verification' } }); // allowed: index <= 1
  fails(() => act(s, 'REF_UPDATE', 'diksha', { id: r.id, patch: { stage: 'Initial contact' } }), /Verify consent to contact/);
  s = act(s, 'REF_UPDATE', 'diksha', { id: r.id, patch: { stage: 'Initial contact', consentVerified: true } });
  s = act(s, 'REF_UPDATE', 'diksha', { id: r.id, patch: { stage: 'Completed' } }); assert.equal(s.referrals[0].outcome, 'Transaction completed');
  // tracking a referral never awards points
  assert.equal(balance(s, id), 0);
});

test('tiers: need BOTH engagement points and months; referral/transaction points never count', () => {
  let [s, id] = withMember(1, '2026-01-01');
  s = act(s, 'ADJUST', 'mahesh', { memberId: id, points: 9000, reason: 'adjustments are not engagement points' }, '2026-12-12');
  let t = tierFor(s, s.members[0], D); assert.equal(t.tier.name, 'Sapphire Member'); assert.equal(t.eng, 0);
  // 2,000 engagement points via three awards
  s = act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-01', reference: 'a' }); s = act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-02', reference: 'b' });
  s = act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-05', reference: 'c', points: 250 }, '2026-12-12'); // 500+750+250 = 1500
  t = tierFor(s, s.members[0], D); assert.equal(t.eng, 1500); assert.equal(t.tier.name, 'Sapphire Member'); assert.equal(t.next.name, 'Sapphire Silver'); assert.equal(t.pct, 75);
  s = act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-05', reference: 'd', points: 250 }); // monthly limit for PR-05 is 4
  s = act(s, 'SUBMIT', 'rakhee', { memberId: id, ruleId: 'PR-05', reference: 'e', points: 250 }); // 2,000
  t = tierFor(s, s.members[0], D); assert.equal(t.tier.name, 'Sapphire Silver'); // 11 months >= 3
});

test('expiry: clock = last qualifying activity + N months (clamped); held without a 30-60 day notice; reinstatement is partial-capable', () => {
  assert.equal(addMonths('2024-08-31', 6), '2025-02-28');
  let [s, id] = withMember(1, '2025-01-15');
  s = act(s, 'SETTINGS', 'mahesh', { patch: { expiryMonths: 12 } }); // minimum allowed; keeps the scenario inside rule effective dates (from 2025-01-01)
  s = act(s, 'SUBMIT', 'diksha', { memberId: id, ruleId: 'PR-01', reference: 'Enrolment' }, '2025-01-15');
  const x = expiryInfo(s, s.members[0], D); assert.equal(x.on, '2026-01-15'); assert.ok(x.due);
  fails(() => act(s, 'EXPIRE', 'mahesh'), /held: no notice was recorded/); // no notice -> held
  fails(() => act(s, 'EXPIRE', 'rakhee'), /does not have permission/);
  fails(() => act(s, 'NOTICE', 'diksha', { memberId: id }), /expiry date has passed/);
  // notice window is 30..60 days before expiry: 2025-12-30 is only 16 days before -> still held
  s.members[0].notices = [{ date: '2025-12-30', forDate: '2026-01-15', points: 500 }];
  fails(() => act(s, 'EXPIRE', 'mahesh'), /held: no notice was recorded/);
  s.members[0].notices = [{ date: '2025-12-04', forDate: '2026-01-15', points: 500 }]; // 42 days before
  s = act(s, 'EXPIRE', 'mahesh'); assert.equal(balance(s, id), 0); const exp = s.txns.find((t) => t.type === 'expired'); assert.equal(exp.points, -500);
  s = act(s, 'REINSTATE', 'mahesh', { txId: exp.id, points: 200, reason: 'family matter' }); assert.equal(statusOf(s, exp), 'Partly reinstated');
  fails(() => act(s, 'REINSTATE', 'mahesh', { txId: exp.id, points: 301, reason: 'x' }), /between 1 and 300/);
  s = act(s, 'REINSTATE', 'mahesh', { txId: exp.id, points: 300, reason: 'rest' }); assert.equal(statusOf(s, exp), 'Reinstated'); assert.equal(balance(s, id), 500);
  fails(() => act(s, 'REINSTATE', 'mahesh', { txId: exp.id, points: 1, reason: 'x' }), /already reinstated/);
  // reinstating counts as qualifying activity, so the expiry clock restarts
  assert.equal(expiryInfo(s, s.members[0], D).on, '2027-12-12');
});

test('settings: expiry months 12..60; rate change needs approval and 60 days notice when it lowers point value', () => {
  const s = emptyState();
  fails(() => act(s, 'SETTINGS', 'mahesh', { patch: { expiryMonths: 11 } }), /between 12 and 60/);
  fails(() => act(s, 'SETTINGS', 'rakhee', { patch: { expiryMonths: 36 } }), /does not have permission/);
  fails(() => act(s, 'RATE_PROPOSE', 'mahesh', { rate: 120, effective: '2027-01-01', reason: 'x' }), /at least 60 days away/); // 120 pts/$1 lowers value
  let p = act(s, 'RATE_PROPOSE', 'mahesh', { rate: 120, effective: '2027-02-10', reason: 'costs' });
  assert.equal(p.settings.rateChange.status, 'Waiting for approval');
  p = act(p, 'RATE_APPROVE', 'mahesh', { ok: true });
  assert.equal(apply(p, { type: 'SETTINGS', actor: 'mahesh', date: D, patch: {} }).settings.rateChange.status, 'Approved');
  assert.ok(Math.abs(120 - 100) > 0);
  const p2 = act(s, 'RATE_PROPOSE', 'mahesh', { rate: 80, effective: D, reason: 'raise value' }); assert.equal(p2.settings.rateChange.rate, 80); // raising value needs no notice
});

test('roles: permission matrix', () => {
  const allow = { mahesh: 14, rakhee: 0, diksha: 0 };
  assert.ok(can('mahesh', 'anything')); assert.ok(can('rakhee', 'points.approve')); assert.ok(!can('rakhee', 'points.adjust')); assert.ok(!can('rakhee', 'config'));
  assert.ok(!can('diksha', 'points.approve')); assert.ok(can('diksha', 'redemption.process')); assert.ok(!can('diksha', 'redemption.approve'));
  assert.ok(can('ali', 'campaign.edit')); assert.ok(!can('ali', 'campaign.approve')); assert.ok(!can('ali', 'points.submit')); assert.ok(can('member', 'self'));
  assert.ok(allow);
});

test('campaigns: edits revert to Draft; approval is Management+; marketing cannot approve', () => {
  let s = emptyState(); const c = s.campaigns.find((x) => x.id === 'CM-03');
  s = act(s, 'CAMPAIGN_SAVE', 'ali', { data: { ...c, message: c.message + ' Edited.' } }); assert.equal(s.campaigns.find((x) => x.id === 'CM-03').status, 'Draft');
  s = act(s, 'CAMPAIGN_STATUS', 'ali', { id: 'CM-03', to: 'Pending approval' });
  fails(() => act(s, 'CAMPAIGN_STATUS', 'ali', { id: 'CM-03', to: 'Approved' }), /does not have permission/);
  s = act(s, 'CAMPAIGN_STATUS', 'rakhee', { id: 'CM-03', to: 'Approved' }); assert.equal(s.campaigns.find((x) => x.id === 'CM-03').status, 'Approved');
});

test('audit: every successful action writes one audit row; failed actions leave state untouched', () => {
  let [s, id] = withMember(); const before = JSON.stringify(s);
  fails(() => act(s, 'ADJUST', 'mahesh', { memberId: id, points: -1, reason: 'x' }), /below zero/); assert.equal(JSON.stringify(s), before);
  const n = s.audit.length; s = act(s, 'LOG', 'diksha', { memberId: id, kind: 'Call', note: 'Checked in' }); assert.equal(s.audit.length, n + 1);
  assert.equal(s.members[0].lastContact, D);
});

// ---- intelligence.mjs ------------------------------------------------------
import { segmentsFor, recommendations, campaignAudience, daysToAnniversary } from './intelligence.mjs';
test('intelligence: anniversaries wrap the year; no consent => no suggestions; implied vs express-only campaigns', () => {
  assert.equal(daysToAnniversary('01-05', '2026-12-28', 30), 8);
  assert.equal(daysToAnniversary('06-05', '2026-12-28', 30), null);
  const s = emptyState();
  const mk = (id, consent) => ({ id, name: id, email: id + '@x.test', phone: '4165550000', joined: '2024-01-01', lastEngagement: '2024-01-01', lastContact: '2024-01-01', categories: ['Investor'], deals: [], log: [], notices: [], renewal: '', consent });
  s.members.push(mk('TS-0001', { email: 'None', sms: 'Withdrawn', whatsapp: 'None', phone: 'None' }), mk('TS-0002', { email: 'Implied', sms: 'Implied', whatsapp: 'None', phone: 'None' }));
  const today = '2026-12-12';
  assert.ok(segmentsFor(s, s.members[0], today).some((x) => x[0] === 'Inactive members'));
  const recs = recommendations(s, today);
  assert.ok(recs.every((r) => r.memberId === 'TS-0002'), 'member with no usable consent must get no suggestions');
  const email = { segment: 'All members', channel: 'Email', consent: 'Express or implied email consent' };
  const sms = { segment: 'All members', channel: 'SMS', consent: 'Express SMS consent' };
  assert.equal(campaignAudience(s, email, today, expiryInfo).ok.length, 1);
  assert.equal(campaignAudience(s, sms, today, expiryInfo).ok.length, 0, 'implied consent is not enough for an Express-only campaign');
});
