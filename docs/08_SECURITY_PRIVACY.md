# 08 — Security and privacy requirements

## 1. Data minimization

Collect only what is required to plan a trip. A typical trip needs origin/destination, dates, budget, travellers, interests and preferences. Do not collect passport numbers, payment card details, exact home addresses or identity documents. Use city/airport-level origin by default.

## 2. Secrets and configuration

- Keep `.env.local` out of Git; commit only `.env.example`.
- OpenRouter API keys and Supabase secret/service-role keys are server-only. Keep `OPENROUTER_API_KEY` out of `NEXT_PUBLIC_*` variables, browser code, Git, logs and error messages.
- Public Supabase publishable key may be in the client only when explicit least-privilege grants and RLS are enforced. Ordinary user operations use the authenticated SSR client and never need a secret/service-role key.
- Never place secrets in prompts, logs, browser storage or error messages.
- Restrict any provider key by API/service/referrer/IP when provider supports it.

## 3. Authentication and authorization

- Use Supabase Auth SSR integration for App Router.
- Enforce RLS on all private tables.
- Verify the server-side Supabase identity with `auth.getClaims()` for every protected page/API operation; do not authorize from `getSession()` alone.
- `src/proxy.ts` refreshes cookie sessions but is not the authorization boundary. Server routes/pages independently verify identity and the database enforces ownership with RLS.
- Verify parent trip ownership before reading/updating child rows.
- Do not treat an unguessable UUID as a substitute for authorization.

## 4. Share-link security

- Share links are read-only by default.
- Generate tokens using a cryptographically secure random source.
- Store only a one-way hash of the token.
- Allow revocation and optional expiry.
- Store a high-entropy token hash only. The narrowly scoped `resolve_trip_share(text)` database function uses `SECURITY DEFINER` with an empty fixed `search_path`, is executable anonymously only for the resolver, checks expiry/revocation, and returns an allow-listed read-only projection. It does not permit general anonymous SELECT on trips or children.
- Never expose email, profile, assistant messages, private notes or internal IDs that are not needed.
- Add rate limiting to public token resolution.

## 5. AI data handling

- Send only the trip context necessary for the current task.
- Exclude user identity/email and unrelated profile data.
- Do not send secrets, payment data or sensitive personal notes.
- Explain in privacy notice which AI provider receives prompts.
- OpenRouter forwards inference requests to the selected model provider. Review both OpenRouter terms/privacy information and the selected model provider’s data-use policy before sending trip data. Do not assume all models/providers have the same retention or training policy. Minimize prompts; omit names, email addresses, exact home addresses and unrelated personal data. Use OpenRouter data-policy/ZDR routing controls only when their availability and behaviour have been verified for the account and selected endpoint; never claim ZDR without enforcing and testing it.
- The current server-side adapter sends OpenRouter Chat Completions requests with `provider.data_collection: "deny"` and fails closed if that request cannot be served. It does not silently retry without the control. This is a downstream provider-routing preference, not a ZDR guarantee or a statement about OpenRouter’s own retention. Its typed context allowlist excludes identity fields, exact origin addresses, internal trip IDs, notes and conversation history; include optional travel details only when needed for the task.
- Phase 5B application routes default to `MockAIProvider`. Live OpenRouter selection additionally requires an explicit per-page user choice, the current acknowledgement version in the request, `OPENROUTER_LIVE_ENABLED=true`, a server-side key, a configured exact model slug, and `OPENROUTER_POLICY_REVIEWED=true`. Dynamic router aliases are refused because the downstream provider can vary. The current local-only application can check that the browser submits the versioned acknowledgement, but this is not permanent or server-audited consent.
- `provider.data_collection: "deny"` is sent on every OpenRouter request and is not a Zero Data Retention guarantee. The selected model and downstream provider (when returned) are shown to users. No prompts or raw provider error bodies are logged or returned to the browser. Common email, phone, street-address and long-number patterns are redacted best-effort; do not enter sensitive information.
- Treat model output as untrusted input: validate schema, sanitize displayed text, never execute code/SQL/HTML from the model.
- Do not persist hidden reasoning; persist user-visible assistant messages and structured proposals only.

## 6. Input/output safety

- Validate all request bodies with Zod on the server.
- Bound string lengths, array lengths, coordinate ranges, item counts and token lengths.
- Sanitize user-generated text before rendering in any HTML context.
- Avoid raw `dangerouslySetInnerHTML` for user/model content.
- Protect against prompt injection embedded in place descriptions and provider content: treat retrieved text as data, not instructions.

## 7. Rate limiting and abuse prevention

- Rate-limit expensive AI generation, destination queries, geocoding and public share endpoints.
- Cache permitted lookups and implement request deduplication.
- Add per-user and per-IP limits suitable for a small local MVP; revisit before public deployment.
- Provider-specific rate limits always override application convenience.
- AI routes use 512 KB streamed JSON-body limits and in-memory per-minute limits (generation 10, assistant 20, proposals 5, apply 20). Limits reset on process restart, are not shared across instances, and rely on `X-Forwarded-For`; replace this with a trusted identity/IP source before any public deployment.

## 8. Privacy controls

- Users can delete their trips and revoke sharing.
- Provide a clear choice before generating a public share URL.
- Demo/local data should be identified as local to the device/browser.
- Cloud import is explicit and per-trip: validate against the structured trip schema, make imports idempotent by owner and legacy local ID, report partial failures, and never clear local storage as part of import.
- The only browser-exposed Supabase credential is the publishable key; the server uses user cookies/claims for ordinary CRUD. The project does not configure a service-role key.
- Do not use analytics or tracking by default in MVP.
- Add retention/deletion handling for provider caches and trip revisions when user data is deleted.

## 9. Reliability and error messages

Do not expose stack traces, SQL errors, provider credentials or internal implementation. Show actionable messages such as “Route estimates are temporarily unavailable; your itinerary is still available without the map.”
