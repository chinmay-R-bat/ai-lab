# 13 — Known issues and verification log

This log separates code/test evidence from browser and provider verification. Unit tests do not resolve browser-only issues.

## Outstanding Phase 4 items

| ID | Area | Known status | Evidence and next verification |
|---|---|---|---|
| P4-UI-01 | Discover styling | Discover rendered with the existing Wayfinder styles in the local browser. Other routes have not been rechecked in this pass. | 2026-12-02 browser observation: `/discover` loaded with the expected page layout, typography, controls and responsive-width content. |
| P4-UI-02 | City search | Bengaluru search completed and selection worked; the reported stuck-loading state did not reproduce. | 2026-12-02 browser observation: search returned a Bengaluru result and the user could select it. Existing request tests cover success, empty/unavailable, malformed responses, timeout and abort. |
| P4-MAP-01 | MapLibre | Fixed and visually verified in the local browser. | The initial browser pass reproduced a blank basemap and `Worker failed to load`. Configured MapLibre to use its bundled Next.js worker asset. After hot reload, Bengaluru street tiles, map controls and attribution rendered. Added a worker URL regression test. |
| P4-OVERPASS-01 | Overpass | Neither tested public endpoint has demonstrated reliable availability from the current network. This does not establish permanent unavailability. | See the dated results below. Keep `OVERPASS_BASE_URL` unchanged and do not add endpoint switching or retries until explicitly reviewed. |

## Previously verified provider parsing

- One local route verification each returned parsed Open-Meteo geocoding/weather, OpenRouteService directions, and Frankfurter currency data.
- Directions geometry was normalized as `[longitude, latitude]`; Frankfurter returned a matching pair, rate, and effective date.
- These checks do not resolve other outstanding visual or provider items above.

## Phase 5A verification notes

- Keep all outstanding Phase 4 rows open unless the specific browser/provider check is repeated and observed.
- Record automated test results separately; never mark visual browser issues resolved from unit tests alone.
- The OpenRouter adapter was intentionally not called in Phase 5A. This is historical: Phase 5B now has an adapter and mocked-HTTP coverage. Do not treat mocked-HTTP tests as live-provider verification.

## Phase 5B verification notes

- 2026-11-29: 38 focused AI tests passed across 4 files; the complete suite passed (114 tests across 14 files); `npm run lint`, `npm run typecheck` and `npm run build` passed. Typecheck initially found that a boolean configuration flag did not narrow the optional model string; provider selection now guards the key and model directly.
- 2026-11-29: Local browser verification ran with `AI_PROVIDER=mock`. It generated a Venice demo itinerary with 4 sample activities. The assistant preview showed 4 → 3 activities, budget status `at risk`, and feasibility `partially feasible`. Reject displayed that the itinerary was unchanged, and the trip still showed 4 activities. A fresh proposal applied successfully; the UI reported schedule, routing, budget and feasibility checks passed. The updated trip showed 3 activities, 1 synthetic route leg, an INR mock budget panel and partial feasibility.
- 2026-11-29: A stale proposal referencing `Cannaregio canal walk` was tested after that activity was removed from the latest trip in another browser tab. Apply returned “The proposal references itinerary data that has changed.” The latest 2-activity trip remained unchanged by the failed Apply.
- No live OpenRouter request was made. Browser requests used the mock AI path; adapter and route tests stub HTTP. Live-provider quality remains unverified.
- The 2026-11-29 browser pass displayed `Loading map…` and logged a worker-load error. The later 2026-12-02 verification reproduced and fixed that worker issue; see the Phase 4 verification entry below.

## Phase 4 follow-up verification

- 2026-12-02: Discover styling was visually confirmed in Chrome. Bengaluru city search returned a result and selection completed; the reported stuck-loading state did not reproduce. Existing search tests passed.
- 2026-12-02: MapLibre worker failure was reproduced in the browser. The component now registers the bundled `maplibre-gl-worker.mjs` URL. After reload, the map displayed Bengaluru street tiles, controls and attribution. The new worker registration regression test passed.
- 2026-12-02: Attraction discovery returned application HTTP 503 with upstream HTTP 502 in the browser. The historical HTTP 406 was not reproduced. No second public-provider request was made. The Overpass output statement syntax was checked against the [OpenStreetMap Overpass QL reference](https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_QL); the provider failure remains unresolved and should not be marked fixed from mocked tests.
- 2026-12-03: A subsequent safe diagnostic identified an application abort timeout against `overpass-api.de` (request duration about 25.4 seconds), not an HTTP status response. The query was doing downstream-discarded work for unnamed elements; it now filters `name` at the provider. Overpass query timeout is 12 seconds and application abort is 15 seconds. No fallback or retry was added. The real provider has not yet been retested after this change.
- 2026-12-03: Outage evidence supplied by the project owner: curl received HTTP 502 from nginx; Node fetch sometimes timed out before response headers; a lightweight health query also failed; independent OSM monitoring showed 0% uptime over 8.2 days and 0 successful probes out of 2,366. This strongly supports an external outage/gateway failure affecting the `overpass-api.de` request path. The monitoring evidence was not independently fetched in this task, and the nginx response alone does not prove whether nginx is the origin service's own gateway or an intervening proxy. No alternative public endpoints were queried.
- 2026-12-03: Additional endpoint tests supplied by the project owner, using the same mobile hotspot and lightweight query: `overpass-api.de` returned HTTP 502 with an nginx response after 1.114 seconds; `overpass.private.coffee` returned no HTTP response and curl exit code 28 after 8.013 seconds. The first result confirms an HTTP gateway/server response was received through the request path, but does not identify which network hop generated it. The second establishes that curl did not receive an HTTP response before its timeout; it does not distinguish DNS, connection, TLS, proxy, or delayed-server causes. Together these observations show neither endpoint demonstrated reliable availability from this network during these tests. They do not prove either service is permanently unavailable or establish a provider-wide outage.
- Current configuration is `PLACES_PROVIDER=mock` by default and `OVERPASS_BASE_URL=https://overpass-api.de/api/interpreter` in `.env.example`; the server adapter reads `OVERPASS_BASE_URL` and otherwise uses the same endpoint. `.env.local` was not read. The endpoint can already be changed through server configuration without changing application code; authenticated provider support would require a separate server-only credential/auth-mode configuration.
- 2026-12-03: Private.coffee's official page documents `https://overpass.private.coffee/api/interpreter`, no registration/API key, commercial use permitted, and asks users to optimize queries, limit concurrency, and identify the client with a meaningful User-Agent. Its terms provide the service as-is without an availability warranty; returned OSM data may lag. This is a free best-effort service, not a production SLA. The later hotspot test above did not demonstrate reliable access from that network.
- A controlled, one-shot alternative endpoint test can be run from PowerShell in the repository root with `& .\scripts\overpass-curl-check.ps1 -Endpoint 'https://overpass.private.coffee/api/interpreter'` or `node .\scripts\overpass-health-check.mjs 'https://overpass.private.coffee/api/interpreter'`. Both scripts default to the current `overpass-api.de` endpoint. They reject endpoint URLs with credentials, query strings, or fragments. These are diagnostic-only commands; they do not change `OVERPASS_BASE_URL` or production provider configuration.
- 2026-12-02: Focused Phase 4 tests passed (25); the complete suite passed (132); lint, typecheck and production build passed. No live OpenRouter request was made.

## Phase 6 implementation and outstanding verification

The Phase 6 code and versioned local Supabase migration were added without applying anything to a remote project. `APP_MODE=demo` remains the default. Automated checks and local database policy-test results are recorded below only after execution; they do not establish remote Supabase behavior or resolve the existing Phase 4 visual/provider entries.

- 2026-11-29: `npm test` passed (126 tests across 18 files); `npm run lint` and `npm run typecheck` passed.
- 2026-11-29: Supabase CLI v3.4.0 started the local stack and applied `20261129142512_wayfinder_phase6.sql`. `supabase test db` passed all 24 pgTAP assertions locally, including anonymous table restrictions, profile ownership/preference merge, trip ownership, child rows, denied cross-user update/delete and active/expired/revoked share behavior. This is local database evidence only; the remote project was not linked, inspected or changed.
- 2026-11-29: `npm run build` passed with Next.js 16.4.6; the production build compiled, type-checked and generated all 29 static pages.
- No live OpenRouter call was made. No configured remote Supabase Auth email flow or cloud browser workflow was available to verify. The production build and local pgTAP checks do not resolve P6-REMOTE-01, P6-AUTH-01, P6-BROWSER-01 or any outstanding Phase 4 issue.

| ID | Area | Severity | Status | Reproduction steps | Evidence | Resolution criteria |
|---|---|---|---|---|---|---|
| P6-REMOTE-01 | Hosted schema and RLS | High | Pending project setup and explicit approval | Configure the local public Supabase URL/publishable key; after reviewing the migration, approve the explicit hosted migration command; sign in as two users and test ownership, child-row access, sharing expiry/revocation. | A versioned local migration and user-scoped SSR/API code exist. No remote database has been inspected or modified in this phase. | After approval, migration history matches the committed schema and two-user remote policy tests demonstrate isolation and share capability behavior. |
| P6-AUTH-01 | Email verification and password recovery | Medium | Pending Supabase Auth setup | Configure email/password auth and the local callback allowlist; register, verify email, sign in, request recovery and reset the password. | Auth pages, PKCE callback, cookie session refresh and claim verification are implemented. No real Supabase email or account flow has been run. | Complete each flow against a configured project and confirm expired/invalid callbacks fail safely. |
| P6-BROWSER-01 | Cloud account UI and persistence | Medium | Pending configured project/browser verification | In a cloud-enabled browser, create/edit/delete a trip, refresh My Trips, import a local trip, and create/revoke a share link; repeat private access checks while signed out and as another account. | Cloud routes and UI are implemented. Without a configured Supabase project, no cloud browser observation is claimed. | Record observed UI states and successful cloud round trips, ownership denial, import retry and anonymous read-only share behavior. |

## History

- 2026-11-27: Created from retained Phase 4 remediation checkpoints because this requested log did not exist in the workspace. No additional Phase 4 provider requests or browser claims were made.
- 2026-11-29: Added Phase 5B automated and mock-browser verification evidence. Outstanding Phase 4 entries were preserved; no live OpenRouter request was made.
