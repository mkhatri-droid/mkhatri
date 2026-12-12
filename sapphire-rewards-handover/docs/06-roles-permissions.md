# 06 · User roles and permissions

Source: artifact System Settings → "Team roles and permissions" and `Os` page-access table [A for the matrix as built; Q4 open for Rakhee]. DB: `role_permissions` (seeded in `0002_rls.sql`) mirrors `ROLE_PERMISSIONS` in `engine.mjs`. Enforce **server-side**; hide UI as a convenience only.

## Roles
| Role key | Person | Title | `app_role` |
|---|---|---|---|
| mahesh | Mahesh Khatri | Super Administrator (all permissions, implicit) | `super_admin` |
| rakhee | Rakhee Khatri | Management | `management` |
| diksha | Diksha | Administration & Inside Sales | `admin` |
| ali | Ali | Marketing | `marketing` |
| member | client | Client portal (own data only) | `member` |

## Permission matrix
| Permission | Mahesh | Rakhee | Diksha | Ali | Member |
|---|:-:|:-:|:-:|:-:|:-:|
| config (rules, rewards, tiers, settings, rate) | ✔ | | | | |
| compliance (approval register) | ✔ | | | | |
| points.adjust (adjustments, reversals) | ✔ | | | | |
| points.expire (run expiry) | ✔ | | | | |
| points.reinstate | ✔ | | | | |
| points.approve (approve/decline pending) | ✔ | ✔ | | | |
| points.submit | ✔ | ✔ | ✔ | | |
| redemption.approve | ✔ | ✔ | | | |
| redemption.process | ✔ | ✔ | ✔ | | |
| member.edit | ✔ | ✔ | ✔ | | |
| referral.edit | ✔ | ✔ | ✔ | | |
| relationship (log, recommendations) | ✔ | ✔ | ✔ | | |
| notice (record expiry notice) | ✔ | ✔ | ✔ | | |
| campaign.edit | ✔ | ✔ | | ✔ | |
| campaign.approve | ✔ | ✔ | | | |
| campaign.report | ✔ | ✔ | | ✔ | |
| reports | ✔ | ✔ | | | |
| outbox (approve FUB sync) | ✔ | ✔ | | | |
| self (own profile/points/referrals/redemptions/prefs) | | | | | ✔ |

Note: the page-access table lets Ali open Reports & Analytics, but only 3 reports (Campaign performance, Program engagement, Reward popularity). The Dashboard, Members, Referrals, Points, Redemptions, Tiers, Intelligence, CRM Integration are **not** available to Ali.

## Page access
| Page | Mahesh | Rakhee | Diksha | Ali | Member |
|---|:-:|:-:|:-:|:-:|:-:|
| Executive Dashboard, Members, Referral Management, Points Management, Redemption Requests, Loyalty Tiers, Referral Intelligence, CRM Integration | ✔ | ✔ | ✔ | | |
| Rewards Catalogue | ✔ | ✔ | ✔ | ✔ | |
| Campaigns | ✔ | ✔ | | ✔ | |
| Reports & Analytics | ✔ | ✔ | | ✔ (3 reports) | |
| Compliance Centre, Implementation Roadmap | ✔ | ✔ | | | |
| System Settings | ✔ | | | | |
| Client Portal | preview | preview | preview | | ✔ (own) |

(Rakhee can read the Compliance Centre but only Mahesh holds `compliance` to edit.)

## Data scope (RLS) [R]
- Staff (super_admin, management, admin): all members/ledger/referrals/redemptions (read). Compliance register: super_admin + management only. Marketing: campaigns, rules, rewards, tiers (no member/ledger/referral PII). Member: own `members`, `ledger_entries`, `referrals` (as referrer), `redemptions`, `member_log`.
- No write policies anywhere; every write is a server action/RPC that re-checks `app.has_perm()`.
- Separation of duties to preserve: the person who submits points (Diksha) cannot approve them; adjustments/reinstatements/expiry only Mahesh.
