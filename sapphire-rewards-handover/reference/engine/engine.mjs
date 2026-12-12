// Sapphire Rewards: reference rules engine
// -----------------------------------------------------------------------------
// A readable, framework-free port of the business logic embedded in the approved
// prototype artifact (artifact slug 91094f2a-c8d1-49f2-a429-d21f9e7f0ad4, version
// 1797097905-120b). Every rule, error message and edge case below is taken from
// that artifact. The production build MUST reproduce this behaviour on the
// server (Postgres functions / server actions) and MUST pass engine.test.mjs's
// scenarios when ported. Do not "improve" a rule here without a written decision
// in docs/00-decisions.md.
//
// The prototype kept all state in one JS object in the browser. In production
// the same rules run server-side against Postgres; this file is the executable
// specification, not the production code.
// -----------------------------------------------------------------------------

export const SEED_TODAY = '2026-12-12'; // prototype's fixed "today" floor

// ---- Reference lists --------------------------------------------------------
export const STAGES = [
  'Referral received', 'Consent verification', 'Initial contact', 'Qualified opportunity',
  'Consultation scheduled', 'Active client', 'Transaction in progress', 'Completed',
  'Long-term nurture', 'Closed or declined',
];
export const REAL_ESTATE_CATEGORIES = [
  'Residential buyer', 'Residential seller', 'Move-up buyer', 'First-time homebuyer',
  'Real estate investor', 'Commercial real estate',
];
export const MORTGAGE_CATEGORIES = [
  'Mortgage purchase', 'Mortgage refinance', 'Mortgage renewal', 'Second mortgage',
  'Commercial financing',
];
// Order shown in the "How can we help them?" dropdown
export const REFERRAL_CATEGORIES = [
  ...REAL_ESTATE_CATEGORIES.slice(0, 5), ...MORTGAGE_CATEGORIES.slice(0, 4),
  'Commercial real estate', 'Commercial financing',
];
// Rule categories that count toward tier progress ("engagement points").
// Referral, Mortgage and Transaction points NEVER count toward tiers.
export const ENGAGEMENT_CATEGORIES = ['Membership', 'Profile', 'Education', 'Community', 'Campaign'];

export const DEFAULT_TIERS = [
  { name: 'Sapphire Member',   minPoints: 0,    minMonths: 0,  benefits: 'Homeowner educational resources; Market updates; Home maintenance resources', status: 'Illustrative' },
  { name: 'Sapphire Silver',   minPoints: 2000, minMonths: 3,  benefits: 'Everything in Member; Invitations to educational and community events', status: 'Illustrative' },
  { name: 'Sapphire Gold',     minPoints: 3500, minMonths: 9,  benefits: 'Everything in Silver; Homeownership workshops; Access to approved rewards', status: 'Illustrative' },
  { name: 'Sapphire Platinum', minPoints: 5500, minMonths: 18, benefits: 'Everything in Gold; Personalized property market information', status: 'Illustrative' },
  { name: 'Sapphire Diamond',  minPoints: 8000, minMonths: 24, benefits: 'Everything in Platinum; Priority invitations to client appreciation events', status: 'Illustrative' },
];

// ---- Roles & permissions ----------------------------------------------------
export const ROLES = {
  mahesh: { name: 'Mahesh Khatri', title: 'Super Administrator' },
  rakhee: { name: 'Rakhee Khatri', title: 'Management' },
  diksha: { name: 'Diksha', title: 'Administration & Inside Sales' },
  ali:    { name: 'Ali', title: 'Marketing' },
  member: { name: 'Member', title: 'Client portal' },
};
// Super Administrator (mahesh) implicitly holds EVERY permission.
// Permission keys used by the engine (see docs/06-roles-permissions.md):
//   config, compliance, points.adjust, points.expire, points.reinstate  -> Super Admin only
//   points.approve, redemption.approve, campaign.approve, reports       -> + Management
//   member.edit, referral.edit, relationship, points.submit,
//   redemption.process, notice                                           -> + Management, + Admin
export const ROLE_PERMISSIONS = {
  rakhee: ['member.edit', 'referral.edit', 'relationship', 'reports', 'points.submit', 'points.approve',
    'redemption.approve', 'redemption.process', 'campaign.edit', 'campaign.approve', 'notice', 'outbox'],
  diksha: ['member.edit', 'referral.edit', 'relationship', 'points.submit', 'redemption.process', 'notice'],
  ali:    ['campaign.edit', 'campaign.report'],
  member: ['self'],
};
export const can = (actor, perm) => actor === 'mahesh' || (ROLE_PERMISSIONS[actor] || []).includes(perm);
const need = (ctx, perm) => {
  if (!can(ctx.actor, perm)) throw new Error(`${ROLES[ctx.actor]?.name || ctx.actor} does not have permission for this action.`);
};
export const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

// ---- Date helpers (UTC noon avoids DST drift) ------------------------------
const parse = (d) => new Date(d + 'T12:00:00Z');
const iso = (dt) => dt.toISOString().slice(0, 10);
export const addDays = (d, n) => { const x = parse(d); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
export const addMonths = (d, n) => { // clamps day-of-month (31 Jan + 1 month = 28/29 Feb)
  const x = parse(d); const day = x.getUTCDate();
  x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + n);
  const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(day, last)); return iso(x);
};
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const pad2 = (n) => String(n).padStart(2, '0');
// Prototype "today": real date, but never earlier than SEED_TODAY. Production: use real date in America/Toronto.
export const today = () => { const e = new Date(); const t = `${e.getFullYear()}-${pad2(e.getMonth() + 1)}-${pad2(e.getDate())}`; return t < SEED_TODAY ? SEED_TODAY : t; };

// ---- Points-to-dollar rate --------------------------------------------------
// Default 100 points = $1. A proposed rate change only applies once Approved and effective.
export const rateAt = (s, date) => {
  const c = s.settings.rateChange;
  return c && c.status === 'Approved' && c.effective <= date ? c.rate : s.settings.pointsPerDollar;
};
export const pointsToDollars = (s, pts, date = today()) => pts / rateAt(s, date); // internal estimate only, NOT an accounting figure

// ---- Ledger selectors -------------------------------------------------------
export const txnsFor = (s, memberId) => s.txns.filter((t) => t.memberId === memberId);
// Wallet balance = sum of every NON-pending ledger entry. Pending entries never count until approved.
export const balance = (s, memberId) => s.txns.reduce((a, t) => a + (t.memberId === memberId && t.type !== 'pending' ? t.points : 0), 0);
// The entry that references (reverses / approves / declines) transaction `id`
export const refOf = (s, id) => s.txns.find((t) => t.refTx === id);
export const isEarnType = (t) => ['earned', 'approved'].includes(t.type);
// Sum of reinstatements against an expired entry that have not themselves been reversed
export const reinstatedAgainst = (s, expiredId) =>
  s.txns.filter((t) => t.type === 'reinstated' && t.expiredTx === expiredId && !refOf(s, t.id)).reduce((a, t) => a + t.points, 0);

export function statusOf(s, t) {
  const r = refOf(s, t.id);
  if (t.type === 'pending') return r ? (r.type === 'approved' ? 'Approved' : 'Declined') : 'Awaiting approval';
  if (t.type === 'redeemed') { const rd = s.redemptions.find((x) => x.id === t.redemptionId); return rd ? rd.status : 'Posted'; }
  if (r && r.type === 'reversal') return 'Reversed';
  if (t.type === 'expired') { const re = reinstatedAgainst(s, t.id); return re ? (re >= -t.points ? 'Reinstated' : 'Partly reinstated') : 'Posted'; }
  return 'Posted';
}

export function walletSummary(s, memberId) {
  const list = txnsFor(s, memberId);
  let pending = 0, lifetime = 0, redeemed = 0, expired = 0, reinstated = 0, reserved = 0, engagement = 0;
  for (const t of list) {
    const rev = list.find((u) => u.refTx === t.id && u.type === 'reversal');
    if (t.type === 'pending' && !list.some((u) => u.refTx === t.id)) pending += t.points;
    if ((isEarnType(t) || (t.type === 'adjustment' && t.points > 0)) && !rev) {
      lifetime += t.points;
      if (isEarnType(t) && ENGAGEMENT_CATEGORIES.includes(t.category)) engagement += t.points;
    }
    if (t.type === 'redeemed' && !rev) {
      redeemed -= t.points;
      const rd = s.redemptions.find((x) => x.id === t.redemptionId);
      if (rd && ['Requested', 'Approved'].includes(rd.status)) reserved -= t.points;
    }
    if (t.type === 'expired') expired -= t.points;
    if (t.type === 'reinstated' && !rev) reinstated += t.points;
  }
  return { available: balance(s, memberId), pending, lifetime, redeemed, expired, reinstated, reserved, engagement };
}

// ---- Tiers ------------------------------------------------------------------
// A member holds the HIGHEST tier for which BOTH engagement points AND whole months of membership
// (days/30.4, floored) meet the thresholds. Progress % = min(points ratio, months ratio) toward next tier.
export function tierFor(s, member, date = today()) {
  const eng = walletSummary(s, member.id).engagement;
  const months = Math.floor(daysBetween(member.joined, date) / 30.4);
  let index = 0;
  s.tiers.forEach((t, i) => { if (eng >= t.minPoints && months >= t.minMonths) index = i; });
  const next = s.tiers[index + 1];
  const pct = next ? Math.min(100, Math.round(100 * Math.min(next.minPoints ? eng / next.minPoints : 1, next.minMonths ? months / next.minMonths : 1))) : 100;
  return { tier: s.tiers[index], index, next, pct, eng, months };
}

// ---- Expiry -----------------------------------------------------------------
// Last qualifying activity (configurable in settings.qualifying) starts the clock. Default: earning,
// redeeming, reinstating count. Event attendance and portal sign-in count only if switched on.
export function lastQualifying(s, member) {
  const q = s.settings.qualifying; let last = member.joined, why = 'Joined the program';
  const bump = (d, w) => { if (d > last) { last = d; why = w; } };
  for (const t of txnsFor(s, member.id)) {
    if (q.earn && isEarnType(t)) bump(t.date, 'Points earned');
    if (q.redeem && t.type === 'redeemed') bump(t.date, 'Points redeemed');
    if (q.reinstate && t.type === 'reinstated') bump(t.date, 'Points reinstated');
  }
  for (const l of member.log || []) {
    if (q.event && l.kind === 'Event') bump(l.date, 'Attended an event');
    if (q.portal && l.kind === 'Portal sign-in') bump(l.date, 'Portal sign-in');
  }
  return { last, why };
}
export function expiryInfo(s, member, date = today()) {
  const { last, why } = lastQualifying(s, member);
  const on = addMonths(last, s.settings.expiryMonths);
  const bal = balance(s, member.id);
  const left = daysBetween(date, on);
  const notice = (member.notices || []).filter((n) => n.forDate === on);
  return { last, why, on, bal, left, notice, due: bal > 0 && left <= 0 };
}
// Expiry is HELD (does not run) unless settings.requireNotice is off or a notice was recorded
// 30 to 60 days (inclusive) before the expiry date.
export const noticeOk = (s, info) => !s.settings.requireNotice || info.notice.some((n) => { const d = daysBetween(n.date, info.on); return d >= 30 && d <= 60; });

// ---- Compliance gates -------------------------------------------------------
const CLEARED = ['Approved', 'Approved with conditions'];
export const gatesCleared = (s, rule) => (rule.gates || []).every((id) => CLEARED.includes(s.compliance.find((c) => c.id === id)?.status));
export const ruleLive = (s, rule, date = today()) => rule.enabled && gatesCleared(s, rule) && rule.from <= date && (!rule.to || rule.to >= date);
export const ruleBlockReason = (s, rule, date = today()) => {
  const bad = (rule.gates || []).map((id) => s.compliance.find((c) => c.id === id)).filter((c) => !CLEARED.includes(c.status));
  if (bad.length) return `Blocked by compliance: ${bad.map((c) => `${c.id} is "${c.status}"`).join(', ')}.`;
  if (!rule.enabled) return 'This rule is switched off.';
  if (rule.from > date) return `This rule starts on ${rule.from}.`;
  if (rule.to && rule.to < date) return `This rule ended on ${rule.to}.`;
  return '';
};
export function referralRewardState(s, ref) {
  if (ref.awardTx) return 'Awarded';
  const line = MORTGAGE_CATEGORIES.includes(ref.category) ? 'mortgage' : 'real-estate';
  const rules = s.rules.filter((r) => r.kind === 'referral' && r.line === line);
  if (rules.some((r) => ruleLive(s, r))) return 'Eligible, awaiting approval';
  if (rules.flatMap((r) => r.gates).map((id) => s.compliance.find((c) => c.id === id)?.status).includes('Not permitted')) return 'Not permitted';
  return 'Disabled: compliance not approved';
}

// ---- Internals --------------------------------------------------------------
const audit = (s, ctx, what) => s.audit.unshift({ date: ctx.date, who: ROLES[ctx.actor]?.name || ctx.actor, what });
const nextId = (s, key, prefix, width = 4) => prefix + String(++s.seq[key]).padStart(width, '0');
const member = (s, id) => { const m = s.members.find((x) => x.id === id); assert(m, 'Member not found.'); return m; };

// Post ONE ledger entry. The ledger is append-only: nothing is ever updated or deleted.
// Invariant: balance after posting must never be below zero.
function post(s, ctx, e) {
  const before = balance(s, e.memberId);
  const posted = e.type !== 'pending';
  const after = before + (posted ? e.points : 0);
  assert(after >= 0, `This would take the balance below zero (${before.toLocaleString()} points available).`);
  const entry = {
    id: nextId(s, 'tx', 'TX-', 5), date: ctx.date, admin: ROLES[ctx.actor]?.name || ctx.actor, source: '', desc: '',
    ...e, before, after,
    expiryInfo: e.points > 0 && posted ? `Lapses after ${s.settings.expiryMonths} months with no qualifying activity` : 'Not applicable',
  };
  s.txns.push(entry); return entry;
}
function queueSync(s, ctx, memberId, kind, detail) {
  s.outbox.unshift({ id: nextId(s, 'ob', 'SYNC-'), date: ctx.date, memberId, kind, detail, status: 'Held for approval', attempts: 0 });
}
const reversedOrDeclined = (s, t) => { const r = refOf(s, t.id); if (!r) return false; if (r.type === 'reversal') return true; const r2 = refOf(s, r.id); return !!(r2 && r2.type === 'reversal'); };

// Validate an activity award; returns the idempotency key `memberId|ruleId|reference`.
function validateAward(s, ctx, m, rule, reference, points) {
  assert(ruleLive(s, rule, ctx.date), ruleBlockReason(s, rule, ctx.date));
  assert(reference?.trim(), 'Enter a reference (event name, date or record) so the same activity cannot be paid twice.');
  assert(Number.isInteger(points) && points > 0, 'Points must be a whole number above zero.');
  assert(points <= rule.max, `The maximum for "${rule.name}" is ${rule.max.toLocaleString()} points.`);
  const key = `${m.id}|${rule.id}|${reference.trim().toLowerCase()}`;
  const live = txnsFor(s, m.id).filter((t) => t.ruleId === rule.id && (t.type === 'pending' || t.type === 'earned') && !reversedOrDeclined(s, t));
  assert(!live.some((t) => t.key === key), 'Duplicate: these points were already awarded or are waiting for approval.');
  const inMonth = live.filter((t) => t.date.slice(0, 7) === ctx.date.slice(0, 7)).length;
  const inYear = live.filter((t) => t.date > addDays(ctx.date, -365)).length;
  assert(!rule.monthly || inMonth < rule.monthly, `Monthly limit reached (${rule.monthly}) for "${rule.name}".`);
  assert(!rule.annual || inYear < rule.annual, `Annual limit reached (${rule.annual}) for "${rule.name}".`);
  return key;
}
function award(s, ctx, m, rule, reference, points, extra = {}) {
  const key = validateAward(s, ctx, m, rule, reference, points);
  const tx = post(s, ctx, { memberId: m.id, points, type: rule.approval ? 'pending' : 'earned', ruleId: rule.id, category: rule.category, key, source: rule.name, desc: `${rule.name}: ${reference.trim()}`, ...extra });
  m.lastEngagement = ctx.date; return tx;
}
const emailOk = (v) => /^\S+@\S+\.\S+$/.test(v || '');
const last10 = (p) => p.replace(/\D/g, '').slice(-10);

// ---- Action reducer ---------------------------------------------------------
// Each action mutates a CLONE of state (see apply()). Throwing = rejected, state untouched.
export const actions = {
  MEMBER_SAVE(s, ctx) {
    need(ctx, 'member.edit'); const d = ctx.data;
    assert(d.name?.trim(), 'Name is required.');
    assert(emailOk(d.email), 'Enter a valid email address.');
    assert((d.phone || '').replace(/\D/g, '').length >= 10, 'Enter a phone number with at least 10 digits.');
    const dup = s.members.find((o) => o.id !== d.id && (o.email.toLowerCase() === d.email.toLowerCase() || last10(o.phone) === last10(d.phone)));
    assert(!dup, `Possible duplicate: ${dup?.name} (${dup?.id}) has the same email or phone.`);
    if (d.id) { Object.assign(member(s, d.id), d); audit(s, ctx, `Updated member ${d.id}`); }
    else {
      const m = { log: [], deals: [], mortgage: [], notices: [], categories: [], notes: '', fubId: '', joined: ctx.date, lastEngagement: ctx.date, lastContact: ctx.date, ...d, id: nextId(s, 'mem', 'TS-') };
      s.members.push(m); audit(s, ctx, `Registered member ${m.id} ${m.name}`);
      queueSync(s, ctx, m.id, 'Member enrolled', 'Add tag "Sapphire Rewards Member"'); ctx.newId = m.id;
    }
  },
  LOG(s, ctx) {
    need(ctx, 'relationship'); const m = member(s, ctx.memberId);
    assert(ctx.note?.trim(), 'Add a short note.');
    m.log.push({ date: ctx.date, kind: ctx.kind, note: ctx.note.trim() }); m.lastEngagement = ctx.date;
    if (['Call', 'WhatsApp', 'Meeting'].includes(ctx.kind)) m.lastContact = ctx.date;
    audit(s, ctx, `Logged ${ctx.kind} for ${m.id}`);
  },
  SUBMIT(s, ctx) { // submit an activity award (rule.approval => goes to "pending")
    need(ctx, 'points.submit'); const m = member(s, ctx.memberId); const rule = s.rules.find((r) => r.id === ctx.ruleId);
    assert(rule, 'Choose an activity.');
    assert(rule.kind !== 'referral', 'Referral points are awarded only from a referral record.');
    const tx = award(s, ctx, m, rule, ctx.reference, ctx.points ?? rule.points);
    audit(s, ctx, `${tx.type === 'pending' ? 'Submitted' : 'Awarded'} ${tx.points} pts to ${m.id} (${tx.id})`);
  },
  APPROVE(s, ctx) {
    need(ctx, 'points.approve');
    const p = s.txns.find((t) => t.id === ctx.txId && t.type === 'pending'); assert(p, 'Pending entry not found.');
    assert(!refOf(s, p.id), 'This entry has already been decided.');
    const rule = s.rules.find((r) => r.id === p.ruleId);
    assert(!rule || gatesCleared(s, rule), rule ? ruleBlockReason(s, rule, ctx.date) : ''); // compliance re-checked AT APPROVAL
    post(s, ctx, { memberId: p.memberId, points: p.points, type: 'approved', refTx: p.id, ruleId: p.ruleId, category: p.category, source: p.source, desc: `Approved: ${p.desc}`, referralId: p.referralId });
    audit(s, ctx, `Approved ${p.id}`);
  },
  DECLINE(s, ctx) {
    need(ctx, 'points.approve');
    const p = s.txns.find((t) => t.id === ctx.txId && t.type === 'pending');
    assert(p && !refOf(s, p.id), 'This entry has already been decided.');
    assert(ctx.reason?.trim(), 'A reason is required.');
    post(s, ctx, { memberId: p.memberId, points: 0, type: 'reversal', refTx: p.id, source: p.source, desc: `Declined: ${ctx.reason}` });
    audit(s, ctx, `Declined ${p.id}`);
  },
  ADJUST(s, ctx) {
    need(ctx, 'points.adjust'); member(s, ctx.memberId);
    assert(Number.isInteger(ctx.points) && ctx.points !== 0, 'Enter a whole number other than zero.');
    assert(ctx.reason?.trim(), 'A reason is required.');
    const tx = post(s, ctx, { memberId: ctx.memberId, points: ctx.points, type: 'adjustment', source: 'Manual adjustment', desc: ctx.reason.trim() });
    audit(s, ctx, `Adjustment ${tx.id} of ${ctx.points} pts on ${ctx.memberId}`);
  },
  REVERSE(s, ctx) {
    need(ctx, 'points.adjust'); const t = s.txns.find((x) => x.id === ctx.txId); assert(t, 'Transaction not found.');
    assert(['earned', 'approved', 'adjustment', 'reinstated'].includes(t.type), 'Only earned, approved, adjustment or reinstated entries can be reversed here. Cancel a redemption or reinstate an expiry instead.');
    assert(!refOf(s, t.id), 'This transaction has already been reversed.');
    assert(ctx.reason?.trim(), 'A reason is required.');
    post(s, ctx, { memberId: t.memberId, points: -t.points, type: 'reversal', refTx: t.id, source: 'Reversal', desc: `Reversal of ${t.id}: ${ctx.reason.trim()}` });
    audit(s, ctx, `Reversed ${t.id}`);
  },
  NOTICE(s, ctx) { // record that an expiry notice was sent (the send itself happens via FUB, outside the ledger)
    need(ctx, 'notice'); const m = member(s, ctx.memberId); const x = expiryInfo(s, m, ctx.date);
    assert(x.bal > 0, 'No points to expire.');
    assert(x.left > 0, 'The expiry date has passed. A notice sent now would not be in time.');
    assert(!x.notice.some((n) => n.date === ctx.date), 'A notice was already recorded today.');
    m.notices.push({ date: ctx.date, forDate: x.on, points: x.bal });
    audit(s, ctx, `Recorded expiry notice for ${m.id} (expires ${x.on})`);
    queueSync(s, ctx, m.id, 'Expiry notice', 'Add tag "Rewards Expiration Reminder"');
  },
  EXPIRE(s, ctx) { // batch run; Super Admin only
    need(ctx, 'points.expire'); let done = 0, held = 0;
    for (const m of s.members) {
      const x = expiryInfo(s, m, ctx.date); if (!x.due) continue;
      if (!noticeOk(s, x)) { held++; continue; }
      post(s, ctx, { memberId: m.id, points: -x.bal, type: 'expired', source: 'Inactivity expiry', desc: `Inactive since ${x.last}` }); done++;
    }
    assert(done + held > 0, 'No balances are due to expire today.');
    assert(done > 0, `${held} balance(s) are past the date but held: no notice was recorded 30 to 60 days before expiry.`);
    audit(s, ctx, `Expiry run: ${done} expired, ${held} held for missing notice`);
  },
  REINSTATE(s, ctx) {
    need(ctx, 'points.reinstate'); const e = s.txns.find((t) => t.id === ctx.txId && t.type === 'expired'); assert(e, 'Choose an expired entry.');
    const left = -e.points - reinstatedAgainst(s, e.id);
    assert(left > 0, 'These points were already reinstated.');
    assert(Number.isInteger(ctx.points) && ctx.points > 0 && ctx.points <= left, `Enter between 1 and ${left.toLocaleString()} points.`);
    assert(ctx.reason?.trim(), 'A reinstatement reason is required.');
    post(s, ctx, { memberId: e.memberId, points: ctx.points, type: 'reinstated', expiredTx: e.id, source: 'Reinstatement', desc: `Reinstated from ${e.id}: ${ctx.reason.trim()}` });
    audit(s, ctx, `Reinstated ${ctx.points} pts from ${e.id}`);
  },
  REF_SAVE(s, ctx) {
    const d = ctx.data;
    if (ctx.actor === 'member') assert(d.referrerId === ctx.self, 'You can only submit your own introductions.'); else need(ctx, 'referral.edit');
    member(s, d.referrerId);
    assert(d.category, 'Choose an opportunity type.');
    assert(d.consent, 'Confirm the person agreed to be contacted. Without that we cannot store their details.');
    assert(d.name?.trim(), "Enter the person's name.");
    assert(emailOk(d.email) || (d.phone || '').replace(/\D/g, '').length >= 10, 'Enter a valid email or phone number.');
    assert(!s.referrals.some((r) => r.category === d.category && r.stage !== 'Closed or declined' && ((d.email && r.email?.toLowerCase() === d.email.toLowerCase()) || (d.phone && r.phone === d.phone))), 'This person already has an open referral of this type.');
    const r = { ...d, id: nextId(s, 'ref', 'RF-'), date: ctx.date, stage: 'Referral received', consentVerified: false, assigned: d.assigned || 'Diksha', followUp: addDays(ctx.date, 1), outcome: 'Open', fubRef: '', value: 0, history: [{ date: ctx.date, stage: 'Referral received' }], source: d.source || (ctx.actor === 'member' ? 'Client portal' : 'Team entry') };
    s.referrals.unshift(r); audit(s, ctx, `Referral ${r.id} received from ${r.referrerId}`);
    queueSync(s, ctx, r.referrerId, 'Referral received', 'Add tag "Referral Received"');
  },
  REF_UPDATE(s, ctx) {
    need(ctx, 'referral.edit'); const r = s.referrals.find((x) => x.id === ctx.id); assert(r, 'Referral not found.');
    const patch = { ...ctx.patch };
    if (patch.stage && patch.stage !== r.stage) {
      const i = STAGES.indexOf(patch.stage); const verified = patch.consentVerified ?? r.consentVerified;
      assert(verified || i <= 1 || patch.stage === 'Closed or declined', 'Verify consent to contact before moving past "Consent verification".');
      r.history.push({ date: ctx.date, stage: patch.stage });
      if (patch.stage === 'Completed') patch.outcome = patch.outcome && patch.outcome !== 'Open' ? patch.outcome : 'Transaction completed';
      if (patch.stage === 'Closed or declined' && (!patch.outcome || patch.outcome === 'Open')) patch.outcome = 'Closed without transaction';
    }
    Object.assign(r, patch); audit(s, ctx, `Updated referral ${r.id}${ctx.patch.stage ? ` to "${r.stage}"` : ''}`);
  },
  REF_AWARD(s, ctx) { // referral reward; goes to approval; needs live rule + consent (+ disclosure for mortgage)
    need(ctx, 'points.submit'); const r = s.referrals.find((x) => x.id === ctx.id); assert(r, 'Referral not found.');
    assert(!r.awardTx, 'This referral has already been rewarded.');
    const line = MORTGAGE_CATEGORIES.includes(r.category) ? 'mortgage' : 'real-estate';
    const rule = s.rules.find((x) => x.kind === 'referral' && x.line === line && ruleLive(s, x, ctx.date));
    if (!rule) { const any = s.rules.find((x) => x.kind === 'referral' && x.line === line); throw new Error(ruleBlockReason(s, any, ctx.date)); }
    assert(r.consentVerified, 'Verify consent before any reward.');
    assert(line !== 'mortgage' || r.disclosure, 'A mortgage referral needs the written referrer disclosure recorded first (O. Reg. 407/07).');
    const tx = award(s, ctx, member(s, r.referrerId), rule, r.id, rule.points, { referralId: r.id });
    r.awardTx = tx.id; audit(s, ctx, `Referral reward ${tx.id} submitted for ${r.id}`);
  },
  REDEEM(s, ctx) {
    if (ctx.actor === 'member') assert(ctx.memberId === ctx.self, 'You can only redeem your own points.'); else need(ctx, 'redemption.process');
    const m = member(s, ctx.memberId); const w = s.rewards.find((x) => x.id === ctx.rewardId); assert(w, 'Choose a reward.');
    assert(w.approval === 'Illustrative' || w.approval === 'Approved', 'This reward has not been approved.');
    assert(w.available && w.stock > 0, 'This reward is out of stock or unavailable.');
    assert(!s.redemptions.some((x) => x.memberId === m.id && x.rewardId === w.id && ['Requested', 'Approved'].includes(x.status)), 'There is already an open request for this reward.');
    const bal = balance(s, m.id); assert(bal >= w.points, `Not enough points: ${w.points.toLocaleString()} needed, ${bal.toLocaleString()} available.`);
    const id = nextId(s, 'red', 'RD-'); w.stock--;
    s.redemptions.unshift({ id, memberId: m.id, rewardId: w.id, reward: w.name, points: w.points, value: w.value, delivery: w.delivery, date: ctx.date, status: 'Requested', notes: '', fulfilled: '', history: [{ date: ctx.date, status: 'Requested', who: ROLES[ctx.actor].name }] });
    post(s, ctx, { memberId: m.id, points: -w.points, type: 'redeemed', redemptionId: id, source: 'Redemption', desc: `Reserved for ${w.name} (${id})` }); // POINTS ARE RESERVED AT REQUEST
    m.lastEngagement = ctx.date; audit(s, ctx, `Redemption ${id} requested by ${m.id}`);
    queueSync(s, ctx, m.id, 'Redemption pending', 'Add tag "Rewards Redemption Pending"');
  },
  RED_STATUS(s, ctx) {
    const r = s.redemptions.find((x) => x.id === ctx.id); assert(r, 'Request not found.');
    const flow = { Requested: ['Approved', 'Declined', 'Cancelled'], Approved: ['Fulfilled', 'Cancelled'], Fulfilled: [], Declined: [], Cancelled: [] };
    assert(flow[r.status].includes(ctx.to), `A ${r.status.toLowerCase()} request cannot move to ${ctx.to.toLowerCase()}.`);
    if (ctx.actor === 'member') assert(r.memberId === ctx.self && ctx.to === 'Cancelled' && r.status === 'Requested', 'You can only cancel your own request while it is waiting for review.');
    else need(ctx, ctx.to === 'Approved' || ctx.to === 'Declined' ? 'redemption.approve' : 'redemption.process');
    assert(ctx.to !== 'Declined' || ctx.note?.trim(), 'Give a reason for declining.');
    r.status = ctx.to; if (ctx.note) r.notes = (r.notes ? r.notes + ' | ' : '') + ctx.note;
    if (ctx.to === 'Fulfilled') r.fulfilled = ctx.date;
    r.history.push({ date: ctx.date, status: ctx.to, who: ROLES[ctx.actor].name });
    if (ctx.to === 'Declined' || ctx.to === 'Cancelled') { // restore points + stock via an offsetting ledger entry
      const orig = s.txns.find((t) => t.redemptionId === r.id && t.type === 'redeemed');
      post(s, ctx, { memberId: r.memberId, points: r.points, type: 'reversal', refTx: orig.id, redemptionId: r.id, source: 'Redemption restored', desc: `Points restored: ${r.id} ${ctx.to.toLowerCase()}` });
      const w = s.rewards.find((x) => x.id === r.rewardId); if (w) w.stock++;
    }
    audit(s, ctx, `Redemption ${r.id} ${ctx.to.toLowerCase()}`);
  },
  RED_NOTE(s, ctx) {
    need(ctx, 'redemption.process'); const r = s.redemptions.find((x) => x.id === ctx.id);
    r.notes = (r.notes ? r.notes + ' | ' : '') + ctx.note; if (ctx.escalate) r.escalated = true;
    audit(s, ctx, `${ctx.escalate ? 'Escalated' : 'Noted'} ${r.id}`);
  },
  RULE_SAVE(s, ctx) {
    need(ctx, 'config'); const d = ctx.data;
    assert(d.name?.trim(), 'Activity name is required.');
    assert(!/review|testimonial|rating/i.test(d.name + ' ' + d.category), 'Points can never be awarded for reviews, ratings or testimonials.');
    assert(d.points > 0 && d.max >= d.points, 'Points must be above zero and no higher than the maximum.');
    assert(d.from, 'Set an effective date.');
    const existing = s.rules.find((r) => r.id === d.id);
    const rule = { ...(existing || { gates: [], kind: 'activity' }), ...d, id: d.id || nextId(s, 'rule', 'PR-', 2) };
    if (!existing) { // new Referral/Transaction/Mortgage rules are born disabled and gated
      const g = []; if (['Referral', 'Transaction', 'Mortgage'].includes(rule.category)) { g.push(rule.category === 'Mortgage' ? 'CR-02' : 'CR-01'); rule.enabled = false; } rule.gates = g;
    }
    assert(!rule.enabled || gatesCleared(s, rule), ruleBlockReason(s, rule, ctx.date));
    existing ? Object.assign(existing, rule) : s.rules.push(rule); audit(s, ctx, `Saved rule ${rule.id}`);
  },
  RULE_TOGGLE(s, ctx) {
    need(ctx, 'config'); const r = s.rules.find((x) => x.id === ctx.id);
    if (!r.enabled) assert(gatesCleared(s, r), ruleBlockReason(s, { ...r, enabled: true }, ctx.date));
    r.enabled = !r.enabled; audit(s, ctx, `${r.enabled ? 'Enabled' : 'Disabled'} rule ${r.id}`);
  },
  REWARD_SAVE(s, ctx) {
    need(ctx, 'config'); const d = ctx.data;
    assert(d.name?.trim(), 'Name is required.'); assert(d.value > 0, 'Retail value must be above zero.');
    assert(d.points > 0, 'Points required must be above zero.'); assert(d.stock >= 0, 'Stock cannot be negative.');
    const w = s.rewards.find((x) => x.id === d.id);
    w ? Object.assign(w, d) : s.rewards.push({ ...d, id: nextId(s, 'rw', 'RW-', 2) }); audit(s, ctx, `Saved reward ${d.name}`);
  },
  TIER_SAVE(s, ctx) {
    need(ctx, 'config'); const { index, data } = ctx;
    assert(data.minPoints >= 0 && data.minMonths >= 0, 'Requirements cannot be negative.');
    const lo = s.tiers[index - 1], hi = s.tiers[index + 1];
    assert(!lo || data.minPoints >= lo.minPoints, `Needs at least as many points as ${lo?.name}.`);
    assert(!hi || data.minPoints <= hi.minPoints, `Cannot need more points than ${hi?.name}.`);
    Object.assign(s.tiers[index], data); audit(s, ctx, `Updated tier ${s.tiers[index].name}`);
  },
  CAMPAIGN_SAVE(s, ctx) {
    need(ctx, 'campaign.edit'); const d = ctx.data;
    assert(d.name?.trim() && d.message?.trim(), 'Name and message are required.');
    const c = s.campaigns.find((x) => x.id === d.id);
    c ? Object.assign(c, d, { status: 'Draft' }) : s.campaigns.push({ ...d, id: nextId(s, 'cm', 'CM-', 2), status: 'Draft', metrics: null }); // ANY edit returns a campaign to Draft
    audit(s, ctx, `Saved campaign ${d.name} as draft`);
  },
  CAMPAIGN_STATUS(s, ctx) {
    need(ctx, ctx.to === 'Approved' ? 'campaign.approve' : 'campaign.edit'); const c = s.campaigns.find((x) => x.id === ctx.id);
    c.status = ctx.to; audit(s, ctx, `Campaign ${c.id} set to ${ctx.to}`);
  },
  COMPLIANCE_SAVE(s, ctx) {
    need(ctx, 'compliance'); const d = ctx.data;
    assert(d.activity?.trim(), 'Describe the proposed activity.');
    if (CLEARED.includes(d.status)) {
      assert(d.reviewer?.trim(), 'Name the reviewing professional.'); assert(d.approvalDate, 'Enter the approval date.');
      assert(d.status !== 'Approved with conditions' || d.restrictions?.trim(), 'List the conditions.');
    }
    const c = s.compliance.find((x) => x.id === d.id);
    c ? Object.assign(c, d) : s.compliance.push({ ...d, id: 'CR-' + pad2(s.compliance.length + 1) });
    for (const r of s.rules) if (r.enabled && !gatesCleared(s, r)) r.enabled = false; // changing a record can SWITCH OFF dependent rules
    audit(s, ctx, `Compliance ${d.id || 'new'} set to "${d.status}"`);
  },
  SETTINGS(s, ctx) {
    need(ctx, 'config'); const p = ctx.patch;
    if (p.expiryMonths !== undefined) assert(Number.isInteger(p.expiryMonths) && p.expiryMonths >= 12 && p.expiryMonths <= 60, 'Choose between 12 and 60 months.');
    Object.assign(s.settings, p); audit(s, ctx, `Settings changed: ${Object.keys(p).join(', ')}`);
  },
  RATE_PROPOSE(s, ctx) {
    need(ctx, 'config'); assert(ctx.rate > 0, 'Enter a rate above zero.'); assert(ctx.reason?.trim(), 'A reason is required.');
    assert(ctx.effective >= ctx.date, 'The effective date cannot be in the past.');
    const cur = rateAt(s, ctx.date); assert(ctx.rate !== cur, 'That is already the current rate.');
    // More points per $1 = each point is worth LESS. That needs >= 60 days notice.
    assert(ctx.rate < cur || ctx.effective >= addDays(ctx.date, 60), 'This lowers what each point is worth. Choose a date at least 60 days away so members get notice.');
    s.settings.rateChange = { rate: ctx.rate, effective: ctx.effective, reason: ctx.reason, status: 'Waiting for approval' };
    audit(s, ctx, `Proposed rate ${ctx.rate} points per $1 from ${ctx.effective}`);
  },
  RATE_APPROVE(s, ctx) {
    need(ctx, 'config'); const c = s.settings.rateChange; assert(c && c.status === 'Waiting for approval', 'Nothing to approve.');
    if (ctx.ok) { const old = s.settings.pointsPerDollar; c.status = 'Approved'; audit(s, ctx, `Approved rate change ${old} to ${c.rate} from ${c.effective}`); }
    else { s.settings.rateChange = null; audit(s, ctx, 'Rejected rate change'); }
  },
  DISMISS(s, ctx) { // relationship-suggestion state (Open / Done / Dismissed + reason + note)
    need(ctx, 'relationship'); s.recs[ctx.key] = { ...(s.recs[ctx.key] || {}), ...ctx.patch, date: ctx.date, who: ROLES[ctx.actor].name };
    audit(s, ctx, `Updated recommendation ${ctx.key}`);
  },
  OUTBOX(s, ctx) { // sync-queue approval (prototype only simulates; production sends to Follow Up Boss)
    need(ctx, 'outbox'); const o = s.outbox.find((x) => x.id === ctx.id); o.attempts++; o.status = ctx.to;
    audit(s, ctx, `${o.id}: ${ctx.to}`);
  },
  PREFS(s, ctx) { // member self-service communication preferences
    assert(ctx.actor === 'member' && ctx.memberId === ctx.self, 'You can only change your own preferences.');
    const m = member(s, ctx.memberId); Object.assign(m.consent, ctx.consent); m.channel = ctx.channel;
    audit(s, ctx, `Member ${m.id} updated communication preferences`);
  },
};

// Apply one action to a clone of state. Throws on rule violation; returns the new state.
export function apply(state, action) {
  const next = structuredClone(state); const ctx = { ...action };
  assert(actions[ctx.type], 'Unknown action ' + ctx.type);
  actions[ctx.type](next, ctx);
  if (ctx.newId) action.newId = ctx.newId;
  return next;
}

// ---- Fresh (empty) production state ----------------------------------------
import { COMPLIANCE_REGISTER, EARNING_RULES, REWARD_CATALOGUE, CAMPAIGNS } from './seed.mjs';
export function emptyState() {
  return {
    seq: { tx: 0, mem: 0, ref: 0, red: 0, ob: 0, rule: EARNING_RULES.length, rw: REWARD_CATALOGUE.length, cm: CAMPAIGNS.length },
    members: [], txns: [], referrals: [], redemptions: [], audit: [], outbox: [], recs: {},
    tiers: structuredClone(DEFAULT_TIERS),
    settings: { pointsPerDollar: 100, expiryMonths: 24, requireNotice: true, rateChange: null,
      qualifying: { earn: true, redeem: true, reinstate: true, event: false, portal: false }, programName: 'Sapphire Rewards' },
    compliance: structuredClone(COMPLIANCE_REGISTER), rules: structuredClone(EARNING_RULES),
    rewards: structuredClone(REWARD_CATALOGUE), campaigns: structuredClone(CAMPAIGNS),
  };
}
