# The source artifact and what this package contains of it

| | |
|---|---|
| Title | "Sapphire Rewards" (browser tab); sub-title "Client loyalty and referral intelligence" |
| Artifact slug | `91094f2a-c8d1-49f2-a429-d21f9e7f0ad4` |
| Version used | `1797097905-120b` |
| URL | https://claude.ai/artifact/JumG4WUFiDkd5cBipvstbu (private to Mahesh; link fails for everyone else) |
| Form | a single `index.html`: minified React 18.3.1 bundle + the app's code, ~155 lines (long lines), fictional demo data, **localStorage only** (key `sapphire-rewards-demo-v1`), no server/auth/database |
| Note | A different artifact, "Team Sapphire · Lead Command Center (FUB)", exists separately and is **not** part of this package. If the intended source was a different artifact than the one above, say so before building. |

## What was captured in this package (and how faithfully)
| Part of the artifact | In this package | Fidelity |
|---|---|---|
| All CSS | `reference/artifact/styles.css` | verbatim copy |
| Business-rules engine (ledger, rules, tiers, expiry, redemptions, referrals, compliance gates, campaigns, settings, rate change) | `reference/engine/engine.mjs` | readable re-implementation of the artifact's reducers; same rules and error messages; 15 passing tests |
| Referral-intelligence segments/actions, campaign audiences | `reference/engine/intelligence.mjs` | re-implementation of `kr`/`Fp`/`_p` |
| Seed configuration (14 compliance records, 11 rules, 22 rewards, 12 campaigns, tiers, FUB mapping) | `reference/engine/seed.mjs`, `reference/seed/*.json` | transcribed |
| Screens, copy, workflows, roles, roadmap, architecture, costs, decisions | `docs/*.md` | transcribed/summarised |
| **The minified React bundle and the full original `index.html`** | **not included** | **missing** |
| The artifact's demo-data generator (28 fictional members etc.) | not included on purpose | production starts empty |

**Honest limitation:** the original file could be *read* in sections but not downloaded as a file in the environment this package was built in, and reproducing ~100+ KB of minified bundle by hand would risk silent corruption. The package therefore carries everything needed to rebuild the product (rules, data, copy, styles) but **not a byte-exact copy of the prototype's source**. Do not treat `engine.mjs` as a byte-for-byte port: when it matters, compare against the original running prototype.

## How to add the original file (recommended before building the UI)
1. Open the artifact in claude.ai while signed in as Mahesh and export/save its HTML (or ask Claude, in a session with access to that artifact, to write its `index.html` to disk).
2. Save it as `reference/artifact/original/index.html` (read-only reference; do not ship it).
3. Use it to (a) click through every screen to compare against `docs/05-ui-ux-spec.md`, (b) diff any behaviour you doubt against `engine.mjs`, (c) lift exact copy text.
4. If you find a difference between the original and this package, **the original prototype wins for behaviour; docs/00-decisions.md wins for approval status**. Record the finding in `docs/00-decisions.md`.

## Prototype facts worth remembering
- Fixed "today" floor 2026-12-12 (`SEED_TODAY`) so the demo is deterministic. Remove in production.
- The demo's FUB sync is simulated ("Simulated as sent"); no network calls exist.
- Hash routes `#executive-dashboard` etc. and a role/member switcher exist only for demonstration.
- Brand facts shown in the artifact: Team Sapphire | Sapphire Real Estate Inc., Brokerage; 7885 Tranmere Dr, Unit 1, Mississauga L5W 0B7; Mahesh Khatri (Broker of Record, Mortgage Agent Level 2, licence M12002403, Affinity Mortgages FSRA #13093); Rakhee Khatri (Sales Representative); 416-464-6568; teamsapphire.ca.
