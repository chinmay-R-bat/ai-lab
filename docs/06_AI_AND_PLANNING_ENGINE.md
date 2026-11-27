# 06 — AI and deterministic planning engine specification

## 1. Responsibility split

### LLM responsibilities

- Parse natural-language trip requests into structured preferences.
- Explain the meaning of preferences and ask for critical missing information.
- Rank/recommend candidate attractions from supplied retrieved candidates.
- Suggest activity combinations and alternatives.
- Draft readable activity descriptions and itinerary rationale.
- Interpret natural-language edit requests and return a structured proposed patch.

### Deterministic code responsibilities

- Validate dates, currencies and user inputs.
- Calculate all budget totals and conversions.
- Calculate schedule durations and overlaps.
- Build/sequence route legs using provider estimates.
- Enforce hard constraints and identify infeasibility.
- Apply patches only after schema and feasibility validation.
- Decide whether an itinerary status is feasible/partially feasible/infeasible.

The LLM must never be the source of truth for a numeric total, route duration, distance, live opening status or fare.

## OpenRouter model gateway

OpenRouter is the selected LLM gateway for the MVP. Implement it only inside the server-side `AIProvider` adapter. Use the configurable base URL `OPENROUTER_BASE_URL` (default `https://openrouter.ai/api/v1`) and `POST /chat/completions`; authenticate with `OPENROUTER_API_KEY` as a Bearer token. The starting model setting is `OPENROUTER_MODEL=openrouter/free`, which routes to available free models. Do not assume the underlying model remains the same between requests. A tested exact model slug may replace it later without changing application/domain code.

Use JSON Schema structured output where supported, but always validate with Zod. Free-model capabilities, context limits, latency and availability vary. Limit output tokens, timeout and retries; rate-limit generation and assistant calls at the application level. With the current documented free account allowance, plan around 50 free-variant requests/day and 20/minute, and re-check current limits before connecting. Failed requests may still count. Keep `MockAIProvider` as a first-class fallback for offline development and quota exhaustion.

Send only the minimum trip context required. OpenRouter routes requests to model providers whose data policies can differ; review the selected provider’s terms before using real user trip data. Never include names, email, exact home address, payment data or secrets in prompts. See `docs/07_API_AND_RESOURCE_REGISTER.md` and `docs/08_SECURITY_PRIVACY.md`.

The server-side adapter uses a strict allow-list for trip context and sends OpenRouter’s Chat Completions `provider.data_collection: "deny"` routing preference on every call. It fails closed rather than retrying without that preference. This is not a ZDR guarantee or a claim about OpenRouter’s own retention. Recognizable emails, phone numbers, street addresses and long payment-like digit sequences are redacted from prompt strings; this is best-effort, not a substitute for avoiding sensitive input. Prompts are not logged.

Phase 5B connects the existing OpenRouter adapter behind the AI application service. `AI_PROVIDER=mock` remains the default. Live inference requires an explicit page-level user choice, current versioned browser-local disclosure acknowledgement, `OPENROUTER_LIVE_ENABLED=true`, a server-side key, a configured exact model slug, and `OPENROUTER_POLICY_REVIEWED=true`. The dynamic aliases `openrouter/free` and `openrouter/auto` are refused because they may select different downstream providers. No live request is made automatically or by automated tests. The browser-local acknowledgement is not permanent or server-audited consent.

For itinerary generation, the model returns only candidate keys and proposed day/order values. The server rejects unknown or duplicate candidates and out-of-range schedules, derives explanations from provider-supplied names/categories and user interests, and reruns the deterministic route, budget, schedule and feasibility engines. A provider failure returns the deterministic plan with an explicit fallback label and safe failure metadata. Assistant edits use only the existing patch allowlist, are previewed, and are recalculated before user-approved local persistence.

## 2. Generation pipeline

1. **Normalize request:** validate origin, dates/days, travellers, budget amount/currency/scope, preferences and hard constraints.
2. **Resolve places:** geocode origin/destination as needed. Keep provider ID and coordinates with provenance.
3. **Collect candidates:** query places provider; filter duplicates, irrelevant categories and missing coordinates if routing is needed.
4. **Collect factual context:** opening hours, known price, route estimates and weather only when available. Store uncertainty.
5. **Select candidates:** deterministic pre-filter for feasibility; LLM scores preference match based only on candidates.
6. **Draft daily plans:** LLM proposes activity order, rationale and suggested visit windows; it may not invent timestamps or facts absent from source context.
7. **Schedule:** deterministic scheduler assigns actual local time blocks, transfers, breaks and opening windows.
8. **Route optimize:** route sequencer tests candidate ordering and minimizes route cost while respecting fixed time windows and preference score.
9. **Budget compute:** deterministic cost engine aggregates estimates and checks against budget.
10. **Validate:** inspect overlaps, missing travel legs, daily limits, closed-window conflicts, budget overruns and insufficient data.
11. **Repair:** allow one controlled AI repair suggestion for semantic issues (e.g. choose a different candidate), then rerun deterministic validation. Do not repeatedly prompt until an answer appears feasible.
12. **Return:** structured itinerary, warnings, assumptions, sources and status.

## 3. Domain contracts

Use Zod schemas and corresponding TypeScript types. Example high-level structures:

```ts
type DataStatus =
  | "verified"
  | "estimated"
  | "mock"
  | "stale"
  | "unavailable"
  | "user_provided";

type Money = {
  amount: string;          // decimal string at API/database boundary
  currency: string;        // ISO 4217
  basis: "whole_group" | "per_person" | "per_day" | "per_item";
  status: DataStatus;
  source?: string;
  fetchedAt?: string;
};

type PlaceCandidate = {
  provider: string;
  providerId: string;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  address?: string;
  openingHours?: unknown;
  knownCost?: Money;
  sourceUrl?: string;
  fetchedAt?: string;
  dataStatus: DataStatus;
};

type ItineraryActivity = {
  id: string;
  dayNumber: number;
  sequence: number;
  type: "activity" | "meal" | "rest" | "free_time" | "custom";
  placeProviderId?: string;
  title: string;
  rationale?: string;
  startLocal?: string;
  endLocal?: string;
  timezone?: string;
  durationMinutes?: number;
  estimatedCost?: Money;
};
```

The actual implementation must refine and validate every field; this snippet is illustrative, not a substitute for schemas.

## 4. Budget engine rules

### Categories

`origin_transport`, `intercity_transport`, `local_transport`, `accommodation`, `food`, `activity`, `fees`, `other`, `contingency`.

### Calculations

- Sum only comparable currencies. Convert first using a dated, identified reference rate.
- Convert `per_person` items to group totals using traveller count only when basis is explicit.
- Accommodation estimate must multiply by nights and rooms only if those quantities are known/assumed and labelled. Do not guess number of rooms for large groups.
- Daily food estimates should use a user-selected price level or sourced estimates; otherwise mark unknown.
- Contingency is a visible policy amount, e.g. a configurable percentage. Do not quietly spend it on activities.
- Distinguish committed/user-entered amount from uncertain estimate.

Budget status:
- `within_budget`: known/estimated sum <= budget and required categories sufficiently covered.
- `at_risk`: estimated sum is near budget or major category is uncertain.
- `over_budget`: calculated total > budget.
- `incomplete`: required cost categories cannot be estimated reliably.

Never label `incomplete` as “within budget”. The UI can show a known subtotal plus unknown categories.

## 5. Route sequencing and day scheduling

MVP uses a deterministic heuristic, not an optimality guarantee:

1. Split fixed-time activities from flexible activities.
2. Keep fixed-time activities in valid windows.
3. Cluster candidates geographically using coordinates/distance as a preliminary filter.
4. Use routing provider durations for feasible candidate transitions where available.
5. Greedily select a nearby next stop adjusted by user-interest score and opening-window fit.
6. For small day plans, evaluate a bounded set of alternative sequences (e.g. local swaps) and retain the lowest weighted cost.
7. Insert travel buffers, meal/rest breaks and reasonable free time.
8. Reject overlaps and day-end violations.

Suggested objective (weights should be configurable and tested):

`route_cost = 0.50 * normalized_travel_minutes + 0.20 * normalized_distance + 0.20 * lost_preference_score + 0.10 * schedule_risk`

This is a starting heuristic, not a universal truth. The engine should prefer feasible schedules over the lowest route cost. Never imply that a heuristic output is mathematically optimal.

Daily constraints should include:
- User-selected earliest start/latest finish (defaults visible/editable).
- Maximum planned activity load based on pace.
- Transfer duration between visits.
- Visit duration.
- Meal and rest time.
- Opening windows only when sourced/verified.
- Travel-time uncertainty buffer.

If route provider does not support transit/walking/cycling for a location, mark mode unavailable and do not substitute driving duration without saying so.

The deterministic domain foundation sequences one day at a time with a greedy heuristic over supplied route durations. Ties are resolved by existing sequence and activity ID. It preserves stable order when no supported transition is available, emits a missing/unsupported-route warning, and carries each supplied leg's provenance. It does not derive distances, travel durations, opening windows or preference scores, and it does not claim optimality. Missing route data remains unknown.

## 6. Feasibility validator

Check at minimum:
- Date count equals planned trip duration.
- Activity `start < end` and duration is positive.
- No overlapping activities.
- Transport leg exists between sequential distinct locations when route is required.
- Arrival time plus transfer/visit duration fits the next activity start.
- Opening windows do not conflict when verified hours exist.
- Daily travel/visit load stays within configured pace limit or emits warning.
- Budget does not silently exceed user constraint.
- Required cost coverage is shown as incomplete if estimates are missing.
- Coordinates are in valid range; distance is plausible.
- Each external fact carries source/status where applicable.

Trip-level result: `feasible`, `partially_feasible`, `infeasible`, or `not_enough_data`. Keep warnings structured with code, severity, affected entity and suggested resolution.

Budget feasibility requires the caller to identify at least one required cost category. Without that coverage contract, the validator reports insufficient data instead of treating an empty or partial cost list as within budget.

## 7. Destination ranking

Hard-filter first where possible: available days, budget feasibility (only if enough data), origin access and user exclusions. Then compute a transparent ranking from:
- Interest match.
- Travel effort/time fit.
- Estimated budget fit.
- Season/weather suitability only with relevant sourced information.
- Duration suitability.
- Data confidence/completeness.

Show the user why a destination ranked well. Do not present a score as an objective truth; call it a “match score” and explain factors.

## 8. AI prompt and output safeguards

System/developer prompt should tell the model:
- Use only the supplied place candidates and source facts for factual claims.
- Never invent costs, opening hours, distances, travel time, availability or booking status.
- Return JSON matching a provided schema; no prose wrapper.
- Use `null` or `unknown` for missing data.
- Do not claim to have visited or booked anything.
- Preserve explicit must-see and exclude preferences.
- Prefer realistic pacing and leave slack.
- For edits, return only a structured patch plus a short user-visible explanation.

Validate output. If parsing fails, perform at most one schema-repair retry with the invalid output and validation errors. If still invalid, use a safe failure/fallback; never try to execute raw model-generated code or SQL.

## 9. Assistant edit proposal contract

A proposal should contain:
- `summary` (user-readable).
- `operations`: typed `add_item`, `remove_item`, `replace_item`, `move_item`, `update_duration`, `update_time`, `update_budget_preference`.
- `affected_item_ids`.
- `assumptions`.
- `requires_confirmation: true`.

Server applies proposal to an in-memory copy, validates all constraints, and returns before/after impact. Only after user confirmation does the server save a new revision and update the trip.

## 10. Caching, rate limits and provenance

Cache geocoding/place/routing/weather/currency data according to provider terms and reasonable freshness windows. Cache keys must include query parameters and provider. Store `fetched_at`, source and provider status. Do not cache private user data across users. Respect provider-specific request caps and attribution.

AI routes cap JSON request bodies at 512 KB and apply per-minute in-memory limits: itinerary generation 10, assistant answers 20, change proposals 5, and proposal application 20. The limiter is per Node.js process and resets on restart; it is not distributed across workers or instances. It uses the first `X-Forwarded-For` value as a local-development key, which must be replaced with a trusted identity/IP source before public deployment. Do not treat these development limits as production abuse protection.
