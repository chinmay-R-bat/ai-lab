# Wayfinder — AI Travel Planner (working name)

> Existing local-first Next.js application. The product name is provisional; the requirements and technical decisions are the current baseline.

## What this project is

A global, web-based travel-planning application for travellers of different types. Users can either choose a destination or discover destinations from their budget, available days, starting point and interests. The application generates an editable, day-by-day itinerary and checks it against travel time, opening-hour information when available, and a transparent expense estimate.

The product uses a **hybrid planning model**:

- An LLM interprets natural-language requests, recommends experiences from retrieved data, explains choices and proposes edits.
- Deterministic application code owns budget arithmetic, time arithmetic, route sequencing, validation and persistence.
- OpenRouter is the selected LLM gateway, but live use is gated and requires a specifically reviewed model. Mock AI remains the default. External providers supply map tiles, geocoding, place data, routes, weather and currency reference rates. Providers are replaceable and may be unavailable or rate-limited.

## Important development constraints

- Build and test locally in VS Code. Deployment is explicitly out of scope for the current phase.
- The development budget is ₹0. Prefer open-source libraries, free tiers and mock providers. Never assume a free tier is unlimited or suitable for public production use.
- Global coverage is the product goal, but data coverage and quality differ by country and provider. Show source, freshness and uncertainty; do not invent live availability or prices.
- The first release is a planning assistant, not a booking platform. Do not implement payment, booking, or claims of confirmed reservations.
- Start with mock/demo providers so the core UI and planning flow work before API credentials exist.

## Read these documents in order

1. [`docs/00_START_HERE.md`](docs/00_START_HERE.md) — project baseline and instructions for Copilot.
2. [`docs/01_PRODUCT_REQUIREMENTS.md`](docs/01_PRODUCT_REQUIREMENTS.md) — scope and functional requirements.
3. [`docs/02_UX_UI_SPECIFICATION.md`](docs/02_UX_UI_SPECIFICATION.md) — visual design and page-by-page UI behaviour.
4. [`docs/03_USER_JOURNEYS.md`](docs/03_USER_JOURNEYS.md) — user journeys and workflow diagrams.
5. [`docs/04_TECHNICAL_ARCHITECTURE.md`](docs/04_TECHNICAL_ARCHITECTURE.md) — finalized stack and application architecture.
6. [`docs/05_DATA_MODEL.md`](docs/05_DATA_MODEL.md) — data structures and database plan.
7. [`docs/06_AI_AND_PLANNING_ENGINE.md`](docs/06_AI_AND_PLANNING_ENGINE.md) — AI contract, budget, routing and feasibility rules.
8. [`docs/07_API_AND_RESOURCE_REGISTER.md`](docs/07_API_AND_RESOURCE_REGISTER.md) — external resources, caveats and values the developer must supply.
9. [`docs/08_SECURITY_PRIVACY.md`](docs/08_SECURITY_PRIVACY.md) — security and privacy requirements.
10. [`docs/09_IMPLEMENTATION_ROADMAP.md`](docs/09_IMPLEMENTATION_ROADMAP.md) — phased build order.
11. [`docs/10_TESTING_AND_ACCEPTANCE.md`](docs/10_TESTING_AND_ACCEPTANCE.md) — tests and release acceptance.
12. [`docs/11_DECISIONS_AND_BACKLOG.md`](docs/11_DECISIONS_AND_BACKLOG.md) — product decisions and deferred features.

## Local development

This repository already contains the Next.js App Router application and its documentation. Continue in this checkout; do not scaffold another app or copy the documentation pack over the existing files. With a supported Node.js version installed, use the lockfile and start the local app:

```bash
npm ci
npm run dev
```

The demo defaults to mock providers and does not require external API credentials.

## Local-first build principle

The app must have a useful demo mode with seeded attractions and deterministic mock provider responses when no API keys are configured. Missing credentials must not prevent the app from starting. A visible “Demo data” or “Estimated” marker must be shown wherever mock or estimated information is displayed.

## Selected AI integration

OpenRouter is the chosen AI gateway. Keep `AI_PROVIDER=mock` for the local demo. Live inference requires explicit server-side enablement, the server-side key, policy review, the current disclosure acknowledgement, an explicit per-page choice, and a specifically reviewed model slug. Dynamic aliases such as `openrouter/free` and `openrouter/auto` are refused. Keep all OpenRouter calls server-side; no live request is needed for local development or automated tests. See `docs/07_API_AND_RESOURCE_REGISTER.md` for provider and privacy notes.

## Current status

- Existing application: Next.js App Router, TypeScript, Tailwind CSS and local demo providers.
- Phases 0–5A: implemented; Phase 5B implementation is present.
- Phase 5B verification (2026-11-29): focused AI tests, full tests, lint, typecheck and production build passed. The mock itinerary and assistant proposal workflow was checked in a local browser; no live OpenRouter request was made. See `docs/09_IMPLEMENTATION_ROADMAP.md` and `docs/13_KNOWN_ISSUES_AND_VERIFICATION_LOG.md` for evidence and remaining gates.
- Phase 4 browser/provider issues: still open as recorded in the verification log.
- Phase 6 Supabase integration: implemented locally with demo mode as the default. Local PostgreSQL/RLS checks and live Supabase project setup are tracked separately in the verification log; no remote migration has been applied.
- Deployment: intentionally deferred.
- Brand name: provisional “Wayfinder”; may be renamed before visual polish.
