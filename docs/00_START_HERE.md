# 00 — Start here: project baseline for Copilot

## 1. Product summary

**Working name:** Wayfinder (provisional; rename freely before branding).  
**Product:** Global AI-assisted travel planner.  
**Platform:** Responsive web application.  
**Development budget:** ₹0.  
**Development environment:** VS Code + GitHub Copilot; local development first.  
**Deployment:** explicitly deferred.

Users can plan a known destination or discover destinations using starting location, total budget, available days, dates, traveller count and interests. The app produces an editable, day-by-day itinerary with place suggestions, time allocation, route estimates and a transparent budget breakdown.

## 2. Confirmed scope

Priority features:

1. AI itinerary generation.
2. Budget optimization.
3. Route and travel-time optimization.
4. Destination discovery.
5. Interactive itinerary editing.
6. Context-aware AI travel assistant.
7. PDF export and shareable read-only itinerary.

Target audience is broad: solo travellers, couples, families, friends and groups. Coverage target is global, with clear disclosure where data coverage is weak.

## 3. Product principles

- **Feasibility before fluency:** a beautiful itinerary that cannot be completed is a bad result.
- **Evidence before certainty:** only call data live/verified when an identified source supports it.
- **AI suggests; code validates:** use LLMs for interpretation, ranking explanations and natural-language edits; use deterministic code for calculations and constraints.
- **Budget-aware:** preserve the user's budget as a hard constraint by default.
- **Human control:** show proposed changes and allow undo/revision history.
- **Graceful degradation:** missing API credentials or provider outages must not break the local demo.
- **Privacy:** collect only what the feature needs; private trips stay private unless explicitly shared.

## 4. MVP definition

The MVP is complete when a user can:

- Open the local app without credentials and see a clearly labelled demo.
- Enter a trip request with origin, destination (or discover mode), dates/duration, traveller count, total budget/currency, budget scope, interests and travel pace.
- Generate a structured itinerary from mock or configured providers.
- See daily activities, estimated durations, travel legs, an interactive map (when map style is configured), and a budget breakdown.
- See schedule/budget feasibility warnings.
- Add, remove, replace and reorder activities; revalidation updates travel time and budget.
- Ask the trip-aware assistant to propose an edit, preview it and apply or discard it.
- Save trips (Supabase when configured; demo/local persistence fallback clearly labelled if used).
- Export a readable print/PDF view.
- Create and revoke a read-only share link when persistence is configured.

## 5. AI provider decision

OpenRouter is the selected LLM gateway. It provides one OpenAI-compatible API endpoint for multiple model providers. Keep the model configurable (`OPENROUTER_MODEL`) and keep the key server-side (`OPENROUTER_API_KEY`). Use `openrouter/free` as the initial zero-model-cost option during experiments, subject to its current availability, model capability and account rate limits. This does not remove the need for schema validation or privacy review. Default `AI_PROVIDER=mock`. Live use also requires explicit enablement, current disclosure acknowledgement, downstream provider/model policy review, a valid server-side key and an enabled application feature. See `docs/07_API_AND_RESOURCE_REGISTER.md`.

## 6. Key architecture decision

Use a **single Next.js modular monolith** for the MVP. Do not create a separate FastAPI/Python server. Next.js Route Handlers and server-side domain services form the backend-for-frontend. A dedicated Python optimization service can be reconsidered only if later requirements prove the TypeScript heuristic engine insufficient.

## 7. Implementation sequence

Read `docs/09_IMPLEMENTATION_ROADMAP.md`. Build in vertical slices. Do not generate the entire application in one Copilot prompt. First create the skeleton/design system, then domain types and deterministic engine, then mock-data flows, then providers, persistence/auth, sharing/PDF and final hardening.

## 8. Decisions that remain open

The user has not yet selected a final brand name, logo, typography, or destination-specific product positioning. Use the provisional visual direction in the UX document. Do not block implementation on branding.
