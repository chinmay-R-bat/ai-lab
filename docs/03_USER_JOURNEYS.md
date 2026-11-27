# 03 — User journeys and workflows

## Journey A — Plan a known destination

1. User opens landing page.
2. Selects `Plan a trip`.
3. Chooses “I know my destination”.
4. Enters origin, destination, dates/duration, travellers, budget and scope.
5. Selects interests, pace, transport and optional constraints.
6. Reviews normalized trip request and notices about unavailable live data.
7. Starts generation.
8. Application retrieves places/route data where available; otherwise uses clearly marked demo/fallback data.
9. LLM creates structured candidate itinerary from retrieved facts and user preferences.
10. Deterministic engine computes budget and schedule, improves place order and checks feasibility.
11. User lands in trip workspace and sees warnings/assumptions.
12. User edits, saves, exports or shares.

```mermaid
flowchart TD
  A[Landing] --> B[Trip builder]
  B --> C[Review request]
  C --> D[Gather places and route data]
  D --> E[LLM proposes structured activities]
  E --> F[Deterministic budget and schedule engine]
  F --> G{Feasible?}
  G -->|Yes| H[Trip workspace]
  G -->|Partially| I[Show warnings and alternatives]
  I --> H
  H --> J[Edit / assistant / save / export]
```

## Journey B — Discover a destination

1. User opens Discover.
2. Enters origin, total budget/per-person budget, duration and interests.
3. Chooses optional domestic/international, travel radius or climate preference.
4. Application retrieves candidates from a configured source/catalog.
5. Candidate feasibility filters run before ranking.
6. Results show rationale, travel effort, estimated cost status and source/freshness.
7. User compares two or more destinations.
8. Selects one and continues to the trip builder with prefilled details.

```mermaid
flowchart TD
  A[Discover page] --> B[Enter origin, budget, days, interests]
  B --> C[Retrieve candidate destinations]
  C --> D[Normalize data and currency]
  D --> E[Feasibility filter]
  E --> F[Preference ranking]
  F --> G[Compare result cards]
  G --> H[Select destination]
  H --> I[Trip builder with prefilled destination]
```

## Journey C — Modify an itinerary using AI

1. User opens a saved trip.
2. Opens assistant and asks for a specific change.
3. Assistant receives only the necessary trip context and available provider facts.
4. LLM returns a structured patch proposal (add/remove/replace/reorder/edit fields).
5. Server validates patch schema and checks that protected user-approved activities are not accidentally removed.
6. Deterministic engine recalculates route, time and budget.
7. UI shows a before/after preview and warnings.
8. User applies or discards.
9. If applied, store a revision snapshot and update the trip.

```mermaid
sequenceDiagram
  actor User
  participant UI as Trip UI
  participant API as Next.js Route Handler
  participant AI as AI Provider Adapter
  participant Engine as Planning Engine
  participant DB as Repository/Database
  User->>UI: Ask for itinerary change
  UI->>API: Send instruction + trip id
  API->>DB: Load owned trip context
  API->>AI: Request structured patch
  AI-->>API: Patch proposal
  API->>Engine: Apply patch in memory and validate
  Engine-->>API: Updated draft + impact summary
  API-->>UI: Preview proposal
  User->>UI: Apply changes
  UI->>API: Confirm proposal
  API->>DB: Save revision and updated trip
  API-->>UI: Updated trip
```

## Journey D — Save and share

1. User chooses Share.
2. App explains that a read-only link will expose only selected trip fields.
3. User chooses whether to include budget and notes; private notes are excluded by default.
4. Server generates a cryptographically random token, stores only its hash, and returns the share URL once.
5. Recipient opens link and sees the read-only shared view.
6. Owner can revoke or expire the link.

## Journey E — Provider failure

1. A provider request times out, returns 429 or fails validation.
2. Adapter returns a typed `unavailable` result; it does not throw an opaque error through the whole UI.
3. App retries only when policy allows and uses cached data if still valid.
4. If mock/demo fallback exists, app labels it `Demo data`; otherwise shows missing information.
5. Planning engine completes only the tasks that remain safe to complete.
6. UI lists limitations and lets user retry.

## Core state transitions

Trip lifecycle: `draft → generating → generated → modified → archived` (plus an internal `failed` generation state). A generated trip can remain partially feasible with explicit warnings; do not encode all uncertainty as a binary failure.

Proposed AI edit lifecycle: `proposed → validated → applied` or `discarded`/`rejected`. An edit is not persisted as applied until the user confirms.
