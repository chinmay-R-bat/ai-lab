# 11 — Decisions, assumptions and backlog

## 1. Confirmed decisions

| Area | Decision | Reason |
|---|---|---|
| Audience | Everyone | Product is not restricted to one traveller segment |
| Geography | Global target | Provider coverage must be treated transparently |
| Platform | Web | User will build in VS Code with Copilot |
| AI strategy | Hybrid | LLM + retrieved data + deterministic calculations/optimization |
| LLM gateway | OpenRouter, with `AI_PROVIDER=mock` by default | Single configurable API gateway; live use requires an exact reviewed model slug and downstream-provider review |
| Live AI activation | Mock by default; live requires explicit server gates, current local disclosure acknowledgement and per-page user selection | Prevents accidental inference and makes provider/model selection explicit |
| Live model policy | Reject dynamic `openrouter/free` and `openrouter/auto` aliases until a specific model slug can be reviewed | These aliases can select different downstream providers; never assume one stable provider |
| Budget | ₹0 development budget | Prefer OSS and free tiers; keep mock mode |
| Frontend/backend | Next.js modular monolith | Simplifies local work and Copilot development |
| Database/auth | Supabase Auth + Postgres with RLS; Phase 6 code and local migration are implemented | User-scoped SSR sessions and RLS secure cloud trips; demo remains the default, and remote migration is approval-gated |
| Mapping renderer | MapLibre GL JS | Open source; style/tile provider remains separately configurable |
| Map style | OpenFreeMap Liberty | Default public prototype style; configurable with `NEXT_PUBLIC_MAP_STYLE_URL` |
| Geocoding | Open-Meteo | Selected for city/town search with public-service fair-use limits |
| Attractions | OpenStreetMap Overpass | Selected for low-volume OSM attraction discovery with attribution |
| Routing | OpenRouteService / HeiGIT | Selected matrix and directions provider; requires server-side `OPENROUTESERVICE_API_KEY` |
| Weather | Open-Meteo | Selected forecast provider; forecasts beyond the supported 16-day window remain unavailable |
| Currency | Frankfurter | Selected dated reference-rate provider; reference rates are not guaranteed bank/card rates |
| PDF | Browser print/PDF | Avoid paid generation dependency |
| Deployment | Deferred | Not part of current build |

## 2. Assumptions to validate during implementation

- User is comfortable with a local Next.js project and can provide provider accounts/keys later.
- Demo/mock providers are acceptable while integrations are built.
- Budget means total trip budget by default, but the form lets user choose whole trip vs per person.
- Booking is not required; the product produces planning estimates and external research links only.
- Public data providers are prototypes only unless their policies explicitly support the planned usage.
- Phase 2 uses one local date and an end time later than the start time within that date for activities. Cross-midnight activity types should be split or get an explicit end-date model in a later phase.
- Phase 3 mock travel times are generated deterministically from a synthetic pair hash and are labelled mock. They are not geographic estimates or route-provider output.
- Demo mode persists structured trips and edited activities in browser localStorage. Supabase mode uses account-owned cloud persistence; local browser copies remain available for recovery and explicit import.
- Phase 4 uses public Open-Meteo, Overpass and OpenFreeMap services only within their applicable fair-use, shared-service and attribution limits.
- OpenRouteService is enabled only when `OPENROUTESERVICE_API_KEY` is present and `ROUTING_PROVIDER=openrouteservice`; missing credentials preserve the mock/unavailable fallback.

### Superseded provider candidates

- Nominatim was considered for geocoding, but it is superseded by Open-Meteo for the Phase 4 implementation.
- OSRM was considered for routing, but it is superseded by OpenRouteService / HeiGIT for the Phase 4 implementation.

These are retained only as historical alternatives. They are not active provider selections and should not be documented as configured services unless a later phase explicitly reopens that decision.

## 3. Open decisions that do not block the MVP

- Final brand/product name and logo.
- Exact fonts and photography direction.
- Whether first MVP default currency should be INR or browser locale (recommend browser locale with INR fallback when locale indicates India).
- Whether user can create a multi-city itinerary in the first UI release (data model supports it; UI may follow after single-destination flow works).
- Which map style/tiles provider should be used after local experimentation.
- Which exact OpenRouter model slug to approve after reviewing quality, structured-output support, pricing and downstream-provider privacy terms. The gateway is decided; live use remains blocked until review.
- The current browser-local consent mechanism is not server-audited. Do not treat it as durable consent for a multi-user deployment.

## 4. Deferred backlog

- Live flight and hotel pricing/availability.
- Bookings/payments.
- Group voting and collaborative editing.
- Offline map tile downloads.
- Real-time transit feeds.
- Visa/immigration guidance.
- Accessibility-aware route profiles beyond user-provided constraints.
- Family age-based recommendation engine.
- Travel alerts and automatic plan changes.
- Advanced optimizer such as OR-Tools in a separately extracted service.

## 5. Product rules for future changes

Any change that introduces payment, booking, public deployment, a paid provider, sensitive personal data, or a new backend service must be reviewed with the human developer and documented before implementation.

Before connecting OpenRouter to a user-facing flow, disclose that trip context is sent through OpenRouter to a downstream model provider. Include only the typed trip fields needed for that task and require `data_collection: "deny"` routing; fail closed if the provider policy cannot be honored. This preference is not a ZDR guarantee.
