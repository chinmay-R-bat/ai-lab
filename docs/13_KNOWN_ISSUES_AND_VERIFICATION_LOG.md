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
- The OpenRouter adapter is intentionally not called in Phase 5A. Do not treat mock route tests as live-provider verification.

## History

- 2026-11-27: Created from retained Phase 4 remediation checkpoints because this requested log did not exist in the workspace. No additional Phase 4 provider requests or browser claims were made.
