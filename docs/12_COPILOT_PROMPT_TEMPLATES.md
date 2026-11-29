# 12 — Copilot prompt templates

Use one focused prompt at a time. Include relevant document names and tell Copilot what not to build.

## A. Inspect repository and propose a plan

> Read `AGENTS.md` and `docs/00_START_HERE.md`. Inspect the current repository without modifying files. Tell me what already exists, compare it against the documented architecture, and propose the smallest next implementation task from `docs/09_IMPLEMENTATION_ROADMAP.md`. Do not scaffold or install anything yet.

## B. Scaffold project

> Read `AGENTS.md`, `docs/04_TECHNICAL_ARCHITECTURE.md` and Phase 0 in `docs/09_IMPLEMENTATION_ROADMAP.md`. Create the Next.js App Router TypeScript project using current stable defaults. Do not add Supabase, OpenRouter or map integrations yet. Confirm the app runs locally and report commands and changed files.

## C. Build design system

> Read `docs/02_UX_UI_SPECIFICATION.md` and `AGENTS.md`. Implement only the design tokens, typography, responsive public/app shells, navigation and reusable primitives required for Phase 1. Use realistic local placeholder content. Do not build trip-generation logic or connect APIs. Run lint and typecheck.

## D. Build domain engine first

> Read `docs/05_DATA_MODEL.md`, `docs/06_AI_AND_PLANNING_ENGINE.md` and `docs/10_TESTING_AND_ACCEPTANCE.md`. Implement the TypeScript domain types and Zod schemas plus pure budget, scheduling and feasibility functions. Use no network calls and no UI changes. Write tests for all listed edge cases. Report any unresolved assumptions.

## E. Build demo trip flow

> Read `docs/01_PRODUCT_REQUIREMENTS.md`, `docs/02_UX_UI_SPECIFICATION.md`, `docs/03_USER_JOURNEYS.md` and Phase 3 of `docs/09_IMPLEMENTATION_ROADMAP.md`. Implement the known-destination trip builder and trip workspace using mock providers and clearly labelled demo data. Do not add real APIs or authentication. Make every visible control functional or visibly disabled as not implemented.

## F. Add one provider

> Read `docs/07_API_AND_RESOURCE_REGISTER.md` and the provider interface already in the repository. Implement only the [PROVIDER NAME] adapter. For the AI provider, use OpenRouter as specified in `docs/04_TECHNICAL_ARCHITECTURE.md` and `docs/07_API_AND_RESOURCE_REGISTER.md`; do not substitute a direct model-provider API. Keep credentials server-side, validate provider responses, add timeout/rate-limit handling and caching consistent with the provider policy. Preserve the mock adapter and test the failure fallback. Do not change unrelated UI.

## G. Review an implementation

> Review the current changes against `AGENTS.md` and [RELEVANT DOCS]. Do not edit files yet. Identify correctness, security, accessibility, data-integrity and testing gaps. Prioritize issues that could fabricate travel facts, miscalculate money/time, expose private trip data or break the main journey. Give exact file/line references.

## H. Fix a focused bug

> Fix only this issue: [DESCRIBE ISSUE]. First reproduce it and inspect the relevant code. Preserve existing behaviour outside this issue. Add a regression test, run the relevant tests/typecheck/lint, and report results. Do not refactor unrelated modules.

## I. UI polish from screenshot

> Compare the current page with `docs/02_UX_UI_SPECIFICATION.md` and the screenshot I supplied. Improve visual hierarchy, responsive spacing, typography, alignment and states while preserving existing functionality. Do not invent new features or alter business logic. Check mobile and desktop layouts.


## J. Implement OpenRouter AI adapter (Phase 5 only)

> Read `AGENTS.md`, `docs/04_TECHNICAL_ARCHITECTURE.md`, `docs/06_AI_AND_PLANNING_ENGINE.md`, `docs/07_API_AND_RESOURCE_REGISTER.md` and `docs/08_SECURITY_PRIVACY.md`. Inspect the existing `AIProvider` interface and mock implementation before editing. Implement only the server-side OpenRouter adapter using `OPENROUTER_BASE_URL`, `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`; use the `/chat/completions` endpoint. Keep `AI_PROVIDER=mock` as the default when no valid key is configured. Never expose the key to the browser, logs or client errors. Support structured output when the selected model supports it, then always validate with Zod. Handle 401/403, 429/quota exhaustion, 5xx/provider failure, timeout, malformed/empty response and unsupported output schema. Use bounded timeouts/retries, request/output limits and application rate limiting. Require an exact model slug that has been reviewed for price, capabilities and downstream provider policy; reject dynamic aliases. Preserve the mock provider and add unit/integration tests with mocked HTTP responses; do not make tests depend on a live API call. Do not change unrelated UI or connect other external providers. Report changed files, tests and any live-account setup still required.
