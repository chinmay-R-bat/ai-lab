# 13 — Known issues and verification log

This log separates code/test evidence from browser and provider verification. Unit tests do not resolve browser-only issues.

## Outstanding Phase 4 items

| ID | Area | Known status | Evidence and next verification |
|---|---|---|---|
| P4-UI-01 | Styling and responsive pages | Post-fix Chrome visual verification is incomplete for Home, Discover, `/plan/new`, and trip workspace. | Production CSS was served successfully and contained expected Tailwind utilities; this is not a visual pass. Inspect each route in Chrome after the app changes. |
| P4-UI-02 | City search | The provider route returned a valid Bengaluru geocoding result, but the post-fix UI lifecycle and selected result were not reverified in Chrome. | Search completion tests exist. Select Bengaluru in Chrome and confirm the result and downstream empty/error state. |
| P4-MAP-01 | MapLibre | Style JSON was valid, but the live basemap, style-load state, and attribution have not been visually confirmed. | Run a browser smoke test with places mocked; confirm the basemap is independent of attraction availability and verify attribution. |
| P4-OVERPASS-01 | Overpass | Upstream HTTP 406 was observed and mapped to application HTTP 503. Root cause remains unknown. | The saved response detail was generic nginx “Not Acceptable”; exact sanitized headers are unavailable. Do not repeat the public request without a new, explicit reason and one-request limit. |

## Previously verified provider parsing

- One local route verification each returned parsed Open-Meteo geocoding/weather, OpenRouteService directions, and Frankfurter currency data.
- Directions geometry was normalized as `[longitude, latitude]`; Frankfurter returned a matching pair, rate, and effective date.
- These checks do not resolve the outstanding visual items above.

## Phase 5A verification notes

- Keep all outstanding Phase 4 rows open unless the specific browser/provider check is repeated and observed.
- Record automated test results separately; never mark visual browser issues resolved from unit tests alone.
- The OpenRouter adapter was intentionally not called in Phase 5A. This is historical: Phase 5B now has an adapter and mocked-HTTP coverage. Do not treat mocked-HTTP tests as live-provider verification.

## Phase 5B verification notes

- 2026-11-29: 38 focused AI tests passed across 4 files; the complete suite passed (114 tests across 14 files); `npm run lint`, `npm run typecheck` and `npm run build` passed. Typecheck initially found that a boolean configuration flag did not narrow the optional model string; provider selection now guards the key and model directly.
- 2026-11-29: Local browser verification ran with `AI_PROVIDER=mock`. It generated a Venice demo itinerary with 4 sample activities. The assistant preview showed 4 → 3 activities, budget status `at risk`, and feasibility `partially feasible`. Reject displayed that the itinerary was unchanged, and the trip still showed 4 activities. A fresh proposal applied successfully; the UI reported schedule, routing, budget and feasibility checks passed. The updated trip showed 3 activities, 1 synthetic route leg, an INR mock budget panel and partial feasibility.
- 2026-11-29: A stale proposal referencing `Cannaregio canal walk` was tested after that activity was removed from the latest trip in another browser tab. Apply returned “The proposal references itinerary data that has changed.” The latest 2-activity trip remained unchanged by the failed Apply.
- No live OpenRouter request was made. Browser requests used the mock AI path; adapter and route tests stub HTTP. Live-provider quality remains unverified.
- The browser pass did not complete visual/responsive checks for Phase 4. The map panel displayed `Loading map…`, and the development browser log reported `Worker failed to load` during the trip workspace; neither observation verifies final basemap rendering or attribution. Keep P4-UI-01, P4-UI-02, P4-MAP-01 and P4-OVERPASS-01 open as recorded above.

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
