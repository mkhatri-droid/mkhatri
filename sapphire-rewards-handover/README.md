# Sapphire Rewards & Referral Intelligence – Claude Code handover package

Everything Claude Code needs to build the production app from the approved prototype without re-doing the planning. **Start with `CLAUDE.md`.**

```
CLAUDE.md                     master development instructions (read first)
docs/
  00-decisions.md             approved [A] / assumed [P] / recommended [R] / open [Q]
  01-business-rules.md        approved business rules (executable spec in reference/engine)
  02-architecture.md          technical architecture
  03-database-schema.md       schema, invariants, what to build on top
  04-follow-up-boss-integration.md
  05-ui-ux-spec.md            15 admin screens + client portal + tokens + a11y
  06-roles-permissions.md     roles, permission and page matrices, RLS scope
  07-compliance.md            compliance register CR-01..CR-14 and obligations
  08-security.md              security requirements
  09-roadmap.md               6 phases + engineering milestones
  10-testing-acceptance.md    test layers + acceptance criteria
  11-deployment.md            staged production deployment, rollback, go-live checklist
db/
  migrations/0001_schema.sql  0002_rls.sql  0003_seed_config.sql      (validated on PostgreSQL 16)
  tests/                      invariants.sql, stub-auth.sql
  gen-compliance-seed.mjs     regenerates the compliance seed block
reference/
  engine/                     engine.mjs, intelligence.mjs, seed.mjs, engine.test.mjs (15 tests)
  seed/                       JSON seed configuration + fub-mapping.json
  artifact/                   styles.css, ARTIFACT_SOURCE.md (what is / is not captured of the prototype)
.claude/commands/             /check-invariants, /port-rule, /open-questions
```

Quick check (no dependencies): `node --test reference/engine/engine.test.mjs`

## Read this before relying on the package
1. **Not included: the prototype's original minified `index.html`.** CSS, rules, seed data and specs are transcribed; see `reference/artifact/ARTIFACT_SOURCE.md` for how to add the original.
2. **"Approved" means approved in the artifact's own decision list (9 items).** Prototype assumptions (9) and open questions (9) are separated and labelled. Nothing has been reviewed by a lawyer or accountant.
3. **Time-sensitive:** Ontario's rewards-points consultation (proposes 36-month minimum expiry) closes **18 Dec 2026**; the approved rule is 24 months.
4. The SQL was validated on a local PostgreSQL 16 with a stub `auth` schema, not on a live Supabase project.
5. FUB custom-field names, reward suppliers, earning values and tier thresholds are illustrative.
