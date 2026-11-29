# 07 — API and resource register

**Important:** this is a provider shortlist and integration plan, not a guarantee that every service is unlimited/free or globally complete. Check each provider’s current terms, quotas, model capabilities and data licence again before enabling it. External service use is optional in demo mode.

## 1. Provider strategy

- Build interfaces and mock adapters first.
- Keep providers replaceable through server-side configuration.
- Do not hard-code one public endpoint across the UI.
- Cache responsibly and attribute sources.
- If a provider is unavailable or data is missing, return a typed `unavailable` result instead of invented values.
- The AI provider is OpenRouter. The selected underlying model remains configurable; do not make application correctness depend on one model.

## 2. Recommended providers and status

| Capability | Selected provider/candidate | Key required? | MVP position | Caveat |
|---|---|---:|---|---|
| AI gateway | OpenRouter | Yes (`OPENROUTER_API_KEY`) | Phase 5B gated server-side integration; mock remains default | Free router aliases may change downstream models/providers. Exact model review is required before live use. |
| AI model | An exact model slug chosen after review; no model is enabled by default | Via OpenRouter key | Live use remains explicitly gated; review price, capability, privacy terms and downstream provider first | Dynamic aliases such as `openrouter/free` can change the downstream model/provider and are rejected by the live adapter. Validate every response. |
| Database/auth | Supabase | Project URL + publishable key | Intended persistence/auth | Free tier has quotas and inactive projects may pause; RLS must be configured. |
| Map renderer | MapLibre GL JS | No | Recommended | Renderer only; separate style/tile data source required. |
| Map style | OpenFreeMap Liberty | No | Default public prototype style | Public service terms and quotas must be rechecked; configurable with `NEXT_PUBLIC_MAP_STYLE_URL`. |
| Map tiles/style | OpenFreeMap Liberty | No | Phase 4 default public prototype style | Public service terms and quotas apply; configurable via `NEXT_PUBLIC_MAP_STYLE_URL`. Attribution and provider-status disclosure are required. |
| Geocoding | Open-Meteo Geocoding | No | Phase 4 real city search | Global city/town search only; it is not comprehensive street-address geocoding. Non-commercial fair use and attribution apply. |
| Places/attractions | OpenStreetMap Overpass public instance | No | Prototype/low volume | Public instances are shared and rate-limited. Cache, cap area/radius, avoid parallel public queries and do not continuously retry 429/504. © OpenStreetMap contributors required. |
| Routing | OpenRouteService at HEIGIT | Yes (`OPENROUTESERVICE_API_KEY`) | Phase 4 real routing where configured | HEIGIT base URL is configurable. Matrix and directions use `Authorization: <key>`, validated coordinates and bounded requests. |
| Weather | Open-Meteo Forecast | No for eligible non-commercial usage | Phase 4 forecast data | Free non-commercial use is subject to fair use and attribution. Only the current provider forecast window is shown, currently no more than 16 days. |
| Currency reference | Frankfurter | No | Phase 4 optional adapter | Reference rates, not real-time bank/card FX or a guaranteed consumer conversion quote. |
| Flight prices | None selected | — | Deferred | No universally reliable, unlimited free global fare API assumed. Do not invent fares. |
| Hotel availability/prices | None selected | — | Deferred | Do not claim availability or quote live rates without a contracted/provider source. |
| Booking/payment | None | — | Out of scope | Product is a planner, not a booking platform. |

## 3. OpenRouter integration specification

### Official links

- OpenRouter developer platform: https://openrouter.ai/developers
- OpenRouter quickstart: https://openrouter.ai/docs/quickstart
- API reference and endpoints: https://openrouter.ai/docs/api-reference/overview
- API authentication: https://openrouter.ai/docs/api_reference/authentication
- Model catalogue: https://openrouter.ai/models
- Pricing: https://openrouter.ai/pricing
- Rate limits: https://openrouter.ai/docs/api-reference/limits
- Privacy policy: https://openrouter.ai/privacy/
- Provider routing and data controls: https://openrouter.ai/docs/guides/get-started/sovereign-ai

### Endpoint and authentication

- Base URL: `https://openrouter.ai/api/v1`
- Chat completions endpoint: `POST https://openrouter.ai/api/v1/chat/completions`
- Authentication: `Authorization: Bearer <OPENROUTER_API_KEY>`
- Content type: `application/json`
- Optional attribution headers: `HTTP-Referer` (local value may be `http://localhost:3000`) and `X-OpenRouter-Title` (for example `Wayfinder Local`).
- Do not make API calls from browser components. The Next.js server-side `OpenRouterAIProvider` adapter owns all requests.
- Application routes: `POST /api/ai/itinerary`, `POST /api/ai/assistant`, and `POST /api/ai/assistant/proposals`. `POST /api/ai/assistant/apply` only validates and applies a user-approved patch; it does not call an AI provider.

Use a standard chat-completions request with `model`, `messages`, appropriate generation limits and, where supported, a JSON Schema `response_format`. Model support varies. The adapter must always parse and validate the returned text with the relevant Zod schema. If structured output is unsupported or malformed, allow at most one bounded repair attempt and then return a typed error/fallback. Never trust model output just because JSON mode was requested.

### Free-model policy and limits

- OpenRouter’s `openrouter/free` and `openrouter/auto` aliases can choose different downstream models/providers over time. Wayfinder refuses these dynamic aliases for live use so the selected downstream model policy can be reviewed.
- Configure a tested exact model slug (including an exact `:free` variant where available). Do not copy a model slug from an old tutorial; check the live catalogue, capabilities and provider policy first.
- Current OpenRouter documentation states free variants are limited to 20 requests/minute and 50 requests/day on a free account; daily allowance may rise to 1,000 after at least USD 10 in purchased credits. That paid-credit threshold is not part of this ₹0 project plan. Failed attempts can count toward the daily limit. Re-check the current limits before integration because they can change.
- Do not assume every listing showing $0 has the same eligibility; use the Free Models Router or a verified `:free` variant and check the model page.
- The free router can select different models over time and can filter for required capabilities when those are requested in the API payload. Test structured output, context size, language quality, latency and tool support on actual responses; capability filtering is not a substitute for validating the returned content. Keep a mock provider for offline development and quota exhaustion.
- Add application-level rate limiting, request de-duplication, bounded token output, timeouts and useful quota error states. Do not automatically retry a failed request in a tight loop because failed requests may still consume quota.

### Privacy and data policy

Requests go through OpenRouter to a model provider. Different model providers can have different data retention, logging and training policies. Before using real trip data, review OpenRouter’s current privacy policy and the selected endpoint/provider policies. Send only the minimum context needed. Never send passwords, payment details, identity documents, precise home addresses, user email or unrelated personal notes.

The server-side adapter in `src/providers/ai/openrouter.ts` sends `provider.data_collection: "deny"` on every request. OpenRouter documents this option for Chat Completions; if the request is rejected or no eligible provider is available, the adapter fails rather than retrying without the policy. The adapter sends only a validated, allow-listed trip context; it excludes user identifiers, exact origin addresses, internal trip IDs, free-form notes and prior conversation history. Common email, phone, street-address and long payment-like digit patterns are redacted best-effort. Optional fields should be omitted unless the current AI task needs them.

This routing preference is not a Zero Data Retention guarantee and does not establish how OpenRouter itself handles request data. Continue reviewing OpenRouter’s and the selected provider’s current policies. `AI_PROVIDER=mock` is the default. Live requests additionally require an explicit page-level user choice, the current disclosure version, `OPENROUTER_LIVE_ENABLED=true`, a configured server-side key and exact model slug, and `OPENROUTER_POLICY_REVIEWED=true`. The app shows the returned model and downstream provider where available. The disclosure acknowledgement is browser-local, not permanent or server-audited consent.

No live request is made automatically on page load or by tests. Never log prompts or raw provider error bodies. A missing gate produces an explicit error rather than silently switching providers.

### Human setup steps

1. Create an account at https://openrouter.ai/ and open the API keys page: https://openrouter.ai/keys.
2. Create an API key. Do not put it in chat, source code, screenshots or Git.
3. Add the key to the local `.env.local` file as `OPENROUTER_API_KEY`.
4. Choose a specific, reviewed model slug in `OPENROUTER_MODEL`; the dynamic `openrouter/free` and `openrouter/auto` aliases are not accepted for live use.
5. After reviewing that model/provider’s policy, set `OPENROUTER_POLICY_REVIEWED=true`, `AI_PROVIDER=openrouter` and `OPENROUTER_LIVE_ENABLED=true` locally. Keep live disabled otherwise.
6. In the app, review the disclosure, record the current browser-local acknowledgement, then explicitly select OpenRouter on the page before submitting a request.

## 4. Links and documentation

### Core framework and UI

- Next.js App Router installation: https://nextjs.org/docs/app/getting-started/installation
- Next.js App Router: https://nextjs.org/docs/app
- Next.js AI coding agents guide: https://nextjs.org/docs/app/guides/ai-agents
- shadcn/ui Next.js installation: https://ui.shadcn.com/docs/installation/next
- Supabase Next.js Auth quickstart: https://supabase.com/docs/guides/auth/quickstarts/nextjs
- Supabase pricing: https://supabase.com/pricing

### Maps / OpenStreetMap ecosystem

- MapLibre GL JS docs: https://maplibre.org/maplibre-gl-js/docs/
- OpenFreeMap: https://openfreemap.org/
- OSM tile usage policy: https://operations.osmfoundation.org/policies/tiles/
- Overpass API wiki and instance notes: https://wiki.openstreetmap.org/wiki/Overpass_API
- OSM copyright and attribution: https://www.openstreetmap.org/copyright

**Superseded historical options:** Nominatim and OSRM were previously considered for geocoding and routing. They are not active Phase 4 adapters; retain only as historical alternatives.

### Weather / currency

- Open-Meteo homepage: https://open-meteo.com/
- Open-Meteo API docs: https://open-meteo.com/en/docs
- Open-Meteo terms: https://open-meteo.com/en/terms
- Frankfurter docs: https://frankfurter.dev/

## 5. What the human developer must manually provide

### Required to enable OpenRouter AI

- An OpenRouter account and an API key stored locally as `OPENROUTER_API_KEY`.
- An exact model slug in `OPENROUTER_MODEL`, selected only after reviewing current model capability, downstream provider, pricing and privacy terms. Do not use a dynamic alias as a substitute for this review.
- Optional app-attribution values: `OPENROUTER_HTTP_REFERER` and `OPENROUTER_APP_TITLE`. For local use the referer can be `http://localhost:3000`; these are not secrets.

No separate account or key from an underlying model provider is required for the OpenRouter integration. Review current pricing and policy before selecting a model; no inference is required for local development or tests.

### Required to enable signed-in persistence

1. Create a Supabase account/project: https://database.new/ or https://supabase.com/dashboard.
2. Provide the project URL.
3. Provide the publishable key (the public client key; it is not a replacement for RLS).
4. Configure Supabase Auth email/password sign-in and email delivery. For local development, allow `http://localhost:3000/auth/callback` and the password recovery redirect through that callback to `/auth/reset-password`.
5. After local migration and RLS tests pass, explicitly approve the hosted migration before applying the committed SQL migration. This app does not apply hosted migrations automatically.

Set `APP_MODE=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` locally. Ordinary requests use the authenticated user's SSR client and RLS; this implementation does not require a secret/service-role key. Never paste a credential into chat or commit one.

### Local Supabase CLI v3 workflow

The versioned Supabase configuration and migrations live under `supabase/`. This project uses Supabase CLI v3; database commands target local resources by default, while hosted targets must be explicit. Check the installed CLI with `supabase --version` and inspect commands with `supabase <command> --help` before use. Create future migrations with `supabase migration new <name>` rather than hand-naming timestamped migration files.

Run CLI commands from a directory with no application `.env.local`. Supabase CLI v3 may parse an ancestor `.env.local` even when `--workdir` is supplied. In PowerShell, from the repository root, make an isolated CLI working directory and link only the committed `supabase/` directory:

```powershell
$repoPath = (Get-Location).Path
$cliWorkPath = Join-Path $env:TEMP 'wayfinder-supabase-cli'
New-Item -ItemType Directory -Path $cliWorkPath -Force | Out-Null
$supabaseLink = Join-Path $cliWorkPath 'supabase'
if (-not (Test-Path $supabaseLink)) {
  New-Item -ItemType Junction -Path $supabaseLink -Target (Join-Path $repoPath 'supabase') | Out-Null
}
Set-Location $cliWorkPath
$supabaseCli = Join-Path $repoPath 'node_modules/.bin/supabase.cmd'
& $supabaseCli --version
$startOutput = & $supabaseCli start 2>&1
$startExitCode = $LASTEXITCODE
$startOutput | ForEach-Object {
  $line = $_.ToString()
  if ($line -match 'PUBLISHABLE_KEY|SECRET_KEY|JWT_SECRET|ANON_KEY|SERVICE_ROLE_KEY|S3_PROTOCOL_ACCESS_KEY') {
    '[local Supabase credentials suppressed]'
  } else {
    $line
  }
}
if ($startExitCode -ne 0) { throw 'Local Supabase failed to start; credential-bearing CLI output was suppressed.' }
& $supabaseCli test db
& $supabaseCli stop
```

`supabase test db` targets local by default. `supabase db push` also targets local unless `--remote` is specified. Do not use `--remote` during local verification. After explicit human approval and confirmation of the project reference, the hosted migration command from the same isolated directory is `& $supabaseCli db push --remote=PROJECT_REF` (replace `PROJECT_REF` with the approved project reference). It is not run as part of this implementation.

Manual Auth check: create an account, follow the verification email back to `/auth/callback`, sign in, request password recovery, complete the reset link, then confirm My Trips and Settings require a verified authenticated session. Test sharing in a signed-out browser context and confirm expiry/revocation yields an unavailable link.

### Optional map-style provider

MapLibre requires a style/tile source. Phase 4 uses OpenFreeMap Liberty as the default public prototype style:
`NEXT_PUBLIC_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty`.

This service remains subject to its current terms and limits and should not be treated as a production SLA. The style URL is configurable. OpenStreetMap standard raster tiles were previously considered for low-volume testing, but they are not the selected Phase 4 default.

### No manual API key normally required for these public endpoints

- Frankfurter API reference rates.
- Open-Meteo for eligible non-commercial use within its current usage rules.
- Public Overpass endpoints do not generally require a key, but they are shared community/demo services with instance-specific policies and limits. Cache results, limit geographic areas and do not continuously retry 429/504 responses.

## 6. Environment variable reference

See root `.env.example`. The app must safely default to mock providers. Expected values:

- `APP_MODE=demo|supabase` (defaults to `demo`)
- `AI_PROVIDER=mock|openrouter`
- `OPENROUTER_LIVE_ENABLED=false|true`, `OPENROUTER_POLICY_REVIEWED=false|true`
- `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL`, optional `OPENROUTER_HTTP_REFERER`, `OPENROUTER_APP_TITLE`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the publishable key is not a secret)
- `GEOCODING_PROVIDER=mock|openmeteo`
- `OPENMETEO_GEOCODING_BASE_URL=https://geocoding-api.open-meteo.com/v1`
- `PLACES_PROVIDER=mock|overpass`
- `OVERPASS_BASE_URL=https://overpass-api.de/api/interpreter`
- `ROUTING_PROVIDER=mock|openrouteservice`
- `OPENROUTESERVICE_API_KEY`
- `OPENROUTESERVICE_BASE_URL=https://api.heigit.org/openrouteservice`
- `WEATHER_PROVIDER=mock|openmeteo`
- `OPENMETEO_BASE_URL=https://api.open-meteo.com/v1`
- `CURRENCY_PROVIDER=mock|frankfurter`
- `FRANKFURTER_BASE_URL=https://api.frankfurter.dev/v2`
- `NEXT_PUBLIC_MAP_STYLE_URL`

Never put `OPENROUTER_API_KEY` or a Supabase secret/service-role key in a `NEXT_PUBLIC_` variable. This implementation does not use a Supabase secret/service-role key for ordinary user operations.

## 7. Provider integration requirements

Each adapter must have:
- A typed request/response interface.
- Timeout and bounded retry policy.
- Rate limiting and caching rules appropriate to the provider.
- Runtime validation of response payloads.
- Explicit source/provenance fields.
- A mock adapter implementing the same contract.
- A user-friendly fallback/error mapping.

The provider result envelope keeps upstream failure details distinct from the HTTP status returned by a Next.js route: `upstreamHttpStatus` and a short sanitized `upstreamDetail` describe the external response, while the actual response status is the application status. Do not log request headers, credentials, full upstream payloads or unbounded error bodies. Client components call same-origin provider routes; they must not instantiate adapters that call external services directly.

For OpenStreetMap Overpass, send one bounded, attributable query, identify the application with a `User-Agent`, cache successful results, and do not retry an overloaded public instance. For OpenRouteService directions, use the configured server-only key as the raw `Authorization` header and send coordinates in `[longitude, latitude]` order. The GeoJSON route representation is `/v2/directions/{profile}/geojson`. Frankfurter v2 single-pair rates use `/v2/rate/{base}/{quote}` and return `base`, `quote`, `date` and `rate`; validate that the returned pair matches the request. Never call a currency-conversion endpoint (Frankfurter has none).

For OpenRouter specifically, also handle HTTP 401/403, 429/quota/rate-limit, 5xx/provider errors, network timeout, empty choices, refusal/incomplete response, unsupported structured output and malformed JSON. Never leak raw provider payloads or keys to the browser.

## 8. Data licensing and attribution checklist

- Verify OSM ODbL obligations and attribution placement for database-derived features.
- Show visible “© OpenStreetMap contributors” attribution where OSM data is used.
- Follow tile cache, referrer and no-prefetch requirements for standard OSM tiles.
- Follow Open-Meteo attribution requirement where its data is shown.
- Check rights for photos, logos, descriptions and external place content. Do not scrape images from arbitrary websites.
- Keep provider licences and source URLs in an integration record before enabling new data sources.

## 9. Not selected yet / intentionally deferred

- Flight fare and booking APIs.
- Hotel price/availability APIs.
- Live transit schedules.
- Paid Google Maps/Places (Google Maps Platform requires billing account and API key; it is not part of the zero-budget baseline).
- Commercial map-tile hosting.

These are not blockers for the MVP if the UI accurately labels missing estimates and focuses on attractions, itinerary structure and local route estimates.
