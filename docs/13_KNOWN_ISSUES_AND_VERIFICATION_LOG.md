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

## History

- 2026-11-27: Created from retained Phase 4 remediation checkpoints because this requested log did not exist in the workspace. No additional Phase 4 provider requests or browser claims were made.
- 2026-11-29: Added Phase 5B automated and mock-browser verification evidence. Outstanding Phase 4 entries were preserved; no live OpenRouter request was made.
