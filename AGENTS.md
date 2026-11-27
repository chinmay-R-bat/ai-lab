# Instructions for coding agents

Read `docs/00_START_HERE.md` and the relevant specification documents before changing code. Treat this documentation as the product baseline unless the human developer explicitly changes a decision.

## Non-negotiable product rules

1. This is a global travel-planning web app, not a travel-booking or payment product.
2. The app must work locally in demo mode without external API credentials.
3. Never fabricate attraction opening hours, live transport availability, hotel availability, ticket prices, flight prices, or booking confirmation.
4. Keep AI recommendations separate from deterministic calculations. Code must calculate budgets, durations, date/time conflicts and route totals.
5. Every estimate must carry a currency, estimate status and provenance/freshness where available.
6. Treat user budgets as hard constraints unless the user explicitly allows an over-budget plan. If no feasible plan is found, explain the shortfall and offer options.
7. User changes must be preserved. AI edits are proposals until validated and applied; do not silently delete unrelated activities.
8. External services must be accessed through provider interfaces/adapters. Do not bind UI components directly to one API vendor.
9. Keep secrets server-side. Never expose AI provider keys, Supabase secret/service-role keys or other private credentials in client bundles.
10. Keep the OpenRouter API key server-side; call OpenRouter only through the AI provider adapter on the server. Use server-side validation for all mutations. Enforce ownership using Supabase Row Level Security (RLS), not only UI checks.
11. Add loading, empty, error, stale-data and unavailable-data states for asynchronous features.
12. Do not add deployment, hosting, CI/CD or billing setup unless the human developer explicitly asks; deployment is deferred.

## Engineering rules

- Use TypeScript strict mode. Avoid `any`; define domain types and validate external responses at runtime.
- Prefer small, composable modules and server components by default. Use client components only for interactive UI.
- Use Zod for external and user-input validation.
- Keep business logic out of React components and route handlers. Put it in domain/service modules.
- No provider call from the browser when it requires a secret or needs rate limiting/caching.
- Do not call an LLM to add numbers, compute totals, choose a route order or validate a schedule.
- Add unit tests for budget, time, route ordering and feasibility logic before polishing screens.
- Do not create giant files or implement the whole product in one pass. Work phase by phase using `docs/09_IMPLEMENTATION_ROADMAP.md`.
- Before adding a dependency, check whether the platform or an existing package already provides the capability. Keep dependencies purposeful.
- Run lint, typecheck and relevant tests after each meaningful change. Report commands run and failures honestly.
- Do not change unrelated files or replace existing implementation wholesale without explaining why.

## UI rules

- Follow `docs/02_UX_UI_SPECIFICATION.md` for the design system, responsive behaviour, page layout and interaction states.
- Prioritize clarity, legibility, calm visual hierarchy and useful travel information over decoration.
- Do not use fake testimonials, fake review counts, fake ratings, fake “live” badges or invented provider logos.
- Use realistic seeded sample content and label it as demonstration content.
- All controls must work or be clearly marked as intentionally disabled/not yet available. No decorative buttons that pretend to work.
- Support keyboard navigation, visible focus, semantic HTML, form labels and adequate contrast.

## Working protocol for Copilot

For each task:
1. State which requirements and files the task touches.
2. Inspect the current code before editing.
3. Implement the smallest vertical slice that can be run and tested.
4. Add/update tests and documentation when behaviour changes.
5. Summarize changed files, commands run, test results, remaining limitations and the next recommended task.

If a requirement is ambiguous, choose the safest and simplest interpretation consistent with the documents, record the assumption in `docs/11_DECISIONS_AND_BACKLOG.md`, and continue. Ask the human only when a decision materially changes product scope, privacy, cost or architecture.

## Next.js-managed agent guidance

If the installed Next.js version creates or updates a managed `AGENTS.md` block, preserve that block. Keep these product-specific rules alongside it; do not overwrite or remove framework-generated instructions. When available, read the version-matched documentation bundled in `node_modules/next/dist/docs/` before using framework APIs.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
