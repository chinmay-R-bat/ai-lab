# 04 — Technical architecture

## 1. Final architecture decision

Use a **Next.js modular monolith** for the MVP. The application runs as one project and uses Next.js server capabilities as its backend-for-frontend. Do not introduce a separate Python/FastAPI service now; it adds another runtime, deployment concern and integration boundary without being necessary for the first version.

### Stack

| Layer | Selected technology | Reason |
|---|---|---|
| Framework | Next.js App Router | Full-stack React app; server components and route handlers |
| Language | TypeScript strict | Shared domain types and safer refactoring |
| Runtime | Current supported Node.js LTS | Compatible with current Next.js requirements |
| Styling | Tailwind CSS | Fast responsive design system |
| UI primitives | shadcn/ui + Radix/Base UI primitives as supported by current setup | Accessible, composable components; code lives in repo |
| Icons | Lucide React | Consistent icon system |
| Forms | React Hook Form + Zod | Schema-driven accessible forms and validation |
| Database/Auth | Supabase Postgres + Supabase Auth | Free-tier starting point; PostgreSQL and RLS |
| Maps | MapLibre GL JS | Open-source map renderer; tile/style source configured separately |
| Charts | Recharts or simple SVG/CSS | Budget visualization; use sparingly |
| Date utilities | date-fns (or native Intl where sufficient) | Date formatting and manipulation |
| Testing | Vitest + React Testing Library; Playwright for end-to-end | Domain and workflow validation |
| PDF | Print stylesheet + browser print / Save as PDF | No paid PDF API required |

Pin actual package versions when scaffolding. Use official current installation docs rather than copying historical version numbers into package files.

## 2. High-level architecture

```mermaid
flowchart TD
  U[Browser: Next.js UI] --> R[Next.js Route Handlers / Server Actions]
  R --> S[Application Services]
  S --> D[Domain Engines]
  S --> P[Provider Adapters]
  S --> DB[Repository Layer]
  D --> V[Validation and Feasibility]
  P --> AI[LLM Provider]
  P --> GEO[Geocoding / Places]
  P --> ROUTE[Routing Provider]
  P --> WEATHER[Weather Provider]
  P --> FX[Currency Provider]
  UIMap[MapLibre Client Map] --> TILE[Configured Map Style / Tile Source]
  DB --> SB[Supabase Postgres + Auth]
```

## 3. Application layers

### A. Presentation layer

- Next.js App Router pages/layouts.
- Server components for initial data and static content.
- Client components for interactive forms, map, timeline reordering, tabs and assistant drawer.
- No direct calls from UI to secret-protected providers.

### B. HTTP/application layer

Route Handlers validate request identity and payload, call an application service, and return typed response envelopes. Keep route handlers thin.

Suggested endpoints:

| Method + path | Purpose |
|---|---|
| `POST /api/destinations/search` | Search candidate destinations |
| `POST /api/places/search` | Search attractions for a destination/coordinate area |
| `POST /api/trips/generate` | Generate and validate a trip draft |
| `GET /api/trips/[id]` | Load owned trip |
| `PATCH /api/trips/[id]` | Update trip metadata/preferences |
| `POST /api/trips/[id]/revalidate` | Recalculate feasibility after edit |
| `POST /api/trips/[id]/assistant` | Produce structured assistant answer/proposed patch |
| `POST /api/trips/[id]/apply-proposal` | Apply a validated user-approved change |
| `POST /api/trips/[id]/share` | Create share link |
| `DELETE /api/trips/[id]/share/[shareId]` | Revoke share link |
| `GET /api/share/[token]` | Return safe read-only shared trip |

Add endpoints only when needed; do not build every route in a single initial pass.

### C. Application services

- `TripGenerationService`
- `DestinationDiscoveryService`
- `ItineraryEditService`
- `TripSharingService`
- `TripExportService` (mostly print route/client)

Services orchestrate providers, domain logic and repositories.

### D. Domain layer (provider-independent)

- `BudgetEngine`
- `ScheduleEngine`
- `RouteSequencer`
- `FeasibilityValidator`
- `DestinationRanker`
- `ItineraryPatchApplier`

This layer must run in unit tests without network calls.

### E. Provider layer

Define TypeScript interfaces, typed results and adapters:
- `AIProvider`
- `GeocodingProvider`
- `PlacesProvider`
- `RoutingProvider`
- `WeatherProvider`
- `CurrencyProvider`
- `MapStyleConfig` (map tile/style source is not the same as a routing API)

Implement `Mock*Provider` first. Add real adapters only after provider policies/keys are confirmed. Never import a vendor SDK throughout the app; only adapter modules should know vendor-specific response shapes.

Phase 4 real-data adapters use Open-Meteo geocoding and weather, OpenStreetMap Overpass for mapped attraction metadata, OpenRouteService/HEIGIT matrix and directions, Frankfurter reference currency rates, and MapLibre with a configurable OpenFreeMap-style URL. All external HTTP calls use server route handlers or server-only provider modules. Public providers are cached and labelled for attribution, limits and fallback behavior. The key-bearing OpenRouteService adapter never exposes its credential to browser bundles.

**Selected AI gateway: OpenRouter.** `OpenRouterAIProvider` is selected only by server-side AI routes through the AI application service. It uses `POST /chat/completions` at `OPENROUTER_BASE_URL`, with `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` read only on the server. `AI_PROVIDER=mock` is the default. Live inference additionally requires `OPENROUTER_LIVE_ENABLED=true`, a configured server-side key and model, `OPENROUTER_POLICY_REVIEWED=true`, a current disclosure acknowledgement, and an explicit per-page user selection. There is no live request on page load or from automated tests.

The adapter sends `provider.data_collection: "deny"` on every request and fails closed if the provider cannot honor it. It validates structured output with Zod, bounds requests/responses and timeouts, maps authentication, credit, rate-limit, timeout and malformed-response failures, and does not log prompts or upstream response bodies. It never retries by dropping the data-policy field. Dynamic aliases such as `openrouter/free` and `openrouter/auto` are refused for live use; choose and review a specific model slug because the router alias can choose different downstream providers. Record the returned model and downstream provider where available; do not assume the same provider is selected on later calls.

Itinerary AI selects only opaque keys for supplied provider candidates and proposes day grouping/order. Wayfinder resolves keys against the server-side candidate list, rejects unknown/duplicate/out-of-range selections, derives explanatory rationale from source data and user interests, then deterministically recalculates route, schedule, budget and feasibility. Provider failures yield a labelled deterministic itinerary fallback with the original safe failure code. Assistant edits remain allow-listed patches that require user approval and full revalidation.

### F. Persistence layer

- Trip features use an asynchronous repository contract. Demo mode selects `LocalTripRepository`; cloud mode calls server API routes backed by `SupabaseTripRepository` and the authenticated user's SSR client.
- Server identity comes from Supabase `auth.getClaims()`; `getSession()` alone is not authorization. `src/proxy.ts` refreshes cookie sessions using `@supabase/ssr`; each protected route/page independently verifies the user and RLS remains the data boundary.
- The `trips.current_snapshot` JSONB value is the complete validated `StructuredTripDraft`. Relational destination/day/item/leg/budget tables support querying and RLS; `trip_revisions` stores each validated snapshot. The snapshot is the round-trip compatibility source.
- Demo mode uses seeded/local data and remains the default. Cloud mode never clears localStorage; structured local trips are previewed, validated and explicitly imported.
- Cloud writes go through owner-scoped routes and the atomic `save_trip_snapshot` RPC. Expected timestamps detect stale writes. The planning engine remains independent of the selected storage provider.
- `share_links` stores only a SHA-256 token hash. A single fixed-search-path `SECURITY DEFINER` resolver returns a restricted projection for an active token; it grants no general anonymous table access.

### G. Authentication and runtime modes

- `APP_MODE=demo` is the default and requires no Supabase values. `APP_MODE=supabase` enables account routes when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are configured.
- Sign-up, sign-in, email verification, recovery and password reset use Supabase Auth in the browser client. Auth callback exchange, protected data access and server rendering use the cookie-based SSR client.
- The publishable key is suitable for browser use only alongside the database's explicit grants and RLS policies. Ordinary operations do not use a service-role/secret key.
- Deployment remains deferred. Auth redirect allowlists and email-delivery configuration are manual Supabase project setup.

## 4. Suggested source structure

```text
src/
  app/
    (marketing)/page.tsx
    discover/page.tsx
    plan/new/page.tsx
    trips/page.tsx
    trips/[tripId]/page.tsx
    share/[token]/page.tsx
    auth/sign-in/page.tsx
    auth/sign-up/page.tsx
    settings/page.tsx
    api/...
  components/
    layout/
    forms/
    destinations/
    itinerary/
    budget/
    maps/
    assistant/
    shared/
    ui/                    # shadcn-generated local components
  features/
    discovery/
    trip-builder/
    trip-workspace/
    assistant/
    sharing/
  lib/
    env/
    supabase/
    validation/
    dates/
    money/
    errors/
  domain/
    types/
    budget/
    schedule/
    routing/
    feasibility/
    discovery/
    patches/
  services/
    trip-generation.service.ts
    discovery.service.ts
    itinerary-edit.service.ts
    sharing.service.ts
  providers/
    ai/
    geocoding/
    places/
    routing/
    weather/
    currency/
  repositories/
    interfaces/
    supabase/
    demo/
  data/
    demo/
  styles/
  tests/
```

Adapt exact folder placement to Next.js route conventions after scaffold, but preserve the separation of concerns.

## 5. Data flow: generate an itinerary

1. Parse request with Zod; normalize date, currency and budget scope.
2. Resolve origin/destination to coordinates (if possible).
3. Retrieve candidate attractions and metadata; store source/status/timestamp.
4. Retrieve route matrix or pairwise travel estimates for candidate locations within provider limits.
5. Retrieve relevant weather only if dates fall within provider forecast horizon and user enabled it.
6. Ask AI to rank/recommend from the supplied candidate data and produce a structured draft. Do not ask AI to invent places or prices.
7. Validate AI schema.
8. Domain engines calculate daily schedules, route order, monetary totals and constraints.
9. If impossible, create explicit warnings and alternative options; do not keep retrying blindly.
10. Return `TripDraft` with provenance and warnings. Persist only after successful creation/explicit user action as defined by the feature flow.

## 6. State management

- Server data: fetch through server components/route handlers; use request-level caching only where safe.
- Forms: React Hook Form.
- Local interactive editor state: React state or a small feature-local store. Do not introduce a global state library until real shared-state needs are demonstrated.
- URL state: filters/tabs where shareable and useful.
- Draft persistence: temporary local/session storage only with explicit privacy understanding; signed-in trip persistence belongs in Supabase.

## 7. Error handling and resilience

Use typed provider result states: `success`, `partial`, `unavailable`, `rate_limited`, `timeout`, `invalid_response`. Include source and fetched timestamp. Retry only idempotent reads, with bounded backoff and provider-specific limits. Cache appropriate lookups. Do not retry non-idempotent mutation automatically.

The UI should still show the itinerary timeline without maps. If routing is missing, say travel times are unavailable and show no precise duration rather than inventing it. A separately marked rough estimate may be used only if methodology is disclosed.

## 8. Development and quality tooling

- ESLint and TypeScript checks.
- Prettier optional, but establish formatting rules once.
- Vitest for domain unit tests.
- Playwright for major browser workflows.
- `.env.local` for local secrets; `.env.example` contains keys only, no secrets.
- No deployment/CI/CD configuration until requested.

## 9. Future extraction path

If sophisticated multi-day optimization later needs OR-Tools or heavier geo-processing, extract only the optimization module behind a typed internal interface. A Python service is a future option, not a required MVP dependency.
