# Wayfinder Complete Functional Audit

**Audit date:** 2026-12-03
**Scope:** Static implementation and test review plus repository checks. This was an audit only; application code, provider configuration, database schema, and RLS policies were not changed.

## Executive summary

Wayfinder has a substantial, integrated demo application and implemented Supabase, AI, provider, sharing, and itinerary workflows. The automated suite and production build pass. The audit did not complete a browser session: `localhost:3000` was unreachable in the in-app browser and the computer-use tool could not verify its URL. Browser-dependent behavior below is therefore marked **UNVERIFIED** or **BLOCKED**, even when source and unit tests exist.

The app is not ready to describe all integrations as user-verified. Demo planning and deterministic calculations are implemented; live cloud workflows have no fresh browser verification in this audit. Several external provider routes are independently integrated but are not used to calculate trip routes, budget totals, or displayed forecast values. Attraction discovery remains dependent on an unreliable Overpass path; the default places provider remains mock.

## Scope and safeguards

Read the project instructions and the product, architecture, data model, security, roadmap, testing, backlog, and known-issues documentation. Reviewed the repository structure, current Git status, application routes, provider adapters, repositories, relevant feature components, tests, and migration inventory. `.env.example` was inspected. **`.env.local` was not read or modified.** No credentials were printed or used.

No application feature, provider setting, database schema, RLS policy, migration, or existing worktree change was modified. This report is the only file created by this audit. Existing modified and untracked files were preserved.

## Feature inventory and findings

| Area | Result | Evidence and limits |
|---|---|---|
| Demo mode and navigation | **PARTIAL** | App Router pages include home, Discover, plan, trips, saved places, settings, authentication, trip workspace, assistant, and local/cloud share views. Demo mode is configured as the default and does not require account access. Browser navigation, responsive layouts, and interactive states were not verified in this audit. |
| Authentication | **PARTIAL / BLOCKED** | Sign-up, sign-in, password recovery/reset, callback, cookie-based SSR client, session refresh proxy, and protected cloud routes exist. Server identity uses Supabase `getClaims()`. No signup email, verification, password reset, logout, or session-persistence browser flow was run against the hosted Supabase project in this audit. |
| Cloud trip CRUD | **PARTIAL / BLOCKED** | Protected trip list/create/read/update/delete routes validate structured drafts, use the authenticated request client, and return no-store responses. Supabase repository uses snapshot persistence and revisions; updates carry `expectedUpdatedAt` and can return a conflict. No live account CRUD/refresh browser round trip was performed here. |
| Local demo trip management | **PARTIAL** | Local structured trips use `wayfinder:structured-trips`; demo collection changes use local browser storage. The workspace’s demo activity hook also uses tab-scoped session storage and clearly labels that scope. Persistence across refresh, browser restart, and storage-denied cases was not browser-tested. |
| Local trip import | **PARTIAL / BLOCKED** | UI preview/selection and import API exist. The API validates each structured trip and requires the legacy ID to match its trip ID. Repository tests cover local storage validation and Supabase import behavior; duplicate handling is keyed by owner plus legacy ID. No authenticated browser import, retry, or post-import comparison was performed. Local data is not cleared by the import flow. |
| Ownership and RLS | **PARTIAL / BLOCKED** | Cloud route handlers require claims-based authentication; the migration and local pgTAP suite cover ownership and child-row access. Historical project documentation reports 24 local policy assertions passed. Project history also reports the remote migration and policies were inspected/applied, but this audit did not query the remote project or execute two-account tests. Do not infer remote isolation from TypeScript tests. |
| AI itinerary generation | **PARTIAL** | Plan submission normalizes and validates the request, calls `POST /api/ai/itinerary`, validates the response, and saves through the selected trip repository. Mock is the default. AI application service uses deterministic planning providers and validates results. Browser generation was not repeated in this audit. |
| Trip assistant and proposals | **PARTIAL** | Assistant, proposal, and apply routes exist. Apply validates via the AI application service; prior known-issues documentation records mock-browser Reject/Apply behavior, including stale proposal rejection. That is historical evidence, not a fresh browser run. |
| OpenRouter | **VERIFIED (inactive by default); live path UNVERIFIED** | Provider selection defaults to mock. Live use requires explicit user selection and current disclosure, server-side key and specific model, `AI_PROVIDER=openrouter`, `OPENROUTER_LIVE_ENABLED=true`, and reviewed policy flag; free/auto aliases are rejected. No live request was made. |
| Destination discovery and ranking | **PARTIAL** | Discover ranks the synthetic destination catalog using deterministic preference/budget/duration filters. It is usable as demonstration content, not a global live destination catalog. Visual behavior was not re-verified here. |
| City search/geocoding | **PARTIAL / UNVERIFIED** | Client search uses the geocoding API route and provider selector; inputs and responses have schemas and request-race/loading handling. Provider selection defaults to mock; Open-Meteo geocoding can be explicitly configured. Earlier known-issues documentation records Bengaluru search succeeding in a 2026-12-02 browser check. No fresh browser or external provider request was made in this audit. |
| Attraction discovery | **PARTIAL / BLOCKED by provider availability** | Discover posts the selected city coordinates to the server places route; the adapter uses configured `OVERPASS_BASE_URL`, parses/validates results, and reports upstream errors. `PLACES_PROVIDER` defaults to mock. The latest evidence in the known-issues log is 502 from nginx for `overpass-api.de` and an 8.013-second curl timeout with no HTTP response from `overpass.private.coffee`, both on the reported mobile-hotspot path. These observations do not prove permanent or provider-wide unavailability. No request was sent during this audit. |
| MapLibre | **PARTIAL / UNVERIFIED** | Discover and trip workspace import a client map component; a bundled worker registration fix and regression test exist. The known-issues log records a 2026-12-02 browser pass showing tiles, controls, and attribution. No new browser rendering, marker interaction, or console check occurred here. |
| Route optimization | **PARTIAL** | Planning service uses deterministic route sequencing and creates transport legs. Both generation and itinerary edit recalculation are wired to mock routing providers. OpenRouteService directions/matrix APIs and adapter exist behind server routes, but the inspected planning/revalidation path does not call them. Therefore generated route totals are demo/mock calculations, not live ORS results. Missing route matrix data falls back to an empty matrix. |
| Budget management | **PARTIAL** | Budget assessments and feasibility are deterministic domain logic; estimates carry source/status. The planning service and workspace edit path use mock cost estimates. Values are not verified market prices. Currency conversion has a route/adapter, but workspace fetches only to display availability text; it does not convert the trip budget or incorporate conversion into totals. |
| Weather | **PARTIAL** | Weather adapter and API route exist, with mock default and optional Open-Meteo provider. The workspace requests forecast data for fixed dates but only displays a generic “available/unavailable” message; forecast values are not rendered against itinerary dates in the inspected component. No fresh provider request was made. |
| Itinerary editing | **PARTIAL** | Add/remove/reorder/edit UI changes feed deterministic revalidation. Demo edits are stored by the local repository and in the tab session; cloud changes use the authenticated repository and optimistic timestamp. Revalidation currently uses mock routing and cost adapters. The browser flow, persistence after refresh, and stale-write conflict UX were not exercised here. |
| Sharing | **PARTIAL** | Demo share links point to a local browser snapshot and are explicitly not cross-device publishing. Cloud share links use 32 random bytes, store only SHA-256 token hashes, enforce expiry/revocation in the database resolution function, and return a Zod-validated allowlisted projection. Owner controls include budget, expiry, and revoke. The public view uses a rate-limited API. No signed-out cross-device or two-user browser test was run in this audit. |
| Print/PDF | **PARTIAL / UNVERIFIED** | “Print / PDF” switches to itinerary view and calls `window.print()`; PDF relies on the browser’s print-to-PDF function. No actual print preview or document content/layout was verified. |
| Settings/profile | **PARTIAL / BLOCKED** | Settings UI and profile API exist. Cloud profile operations require authenticated claims. Local preference and saved-place storage paths exist. No preference persistence/merge or profile update browser flow was tested. |
| Loading, errors, empty states, accessibility | **PARTIAL / UNVERIFIED** | Source includes explicit loading, error, empty, and unavailable messages on major async paths and uses semantic labels/status regions in inspected components. No systematic keyboard, screen-reader, contrast, responsive, or browser-console audit was performed. |

## External service status

| Service | Implementation/configuration | Audit result |
|---|---|---|
| Supabase | SSR and browser clients use URL plus publishable key; protected server operations verify claims. Migration and local policy tests exist. | **BLOCKED for fresh live verification.** Prior project history reports hosted auth/save success; this audit did not contact the project. |
| Open-Meteo geocoding | Server provider adapter, schema-checked route, optional selector. | **UNVERIFIED in this audit.** Previous local route verification is recorded in docs/13; current request not made. |
| Overpass | Server adapter, configurable endpoint, bounded request timeout and diagnostic sanitization. Mock places provider remains default. | **BLOCKED by current reported network/provider results.** Latest evidence is preserved in docs/13; no new request made. |
| OpenRouteService / HEIGIT | Server adapter and directions/matrix APIs; requires provider configuration/key. | **UNVERIFIED in this audit.** Not connected to inspected trip planning/revalidation path. |
| Frankfurter | Currency adapter/API; optional provider selection. | **UNVERIFIED in this audit.** Workspace reports availability only and does not apply converted amounts to trip totals. |
| Open-Meteo weather | Adapter/API; mock default. | **UNVERIFIED in this audit.** Workspace displays availability text, not forecast values. |
| MapLibre | Client map component and bundled worker path. | **Previously visually verified 2026-12-02 per docs/13; not re-verified in this audit.** |
| OpenRouter | Server-only adapter with explicit consent and server activation gates. | **No live request made.** Mock remains the ordinary default. |

## Bugs, gaps, and data-integrity/security observations

1. **Provider integrations are not consistently wired into planning results.** ORS endpoints exist, but planning and edit recalculation inspected here use mock routing. Currency conversion is informational only, and weather forecast values are not rendered. These are integration/completeness gaps, not claims that provider endpoints themselves are broken.
2. **Attraction provider availability is unresolved.** The latest recorded failures cover one HTTP 502 response and one no-response timeout from the reported network. Neither establishes permanent service outage or global failure. The mock default keeps the demo usable.
3. **Cloud workflows need an actual two-account browser pass.** Source checks and local database policy tests are not equivalent to testing hosted RLS, auth redirects, ownership denial, local import, or anonymous share projection.
4. **Project evidence mismatch:** docs/13 still describes remote schema/RLS and cloud browser checks as pending, while project history supplied for this audit reports remote migration/auth/save behavior working. No fresh remote verification was available here, so the older log was preserved and this report records the discrepancy instead of rewriting its status.
5. **Exports and user experience remain browser-dependent.** Print output, responsive behavior, keyboard flows, focus visibility, and browser console are not verified by unit tests or build.

No new reproducible application defect was established during this audit. Findings above are evidence-backed integration gaps or unverified behavior; they were not modified.

## Automated checks

| Command | Result |
|---|---|
| `npm test` | **PASS** — 137 tests across 23 files (run earlier in this audit sequence). |
| `npm run lint` | **PASS** — exit code 0. |
| `npm run typecheck` | **PASS** — exit code 0. |
| `npm run build` | **PASS** — Next.js 16.4.6 production build completed; TypeScript passed and all 29 static pages generated. Port 3000 was checked and had no listener before build. |

These checks validate the tested code paths and buildability; they do not constitute browser, live-provider, hosted Supabase, accessibility, or visual verification.

## Browser verification status and manual checklist

**Current audit browser result: BLOCKED.** The in-app browser could not reach `http://localhost:3000`, and the computer-use tool could not verify the browser URL. The development server was stopped before the production build. No browser verification is claimed for this audit.

Manual checks still required:

1. Start the app in demo mode and confirm home navigation, Discover styling, responsive layout at desktop/mobile widths, keyboard tab order, visible focus, and browser console.
2. Search for Bengaluru (and an empty-result query); confirm loading ends for success, empty, abort, and provider failure. Confirm city selection, map tiles, markers, controls, and attribution.
3. Generate a demo itinerary; refresh and reopen it. Edit an activity (add, edit, move, remove), confirm schedule/budget/feasibility/route notes update, then refresh and verify the documented persistence behavior.
4. Open the assistant; make a proposal; exercise Reject and Apply. Verify invalid/stale proposal rejection leaves the latest trip intact.
5. Inspect forecast display for fixed dates and flexible dates; confirm exactly what weather values are exposed. Try non-INR currency and verify whether the UI makes clear conversion is not applied to totals.
6. Use Print / PDF and inspect print preview, page breaks, itinerary content, and attribution/status labels.
7. In configured Supabase mode: sign up, verify email, log in/out, recover/reset password, refresh session; create/edit/delete/reload trips; import selected local trips twice and verify per-item outcome and idempotency.
8. With two accounts, verify private trip and child-row isolation, denied cross-user updates/deletes, and stale-write conflict feedback.
9. Create cloud shares with/without budget and different expiry options; open signed out in a separate browser, verify only allowlisted data is visible, then revoke and confirm access stops. Test expired link behavior if practical.
10. Review profile preference persistence and local preference merge behavior. Confirm demo trips/local data remain intact when switching modes.
11. Do not activate OpenRouter. For external providers, only perform an explicitly controlled, safe provider check; the current Overpass issue and provider credentials/settings may block verification.

## Readiness assessment

**Demo planning:** usable as a labelled mock/demo experience based on source, automated tests, and prior recorded checks, but this audit did not complete a fresh end-to-end browser pass.

**Cloud accounts and sharing:** implementation exists with claims-based authorization, migration/RLS tests, import, revisions, and hashed-token share resolution. Treat hosted behavior as **UNVERIFIED in this audit** until the browser checklist is completed against the configured Supabase project.

**Live provider-backed travel planning:** **PARTIAL**. Provider adapters exist, but the inspected planner path uses mock route/cost providers, weather values are not shown, currency conversion does not affect totals, and Overpass remains unreliable on the reported network.

**Overall:** not fully functionally verified for release. The most important next step is the manual browser pass above, especially hosted Supabase isolation/import/sharing and the demo itinerary/edit/assistant flow. Keep the Phase 4 Overpass issue open until a real attraction-search request succeeds and is observed; do not treat tests or this build as resolving it.
