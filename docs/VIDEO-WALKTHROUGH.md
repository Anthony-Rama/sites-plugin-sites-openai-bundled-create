# Technical Portfolio Video — 7–8 Minute Script

Suggested filename: `RAMA_ANTHONY Technical Portfolio Video.mp4`

## 0:00–0:30 — Product problem

“Guardian Field Ledger is a full-stack analytics application that combines multiple Bungie API surfaces into one stable, accessible dashboard. I chose the domain because it resembles an institutional data problem: identity, activity, inventory, and reference data live in separate systems, and the user needs one coherent view plus longitudinal trends.”

Start on the empty launch screen, search a public Bungie name, and point out that the dashboard defaults to Overall. Toggle between Overall and one linked platform to show that every visible total, roster, activity, and collection is recalculated without another request. Then briefly click Progress, Gear, Activity, and Collections.

## 0:30–1:45 — System context and architecture

Show the Mermaid diagram in `README.md` or `docs/ARCHITECTURE.md`.

“The browser only talks to same-origin Worker endpoints. The Worker validates the request, keeps the API key server-side, fans out to public profile, historical stats, clan, linked-profile, and manifest endpoints, then normalizes those responses into a stable dashboard model. The client deduplicates cross-save character sets and derives the selected scope from normalized profiles. A repository stores compact snapshots in SQLite locally and D1 when hosted.”

State the tradeoffs:

- Public read-only access keeps the first release low-risk; OAuth is a deliberate future boundary.
- Compact snapshots reduce privacy and schema-coupling risk compared with raw API archives.
- Optional integrations and storage degrade independently, so users still get useful data during partial failure.

Connect it to Riverdale:

“The same architecture maps to a student dashboard that combines SIS, attendance, feedback, and directory systems. In that domain I would add SSO, role-based access, field-level privacy, and explicit retention rules.”

## 1:45–5:30 — Deep code review

Open `src/data/snapshot-repository.mjs`.

### Data modeling

Show `snapshotMetrics()` and `fingerprintMetrics()`.

“This is the data-minimization boundary. Only metrics the UI actually visualizes are allowed into storage. The fingerprint gives the persistence policy a stable comparison without saving a raw payload.”

Show `shouldPersistSnapshot()`.

“A changed profile is saved immediately. An unchanged profile is sampled after six hours. This avoids turning every refresh into a meaningless time-series point.”

### Query safety and performance

Show `saveProfileSnapshot()` and `getProfileHistory()`.

“All values are bound through prepared statements. The history query is bounded to 40 rows and backed by a composite index ordered around the actual lookup: membership type, membership ID, and capture time.”

Show the Drizzle schema and generated migration.

“The typed schema is the source of truth, and the migration is generated and checked in for repeatable deployment.”

### Error handling and observability

Open `handleStats()` in `src/worker.mjs`.

“Every profile read receives a request ID. Required profile failure stops the request, while clan, manifest, history, and storage failures degrade independently. Audit writes are best-effort so telemetry cannot break the primary user workflow.”

Show `sanitizeAuditMetadata()`.

“Audit metadata is an allowlist. Even if a caller accidentally passes an API key or full payload, those fields are discarded.”

### Testability

Show `test/snapshot-repository.test.mjs`, then run `npm test`.

“The policy functions are pure and unit-tested. The repository also runs end-to-end against a real temporary SQLite database, which catches SQL and ordering errors that mocks would miss.”

## 5:30–7:15 — AI audit and critical analysis

Open `docs/AI-AUDIT.md`.

“I used AI as a reviewer, not as an authority. It made three meaningful recommendations.”

1. “It suggested storing raw Bungie payloads for replay. I rejected that because it increases retention risk and upstream schema coupling. Request IDs plus selected metrics are sufficient here.”
2. “It suggested making audit writes best-effort. I accepted that because an observability outage should not block a valid read-only profile request.”
3. “It suggested deduplicating snapshots and testing the policy. I accepted that, implemented a six-hour sampling rule and a 40-snapshot cap, and verified it with both unit and SQLite integration tests.”

Optional fourth point:

“The review also caught that inline meter styles had weakened the Content Security Policy. I replaced them with native progress elements and restored a self-only style policy.”

## 7:15–7:45 — Closing

Return to the Progress tab.

“This project demonstrates the full path from external APIs to validation, normalization, persistent data modeling, accessible visualization, testing, auditing, and deployment. The domain is a game, but the engineering decisions are directly applicable to secure school operations and student-facing dashboards.”

## Recording checklist

- Use a public Destiny profile and never display `.env`, the API key, or OAuth credentials.
- Keep the architecture diagram and code font large enough to read.
- Show one successful live lookup and one test run.
- Do not spend time scrolling through every UI panel; prioritize architecture and the repository module.
- Keep the final recording between five and ten minutes.
