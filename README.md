# Wayfinder — AI Travel Planner (working name)

> Copilot-ready project blueprint. The product name is provisional; the requirements and technical decisions are the current baseline.

## What this project is

A global, web-based travel-planning application for travellers of different types. Users can either choose a destination or discover destinations from their budget, available days, starting point and interests. The application generates an editable, day-by-day itinerary and checks it against travel time, opening-hour information when available, and a transparent expense estimate.

The product uses a **hybrid planning model**:

- An LLM interprets natural-language requests, recommends experiences from retrieved data, explains choices and proposes edits.
- Deterministic application code owns budget arithmetic, time arithmetic, route sequencing, validation and persistence.
- OpenRouter is the selected LLM gateway; the model is configurable and starts with `openrouter/free` for zero-model-cost experiments. External providers supply map tiles, geocoding, place data, routes, weather and currency reference rates. Providers are replaceable and may be unavailable or rate-limited.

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

## First local setup

The project has not been scaffolded yet. When ready, create a Next.js App Router project using the current official `create-next-app` defaults (TypeScript, Tailwind CSS, ESLint, App Router and the `@/*` alias). Use a currently supported Node.js LTS release that satisfies the current Next.js requirement. Do not hard-code old package versions from this document; consult the current official docs.

```bash
npx create-next-app@latest wayfinder
cd wayfinder
npm run dev
```

Then copy this documentation pack into the project root, preserving `AGENTS.md`, `.github/copilot-instructions.md`, `docs/` and `.env.example`.

## Local-first build principle

The app must have a useful demo mode with seeded attractions and deterministic mock provider responses when no API keys are configured. Missing credentials must not prevent the app from starting. A visible “Demo data” or “Estimated” marker must be shown wherever mock or estimated information is displayed.

## Selected AI integration

OpenRouter is the chosen AI gateway. Start with `AI_PROVIDER=mock`; when ready, create an OpenRouter key and configure `OPENROUTER_API_KEY` plus `OPENROUTER_MODEL=openrouter/free` in `.env.local`. Keep all OpenRouter calls server-side. See `docs/07_API_AND_RESOURCE_REGISTER.md` for setup, free-tier caveats and privacy notes.

## Current status

- Product scope and MVP requirements: defined.
- UX/UI direction and user journeys: specified.
- Technical architecture: selected; Next.js modular monolith, not a separate Python backend.
- API services: candidates documented; credentials and external accounts are not yet supplied.
- Deployment: intentionally deferred.
- Brand name: provisional “Wayfinder”; may be renamed before visual polish.
