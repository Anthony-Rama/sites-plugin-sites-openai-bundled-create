# Architecture and Design Decisions

## System context

Guardian Field Ledger translates a set of loosely related Bungie endpoints into one stable dashboard contract. The system has four boundaries:

1. The browser renders views, discovers linked public profiles, and derives an overall view from normalized responses.
2. The Worker validates input, orchestrates upstream calls, and handles partial failure.
3. The Bungie client sends the API key only from the server and resolves manifest hashes.
4. The snapshot repository stores a deliberately small time-series record in SQLite or D1.

The client loads linked profiles concurrently, keeps each normalized response keyed by Bungie's membership pair, and recalculates the active view locally when the user changes platform scope. Cross-save responses with the same character IDs are deduplicated before totals are combined. Platform-specific snapshot histories remain separate so the UI never presents a synthetic trend as stored fact.

```mermaid
sequenceDiagram
  participant Browser
  participant Worker
  participant Bungie
  participant Manifest
  participant Database

  Browser->>Worker: POST /api/stats
  Worker->>Worker: Validate membership identifiers
  par Public profile data
    Worker->>Bungie: Profile components
    Worker->>Bungie: Historical stats by mode
    Worker->>Bungie: Clan and linked profiles
  end
  Worker->>Manifest: Resolve equipment and activity hashes
  Worker->>Worker: Normalize into stable response model
  Worker->>Database: Insert deduplicated metric snapshot
  Worker->>Database: Read bounded history
  Worker-->>Browser: Dashboard model + request ID
```

## Data model

`guardian_profiles` keeps the latest public identity for a membership pair. Its composite primary key matches Bungie’s own `(membership_type, membership_id)` identity.

`profile_snapshots` stores only metrics used by the trend UI. The `(membership_type, membership_id, captured_at)` index directly supports the history query. Snapshots are recorded when tracked values change or when the most recent sample is six hours old, and only the newest 40 are retained.

`audit_events` records request ID, event type, subject key, outcome, duration, and allowlisted metadata. It intentionally excludes request bodies, API responses, credentials, and OAuth tokens.

## Resilience

The upstream profile request is required. Historical stats, clan, linked profiles, equipment resolution, recent activities, exotics, persistence, and auditing degrade independently. Optional failures add a user-facing warning or disappear from the response; a database outage cannot turn a valid Bungie response into a failed user request.

Requests to Bungie use a timeout and short in-process cache. Manifest entities use a longer cache because definitions are versioned and far less volatile than account state.

## Main tradeoffs

### Public read-only access instead of OAuth

Public profiles demonstrate integration and normalization without collecting authorization grants. Private inventory and account actions would require OAuth, encrypted token storage, explicit scopes, revocation, and stronger user identity controls. Keeping that boundary out of the first release reduces both risk and demo setup.

### Compact relational snapshots instead of raw JSON archives

Storing full Bungie responses would simplify replay, but it would increase retention risk, storage cost, and coupling to upstream schema changes. The repository stores only fields the product visualizes.

### Worker-compatible JavaScript instead of a larger framework

The product uses a small Worker entry point and browser module because its main complexity is integration and data modeling. The code remains deployable to an edge runtime and keeps the system easy to trace during a code review. A larger multi-team product could move the UI to a component framework without changing the API or repository contracts.

### SQLite locally and D1 when hosted

Both implementations use the same prepared-statement interface. This keeps local setup simple while preserving managed, durable storage in production. The local adapter is intentionally small and tested against the real repository path.

## Educational-technology analogy

The domain is Destiny, but the architecture maps directly to a student dashboard. Bungie profile, activity, clan, and manifest endpoints stand in for SIS, attendance, feedback, and directory systems. The normalization layer creates a stable internal model; the snapshot store enables longitudinal trends; the audit trail supports operational review. In a school context, the same design would add SSO, role-based authorization, field-level privacy rules, and retention policies before handling student records.
