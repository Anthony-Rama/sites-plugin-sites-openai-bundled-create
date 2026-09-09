# Guardian Field Ledger

Guardian Field Ledger is a full-stack Destiny 2 analytics application. It safely aggregates public Bungie API data, resolves manifest hashes into human-readable gear and activity details, and stores compact profile snapshots so players can see how their account changes over time.

[![CI](https://github.com/Anthony-Rama/guardian-field-ledger/actions/workflows/ci.yml/badge.svg)](https://github.com/Anthony-Rama/guardian-field-ledger/actions/workflows/ci.yml)

[Open the live application](https://guardian-field-ledger.anthony-rama-6394.chatgpt.site/)

![Guardian Field Ledger](public/og.png)

The project applies production-oriented patterns used in operational dashboards: multiple upstream data sources, data normalization, durable history, visualization, privacy-aware auditing, graceful degradation, and accessible interaction.

## Product capabilities

- Search once by Bungie name and automatically discover public linked platforms.
- Start with a cross-platform overall view, then recalculate every dashboard surface instantly for a selected platform.
- Cancel superseded searches and ignore stale responses during rapid input changes.
- View character power, play time, equipped gear, exotics, clan, collections, records, and activity history.
- Resolve item and activity hashes through the Destiny manifest.
- Deduplicate cross-save character sets before aggregating mode-specific historical statistics.
- Persist deduplicated progress snapshots in SQLite locally and Cloudflare D1 when hosted.
- Visualize power, triumph, raid-clear, and PvE-kill trends.
- Record sanitized operational audit events without storing API keys or full upstream payloads.
- Attach request IDs and server timing to every response for production diagnostics.
- Respect reduced-motion preferences while using state-driven transitions for loading, filtering, and result entry.
- Continue serving live profile data if persistence or audit storage is unavailable.

## Architecture

```mermaid
flowchart LR
  U[Browser] -->|same-origin JSON| W[Worker API]
  W -->|X-API-Key server-side| B[Bungie REST API]
  W -->|hash resolution| M[Destiny Manifest]
  W --> N[Normalization and validation]
  N --> R[Snapshot repository]
  R --> D[(SQLite locally / D1 hosted)]
  D -->|time-series history| W
  W --> U
```

The browser never receives the Bungie API key. The Worker validates all identifiers, applies timeouts, normalizes inconsistent upstream response shapes, and returns a stable product-specific contract. Persistence sits behind a repository interface using prepared statements, so the request handler does not depend on database details.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the detailed data flow and design tradeoffs.

## Local development

Requirements: Node.js 24 or newer and a Bungie API key.

```sh
npm install
npm run dev
```

Create `.env` from `.env.example` and set:

```txt
BUNGIE_API_KEY=your_key_here
BUNGIE_MANIFEST_LOCALE=en
```

The local server uses `work/guardian-ledger.sqlite`, which is ignored by git. The hosted application uses the logical `DB` D1 binding declared in `.openai/hosting.json`.

## Validation

```sh
npm test
npm run db:generate
npm run build
npm audit --omit=dev
```

The tests cover input validation, Bungie stat aggregation, derived values, audit redaction, snapshot policy, and a real SQLite repository round trip.

## API surface

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/search` | POST | Resolves a Bungie name to public Destiny memberships. |
| `/api/stats` | POST | Aggregates, normalizes, snapshots, and returns a Guardian profile. |
| `/api/history` | GET | Returns a bounded profile snapshot timeline. |

## Security and privacy

- Secrets stay in environment variables and server-side headers.
- The API is same-origin and read-only; no equip, transfer, or account mutation endpoints exist.
- Content Security Policy restricts scripts and styles to the application origin.
- Request bodies and identifiers are bounded and validated before reaching Bungie or SQLite.
- Database operations use prepared statements.
- Audit metadata is allowlisted; arbitrary payloads and credentials are dropped.
- Stored snapshots contain selected public metrics, not raw API responses.
- Snapshot retention is capped at 40 records per profile.

OAuth is intentionally left as a documented extension point. It would be required for private inventory or account actions and should be implemented with encrypted server-side token storage, explicit scopes, state/PKCE validation, and user-visible revocation.

## Project documentation

- [Architecture and tradeoffs](docs/ARCHITECTURE.md)
- [Security and accessibility review](docs/SECURITY.md)
- [AI audit with accepted and rejected recommendations](docs/AI-AUDIT.md)

## Project status

Guardian Field Ledger is an independent fan project and is not affiliated with or endorsed by Bungie. Destiny and related names are trademarks of their respective owners.
