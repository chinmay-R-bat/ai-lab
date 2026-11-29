# 09 — Implementation roadmap for VS Code + Copilot

**Build style:** incremental vertical slices.  
**Deployment:** not included.  
**Rule:** finish and test each phase before starting the next.

## Phase 0 — Workspace and scaffold

Tasks:
- Create Next.js App Router project with TypeScript, Tailwind CSS and ESLint.
- Add this documentation pack, `AGENTS.md`, `.github/copilot-instructions.md` and `.env.example`. Preserve any Next.js-managed instructions that the scaffold/`next dev` creates in `AGENTS.md`; merge rather than overwrite them.
- Confirm `npm run dev`, lint and typecheck work.
- Establish `src/` folder convention and import alias.
- Add a simple root layout and design tokens.

Exit criteria: local server works; no external keys required; documentation committed before product features.

## Phase 1 — Design system and navigation

Tasks:
- Configure typography, color variables, spacing, radii and responsive breakpoints.
- Add accessible shared primitives using shadcn/ui as appropriate.
- Build public header, app shell, sidebar/mobile nav, buttons, fields, cards, tabs, badges, dialogs and empty/loading/error states.
- Implement landing page and responsive layouts with local/placeholder images.

Exit criteria: visual direction is consistent; navigation works; no dead controls; mobile viewport has no horizontal overflow.

## Phase 2 — Domain types and deterministic engines (highest engineering priority)

Tasks:
- Define Zod schemas and TypeScript types for trip request, places, itinerary items, transport legs, money, warnings and data status.
- Implement money/currency arithmetic using decimal-safe handling.
- Implement budget breakdown and budget status.
- Implement scheduling/time conflict checks.
- Implement route sequencing heuristic with mock duration matrix.
- Implement feasibility validator.
- Add comprehensive unit tests before connecting AI.

Exit criteria: tests prove correct totals, per-person/group calculations, currency mismatch handling, overlaps, route legs and over-budget warnings.

## Phase 3 — Mock provider and complete demo journey

Tasks:
- Implement mock geocoding, places, routing, AI, weather and currency providers.
- Create a small diverse demo catalog across multiple regions/continents; label all synthetic costs/status clearly.
- Build trip builder stepper and request review.
- Build generation progress states.
- Generate structured demo itinerary, run it through deterministic engines and render trip workspace.
- Implement editable add/remove/replace/reorder activity actions.

Exit criteria: known-destination and destination-discovery journeys work from start to result with no API keys.

## Phase 4 — Discovery and provider adapters

Tasks:
- Implement discovery filtering and ranking using the demo catalog.
- Add Open-Meteo geocoding with explicit-submit search, cancellation, cache and provider error handling.
- Add OpenStreetMap Overpass attraction discovery for low-volume experiments; do not depend on it for critical UX.
- Add OpenRouteService/HeiGIT matrix and directions adapters using the server-side `OPENROUTESERVICE_API_KEY`.
- Add Open-Meteo weather adapter with a 16-day forecast boundary.
- Add Frankfurter reference-currency adapter.
- Add MapLibre rendering with the configurable `NEXT_PUBLIC_MAP_STYLE_URL`; use OpenFreeMap Liberty as the default public prototype style.
- Add attribution, data freshness and provider status UI.

Exit criteria: each provider can be enabled/disabled via configuration and failures do not crash planning.

Provider-selection variables:
- `GEOCODING_PROVIDER=mock|openmeteo`
- `PLACES_PROVIDER=mock|overpass`
- `ROUTING_PROVIDER=mock|openrouteservice`
- `WEATHER_PROVIDER=mock|openmeteo`
- `CURRENCY_PROVIDER=mock|frankfurter`

**Superseded implementation candidates:** Nominatim and OSRM were considered during roadmap planning but are not the selected Phase 4 implementation. They may remain as historical alternatives; do not enable or document them as active providers. Their previous references do not imply a maintained adapter.

## Phase 5 — AI provider and assistant

**Implementation status:** Phase 5B implementation is present. OpenRouter is behind the AI application service and explicit live gates; mock remains the default. Itinerary selection uses supplied place keys and deterministic route/budget/schedule/feasibility recalculation. Assistant changes remain allow-listed proposals requiring approval. Inference failures produce labelled local fallback or retry states. Browser-local disclosure acknowledgement is not permanent or server-audited consent.

**Verification status (2026-11-29):** 38 focused AI tests and all 114 tests passed; lint, typecheck and production build passed after fixing a TypeScript narrowing error in provider selection. The local mock browser flow generated an itinerary, previewed and rejected a proposal without changing the trip, applied a fresh proposal, and rejected a stale proposal while preserving the latest trip. No live OpenRouter request was made. Live-provider quality remains unverified by design; outstanding Phase 4 browser issues remain in `docs/13_KNOWN_ISSUES_AND_VERIFICATION_LOG.md`.

Tasks:
- Preserve `AI_PROVIDER=mock`; require `OPENROUTER_LIVE_ENABLED`, a reviewed exact model, server key, current disclosure acknowledgement and explicit per-page choice.
- Send `provider.data_collection: "deny"` and fail closed; never drop the routing preference or automatically retry failed inference.
- Map authentication, insufficient-credit, rate-limit, timeout, provider and malformed-output failures to safe typed states.
- Provide only source-backed candidate keys to itinerary selection; reject unknown IDs and deterministically recalculate route, budget, schedule and feasibility.
- Keep provider/model metadata visible where available and label deterministic fallbacks separately from mock/live AI.
- Keep assistant changes in the existing structured patch allowlist with preview, approval and revalidation.

Exit criteria: mock mode works offline; mocked-HTTP tests prove OpenRouter request construction and validation; live use is impossible without every gate; local mock itinerary and proposal journeys are manually verified. Live-provider quality must be checked manually before relying on live AI and remains pending until a live check is explicitly authorized.

## Phase 6 — Supabase integration

Implementation status: **implemented in the existing application and versioned locally**. This includes App Router auth screens and SSR cookie refresh, profiles, user-owned trips and child projections, atomic snapshot/revision writes, RLS, async local/cloud repositories, local trip import, and read-only capability sharing. `APP_MODE=demo` remains the default. No remote project has been migrated.

Verification status: automated application checks and local Supabase pgTAP checks are recorded in `docs/13_KNOWN_ISSUES_AND_VERIFICATION_LOG.md`. Live email delivery and remote RLS behavior require a configured Supabase project and manual verification. Remote migration application requires separate human approval.

Remaining setup/verification:
- Configure only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `APP_MODE=supabase` in the local runtime environment.
- Configure email/password provider and local callback URLs in Supabase Auth.
- Review the migration and local policy-test evidence, then obtain explicit approval before `supabase db push --remote`.
- Verify signup/email verification/recovery, two-user isolation, import recovery, and share expiry/revocation against the actual project.

## Phase 7 — Export (deferred)

Tasks:
- Refine print layout and print CSS for itinerary PDF.
- Verify pagination and provenance/estimate notes across representative trips.

Exit criteria: PDF is readable, paginated and includes source/estimate notes.

## Phase 8 — Quality, accessibility and polish

Tasks:
- Add Playwright flows for known destination, discovery, edit, save, share and export.
- Test provider errors/rate-limits/timeouts and missing keys.
- Test at desktop/tablet/mobile widths and keyboard-only navigation.
- Improve loading, retry, empty and error states.
- Check performance and remove unnecessary dependencies.
- Review all claims that use “live”, “verified”, “price” or “available”.

Exit criteria: all acceptance criteria in `docs/10_TESTING_AND_ACCEPTANCE.md` pass locally.

## Recommended Copilot task style

Give Copilot one phase/task at a time. Example:

> Read AGENTS.md and docs/00_START_HERE.md, docs/02_UX_UI_SPECIFICATION.md and Phase 1 in docs/09_IMPLEMENTATION_ROADMAP.md. Inspect the current project. Implement only the design tokens, responsive app shell and navigation. Do not implement trip generation or external APIs. Run lint and typecheck, fix issues, and report changed files and tests.

After each task, inspect the result in the browser and ask Copilot for targeted fixes. Do not ask it to “build the whole app” in one prompt.
