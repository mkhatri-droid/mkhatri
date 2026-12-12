// Referral Intelligence + campaign audience logic, ported from the approved prototype
// (functions kr / Fp / Zo / As / Is / _p in the artifact). Pure functions, no I/O.
// Principle (approved): suggestions come only from membership, dates and recorded activity.
// No sensitive personal characteristics, no hidden score. Suggestions are for a PERSON to act on; nothing is auto-sent.
import { daysBetween, addMonths } from './engine.mjs';

export const SEGMENTS = [
  'Past buyers', 'Past sellers', 'Mortgage clients', 'Upcoming mortgage renewals', 'Move-up prospects',
  'Potential investors', 'Long-term homeowners', 'Highly engaged members', 'Inactive members',
  'Previous referrers', 'Community ambassadors', 'Clients requiring follow-up',
];

// "Active" = any engagement (lastEngagement, else joined) within the last 365 days.
export const isActive = (m, date) => daysBetween(m.lastEngagement || m.joined, date) <= 365;

// Days until the next occurrence of an MM-DD date (birthday/anniversary) if within `within` days, else null.
export function daysToAnniversary(mmdd, date, within) {
  if (!mmdd) return null;
  const y = +date.slice(0, 4);
  for (const yr of [y, y + 1]) {
    const d = daysBetween(date, `${yr}-${mmdd}`);
    if (d >= 0 && d <= within) return d;
  }
  return null;
}

// Segments a member belongs to, each with the human-readable reason shown in the UI. A member can be in several.
export function segmentsFor(s, m, date) {
  const cats = m.categories || [];
  const refs = s.referrals.filter((r) => r.referrerId === m.id).length;
  const purchase = (m.deals || []).find((d) => d.type === 'Purchase');
  const recent = (m.log || []).filter((l) => daysBetween(l.date, date) <= 365);
  const events = (m.log || []).filter((l) => l.kind === 'Event').length;
  const out = []; const add = (seg, why) => out.push([seg, why]);
  if (purchase) add('Past buyers', 'Has a recorded purchase');
  if ((m.deals || []).some((d) => d.type === 'Sale')) add('Past sellers', 'Has a recorded sale');
  if (cats.includes('Mortgage client')) add('Mortgage clients', 'Tagged as a mortgage client');
  if (m.renewal && daysBetween(date, m.renewal) >= 0 && daysBetween(date, m.renewal) <= 180) add('Upcoming mortgage renewals', `Renewal in ${daysBetween(date, m.renewal)} days`);
  if (cats.includes('Move-up buyer')) add('Move-up prospects', 'Client category recorded as move-up buyer');
  if (cats.includes('Investor')) add('Potential investors', 'Client category recorded as investor');
  if (purchase && daysBetween(purchase.date, date) >= 7 * 365) add('Long-term homeowners', `Bought ${Math.floor(daysBetween(purchase.date, date) / 365)} years ago`);
  if (recent.length >= 5) add('Highly engaged members', `${recent.length} activities in the last 12 months`);
  if (!isActive(m, date)) add('Inactive members', 'No engagement in 12 months');
  if (refs) add('Previous referrers', `${refs} referral(s) on record`);
  if (refs >= 2 || events >= 8) add('Community ambassadors', refs >= 2 ? `${refs} referrals` : `${events} events attended`);
  const since = daysBetween(m.lastContact || m.joined, date);
  if (since > 120) add('Clients requiring follow-up', `Last personal contact ${since} days ago`);
  return out;
}

// Recommended actions. A member appears ONLY if at least one channel has Express/Implied consent
// (order of preference: whatsapp, sms, email, phone); "Withdrawn"/"None" on everything => no suggestions at all.
// pri 1 = most urgent. state/note/reason come from s.recs[key] (DISMISS action); dismissal requires a reason.
export function recommendations(s, date) {
  const rows = [];
  for (const m of s.members) {
    const via = ['whatsapp', 'sms', 'email', 'phone'].filter((c) => ['Express', 'Implied'].includes(m.consent[c]));
    if (!via.length) continue;
    const push = (k, action, reason, pri) => rows.push({ key: `${m.id}:${k}`, memberId: m.id, name: m.name, action, reason, pri, via: via.join(', ') });
    const segs = segmentsFor(s, m, date); const names = segs.map((x) => x[0]); const why = (n) => segs.find((x) => x[0] === n)[1];
    if (names.includes('Upcoming mortgage renewals')) push('renewal', 'Provide mortgage renewal information', `Renewal date ${m.renewal} is ${daysBetween(date, m.renewal)} days away.`, 1);
    const b = daysToAnniversary(m.birthday, date, 30);
    if (b != null) push('birthday', 'Make a birthday call', `Birthday in ${b} day(s).`, 1);
    const p = (m.deals || []).find((d) => d.type === 'Purchase'); const a = p && daysToAnniversary(p.date.slice(5), date, 30);
    if (a != null && p) push('anniv', 'Make a home anniversary call', `Purchase anniversary in ${a} day(s).`, 2);
    if (names.includes('Inactive members')) push('reconnect', 'Reconnect with an inactive client', 'No engagement recorded for more than 12 months.', 2);
    else if (names.includes('Clients requiring follow-up')) push('update', 'Send a helpful market update', `Last personal contact was ${daysBetween(m.lastContact, date)} days ago.`, 3);
    if (names.includes('Long-term homeowners')) push('value', 'Offer a property value update', why('Long-term homeowners') + '.', 3);
    if (names.includes('Highly engaged members')) push('event', 'Invite to an educational event', why('Highly engaged members') + '.', 3);
    if (names.includes('Potential investors')) push('article', 'Share a relevant educational article', 'Recorded as an investor client.', 3);
  }
  return rows.map((r) => { const o = s.recs[r.key] || {}; return { ...r, action: o.action || r.action, state: o.state || 'Open', dismissReason: o.reason, note: o.note }; })
    .sort((x, y) => x.pri - y.pri || x.name.localeCompare(y.name));
}

// ---- Campaign audiences (campaigns are PLAN/DRAFT only: the system never sends) --------------------
export const AUDIENCE_SEGMENTS = {
  'All members': () => true,
  'Joined in last 90 days': (s, m, d) => daysBetween(m.joined, d) <= 90,
  'Birthday in next 30 days': (s, m, d) => daysToAnniversary(m.birthday, d, 30) != null,
  'Home anniversary in next 30 days': (s, m, d) => (m.deals || []).some((x) => x.type === 'Purchase' && daysToAnniversary(x.date.slice(5), d, 30) != null),
  'Renewal within 180 days': (s, m, d) => segmentsFor(s, m, d).some((x) => x[0] === 'Upcoming mortgage renewals'),
  'Points expiring within 90 days': (s, m, d, expiryInfo) => { const x = expiryInfo(s, m, d); return x.bal > 0 && x.left > 0 && x.left <= 90; },
  ...Object.fromEntries(['Highly engaged members', 'Long-term homeowners', 'Inactive members'].map((n) => [n, (s, m, d) => segmentsFor(s, m, d).some((x) => x[0] === n)])),
};
export const CHANNEL_KEY = { Email: 'email', WhatsApp: 'whatsapp', SMS: 'sms', 'Telephone follow-up': 'phone' };
// Who may be contacted: consent for the campaign's channel must be Express, or Implied unless the campaign's own
// consent requirement says "Express <channel> consent" (e.g. "Express SMS consent", "Express WhatsApp consent").
export function campaignAudience(s, c, date, expiryInfo) {
  const all = s.members.filter((m) => (AUDIENCE_SEGMENTS[c.segment] || AUDIENCE_SEGMENTS['All members'])(s, m, date, expiryInfo));
  const k = CHANNEL_KEY[c.channel];
  const ok = all.filter((m) => m.consent[k] === 'Express' || (m.consent[k] === 'Implied' && !/^Express [A-Za-z]+ consent$/.test(c.consent) && !/^Express WhatsApp/.test(c.consent)));
  return { all, ok };
}
// Production must additionally exclude: anonymized members, people tagged "TSF - Stop All Contact" in FUB, Withdrawn on any channel used.
