# GitHub Copilot instructions

This repository implements the Wayfinder travel-planning product. Before coding, read `AGENTS.md` and the relevant files in `docs/`.

## Product truth

- Global travel planner; broad audience; responsive web app.
- Hybrid intelligence: LLM for intent/recommendation/explanation, deterministic code for budget, route sequence, schedule arithmetic and feasibility.
- MVP priorities: destination discovery, AI itinerary generation, budget optimization, route/travel-time optimization, interactive itinerary editing, contextual AI travel assistant, PDF export and read-only sharing.
- Free development budget; local demo must run without keys. Deployment is deferred.

## Architecture

- Next.js App Router + TypeScript + Tailwind CSS in a modular monolith.
- Next.js Route Handlers/server services are the backend-for-frontend. Do not add a separate Python/FastAPI service for the MVP.
- Supabase Postgres/Auth is the intended hosted data/auth provider, integrated behind a repository layer. Allow demo mode without Supabase configuration.
- Provider adapters isolate OpenRouter AI, geocoding, places, routing, weather, currency and map-style sources.
- OpenRouter is the selected LLM gateway. Keep its API key server-only and its base URL/model configurable through environment variables. The default development model is `openrouter/free` only when the developer explicitly enables the connected AI provider; mock mode remains the default.
- MapLibre GL JS renders maps; it does not itself provide map tiles or routing.
- Use schema validation (Zod) at input and provider boundaries.

## Data integrity rules

- Do not make up data. Unknown values remain unknown/null, not plausible-looking fabricated numbers.
- Distinguish `verified`, `estimated`, `mock`, `stale` and `unavailable` data states.
- Store currency code with every amount. Never add amounts in different currencies until normalized with a dated exchange rate.
- Budget arithmetic, route totals, visit durations, time windows and conflict checks are deterministic.
- LLM output must conform to typed JSON and pass validation; invalid output gets one safe repair/retry at most, then a clear error/fallback.
- A requested itinerary modification must return a proposed patch and pass full revalidation before it is applied.

## Security

- Never commit `.env.local` or credentials.
- Never expose OpenRouter API keys or Supabase secret/service-role keys in client code.
- Supabase RLS is mandatory for all user-owned data.
- Shared-trip tokens must be unguessable, revocable and read-only by default; store only a hash of the token.
- Do not send personally identifying user information to an LLM unless strictly necessary and explicitly disclosed.

## Implementation style

- TypeScript strict; prefer explicit types and small modules.
- Server components by default; client components only when necessary.
- Keep UI, domain logic, persistence and provider integrations separate.
- Use meaningful loading, empty, error, offline/unavailable and stale-data states.
- Add tests for business logic and critical flows.
- Do not implement deployment or payment/booking features in the current scope.
