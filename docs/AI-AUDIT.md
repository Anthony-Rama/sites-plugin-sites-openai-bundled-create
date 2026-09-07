# AI Audit and Critical Analysis

## Scope

The review focused on `src/data/snapshot-repository.mjs`, the module responsible for data minimization, snapshot policy, prepared queries, retention, and audit-event persistence. Recommendations were evaluated against the product’s public-data scope and the requirement that analytics storage must not make live profile reads less reliable.

## Recommendation 1: Store the full Bungie response for replay and debugging

**Decision: Rejected.**

Raw responses would make incident replay easier, but they add fields the product does not need, increase storage and privacy risk, and couple the database to Bungie’s evolving schema. The accepted design uses `snapshotMetrics()` as an explicit allowlist and stores only the values shown in trend views. Request IDs and sanitized audit events provide enough operational traceability for this release.

## Recommendation 2: Make audit writes best-effort

**Decision: Accepted.**

Auditability matters, but an observability outage should not turn a successful read-only Bungie request into a user-facing failure. The Worker calls the repository through `safeAudit()`, which records success and failure outcomes while containing storage errors. This tradeoff is documented and would be paired with external monitoring in production.

## Recommendation 3: Deduplicate snapshots and test the retention policy

**Decision: Accepted.**

Writing on every dashboard refresh would create noisy, low-value history and unnecessary database load. `shouldPersistSnapshot()` records changed metrics immediately and unchanged metrics after six hours. A per-profile cap retains the newest 40 snapshots. Unit tests cover first-write, changed-state, unchanged-window, and periodic-sample behavior, plus a real SQLite integration path.

## Additional review outcome: tighten Content Security Policy

The first visualization implementation used inline width styles for meters, which required `style-src 'unsafe-inline'`. That was replaced with native `progress` elements, image nodes, and SVG presentation attributes. The final policy restores `style-src 'self'`.

## What the AI did not decide

The tool produced recommendations; the developer retained responsibility for scope, threat-model assumptions, data-retention choices, and verification. Suggestions were accepted only when they improved the stated product goals without expanding sensitive data handling.

