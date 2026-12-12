# 08 · Security requirements

Items from the artifact's architecture tab are **[A]**; everything else is **[R]** (recommended by this handover, needs Mahesh's sign-off but should be treated as the default bar for a system holding client PII and a points ledger).

## Authentication and authorization
- [A] Supabase Auth. **Members:** email one-time link/OTP. **Staff: multi-factor mandatory** (TOTP/passkey); no staff account without MFA enrolled; enforce AAL2 in middleware and in RLS helper for staff routes.
- [A] Row-Level Security: members read only their own rows. [R] RLS enabled **and forced** on every table; `anon` has no table privileges; `authenticated` has `select` only (already in `0002_rls.sql`). No write policies – writes only via server code with the service role or `SECURITY DEFINER` RPCs that check `app.has_perm()`.
- [R] The role switch in the prototype is a demonstration, **not security**. Role always derived server-side from `profiles`; never trust a client-sent role/member id. Every server action starts with `requirePermission(perm)` and, for member actions, asserts `memberId === session.memberId`.
- [R] Session: short-lived JWT, refresh rotation, secure+HttpOnly+SameSite cookies, idle timeout for staff (30 min), re-auth for Super Admin actions (adjust, reverse, expire, reinstate, compliance, settings, rate approval).
- [R] No shared logins. Offboarding: disable `profiles` row + revoke sessions same day.

## Secrets and keys
- [A] FUB API key in **server secrets only**, never in the browser. [R] Supabase service-role key only on the server (never `NEXT_PUBLIC_*`); separate keys per environment; rotation procedure documented; secret scanning (gitleaks) in CI; `.env*` in `.gitignore`; no secrets in logs.
- [R] Least-privilege: FUB key from a dedicated FUB user/system; Vercel/Supabase org access limited, MFA on all.

## Input, output and web security
- [A] "Input checks on the server, rate limits on sign-in and forms, HTTPS only, dependency updates monthly." [R] Validate every server action input with Zod schemas derived from the rules; reject unknown fields; parameterised queries only.
- [R] CSRF protection (Server Actions origin checks / double-submit), strict CSP (no inline script; nonce), `X-Frame-Options: DENY`, HSTS, Referrer-Policy, Permissions-Policy; cookies `Secure`.
- [A] **CSV export injection guard**: any exported cell beginning with `= + - @` or tab that is not a plain number is prefixed with `'` (port `Mp` from the artifact: `/^[=+\-@\t]/` and not `/^-?\d+(\.\d+)?$/`). Apply to every CSV export and test it.
- [R] Escape all user-provided text (React default); no `dangerouslySetInnerHTML`; reward images: upload to private storage, validate type/size, re-encode (prototype resized to 480×270 JPEG).
- [R] Rate limits: sign-in/OTP (per IP + per email), referral form, redemption requests, CSV import; bot protection (Turnstile) on public forms.
- [R] CSV import: max 100 rows (prototype); strip formulas; duplicates checked; never auto-grant consent (consent = None).

## Data protection
- [A] Collect only what's needed; record consent with date and source; named privacy contact; process for access, correction and deletion; confirm where data is stored.
- [R] Encrypt in transit (TLS) and at rest (Supabase default); restrict DB direct access (IP allow-list/SSL only); PII minimisation (birthday MM-DD; no financial/health details in free-text fields – UI warns); notes field is personal data → included in access requests.
- [R] Deletion = anonymisation procedure (ledger kept for retention duty), logged.
- [R] Never send ledger entries, notes or financial details to FUB (A).
- [R] Logs/analytics must not contain PII (member names/emails) – use ids.

## Integrity
- [A] Insert-only ledger; unique award key; DB check against negative balance; append-only audit log kept ≥ 6 years. [R] DB roles cannot UPDATE/DELETE ledger/audit even for app roles (triggers + revoked privileges); idempotency keys on every write endpoint and FUB event; one transaction per action (ledger + audit + outbox).
- [R] Monthly reconciliation job: sum(ledger) per member = `member_balances`; outstanding points = sum; alert Diksha/Mahesh on mismatch.
- [A] Audit entry records who, when, before/after (`audit_log`). Include request id and IP.

## FUB integration security [A]
Verify `FUB-Signature` on every webhook (constant-time compare), reject replays (store event ids), answer within 10 s; HTTPS only; idempotency per event; suppression of deleted / "TSF - Stop All Contact" people; fake-FUB tests for bad signature.

## Operations
- [A] Daily backups; **quarterly restore test**; monthly ledger export stored separately. [R] Backups encrypted, access-controlled; restore-test evidence kept.
- [A] Dependencies updated monthly. [R] `npm audit`/Dependabot + lockfile; SAST (CodeQL) in CI.
- [R] Incident response: contact list, breach assessment steps (PIPEDA breach-of-security-safeguards reporting duty), rollback runbook (`docs/11`).
- [R] Security/privacy review before phase 3 sign-off (roadmap gate) – including an authenticated penetration-style test of RLS with two member accounts.
