# 05 — Data model and persistence design

## 1. Core modelling principles

- Model a trip as structured relational data, not one giant LLM text blob.
- Store raw provider facts separately from itinerary choices where practical.
- Store an ISO currency code with every money amount.
- Keep latitude/longitude as numeric coordinates with documented order (`lat`, `lng`).
- Keep event times in destination-local timezone with an IANA timezone identifier; store normalized UTC timestamps when a real date/time exists.
- Preserve provenance: source name, source URL/identifier, retrieved timestamp, data status and confidence when provided.
- Use UUID primary keys and timestamps.

## 2. Main entities

### `profiles`
- `id` UUID referencing `auth.users.id`.
- `display_name` nullable.
- `preferred_currency` ISO 4217 code.
- `locale` nullable.
- `created_at`, `updated_at`.

### `trips`
- `id` UUID.
- `owner_id` UUID.
- `title`.
- `planning_mode`: `known_destination | discover_destination`.
- `origin_name`, `origin_place_id`, `origin_lat`, `origin_lng` nullable until resolved.
- `start_date`, `end_date` nullable for flexible dates.
- `duration_days` positive integer.
- `destination_timezone` nullable.
- `traveller_count` positive integer.
- `budget_amount` decimal/numeric; `budget_currency` ISO code.
- `budget_scope`: `whole_trip | per_person`.
- `include_origin_transport` boolean.
- `travel_pace`: `relaxed | balanced | packed`.
- `transport_preferences` JSON array of controlled enum strings.
- `accommodation_level` nullable enum.
- `interests` JSON array of normalized tags.
- `custom_preferences` JSONB (bounded, validated, no secrets).
- `status`: `draft | generating | generated | modified | archived | failed`.
- `created_at`, `updated_at`.

### `trip_destinations`
- `id`, `trip_id`, `sequence`, `name`, `country_code`, `place_id`, `lat`, `lng`, `timezone`.
- Allows multi-city routes without assuming one destination.

### `attractions`
- `id` internal UUID.
- `provider`, `provider_place_id`, `name`, `category`, `description` nullable.
- `lat`, `lng`, `address`, `country_code`.
- `website_url`, `image_url` nullable and allowed only from trusted/authorized source.
- `opening_hours` JSONB nullable with `opening_hours_status`.
- `entry_cost_amount`, `entry_cost_currency` nullable.
- `source_url`, `fetched_at`, `data_status`, `license_notes`.
- Unique constraint on `(provider, provider_place_id)` when provider ID exists.

### `trip_days`
- `id`, `trip_id`, `day_number`, `local_date` nullable, `timezone`, `title` nullable.
- `planned_start_local`, `planned_end_local` nullable.
- `created_at`, `updated_at`.

### `itinerary_items`
- `id`, `trip_id`, `trip_day_id`, `sequence`.
- `item_type`: `activity | meal | rest | free_time | transfer | custom`.
- `attraction_id` nullable.
- `title`, `description`, `reason` nullable.
- `start_at`, `end_at` nullable (timestamps or local-time representation with timezone; choose one canonical implementation and document it).
- `duration_minutes` nullable.
- `estimated_cost_amount`, `estimated_cost_currency` nullable.
- `cost_basis`: `whole_group | per_person | per_item` nullable.
- `data_status`, `source_url` nullable.
- `user_approved` boolean default false until user confirms/generated approval logic.
- `created_at`, `updated_at`.

### `transport_legs`
- `id`, `trip_id`, `from_item_id`, `to_item_id`, `sequence`.
- `mode`: `walk | bicycle | drive | transit | rail | flight | ferry | unknown`.
- `distance_meters`, `duration_minutes` nullable.
- `estimated_cost_amount`, `estimated_cost_currency` nullable.
- `route_geometry` nullable (GeoJSON/polyline; keep storage size bounded).
- `provider`, `source_url`, `fetched_at`, `data_status`.

### `budget_items`
- `id`, `trip_id`, `itinerary_item_id` nullable.
- `category`: `origin_transport | intercity_transport | local_transport | accommodation | food | activity | fees | other | contingency`.
- `label`, `amount`, `currency`, `quantity` nullable, `unit_amount` nullable.
- `scope`: `whole_group | per_person | per_day | per_item`.
- `status`: `user_provided | provider_quote | estimated | mock | unknown`.
- `source_name`, `source_url`, `fetched_at`, `notes`.

### `trip_revisions`
- `id`, `trip_id`, `created_by`, `revision_number`, `change_summary`.
- `snapshot` JSONB containing the validated trip state at that revision.
- `created_at`.

### `assistant_messages` (P1)
- `id`, `trip_id`, `user_id`, `role`, `content`, `structured_proposal` nullable JSONB, `status`, `created_at`.
- Do not store unnecessary provider reasoning or hidden chain-of-thought. Store user-visible response and typed proposal only.

### `share_links`
- `id`, `trip_id`, `token_hash`, `include_budget` boolean, `expires_at` nullable, `revoked_at` nullable, `created_at`.
- Store hash only; never persist raw token.

### `saved_places` (P1)
- `id`, `user_id`, `attraction_id`, `created_at`.

## 3. Relationship diagram

```mermaid
erDiagram
  PROFILES ||--o{ TRIPS : owns
  TRIPS ||--o{ TRIP_DESTINATIONS : includes
  TRIPS ||--o{ TRIP_DAYS : has
  TRIPS ||--o{ BUDGET_ITEMS : budgets
  TRIPS ||--o{ TRIP_REVISIONS : versions
  TRIPS ||--o{ SHARE_LINKS : shares
  TRIP_DAYS ||--o{ ITINERARY_ITEMS : schedules
  ITINERARY_ITEMS ||--o{ TRANSPORT_LEGS : connects
```

This diagram reflects the Phase 6 tables in the committed migration. Attraction catalog records, saved places, and assistant conversation messages are not cloud tables in this migration; existing saved places remain browser-local and assistant conversation text is not persisted.

## 4. Supabase security and access rules

Enable RLS on every table containing user or trip data.

- `profiles`: user can select/update only their own profile.
- `trips`: owner can select/insert/update/delete only rows where `owner_id = auth.uid()`.
- Child trip tables: permit access only when the related `trip_id` belongs to `auth.uid()`.
- `share_links`: owner manages links; public share resolution is limited to the fixed-search-path `resolve_trip_share` function, which validates expiry/revocation and returns only an explicit safe projection. Do not grant anonymous SELECT on private trip tables.
- `attractions`: public read-only cached provider data may be accessible according to provider licensing; user-sourced private notes do not belong in this table.
- Never rely solely on a hidden/disabled UI button for authorization.

## 5. Money and time storage

- Use `numeric`/decimal semantics for currency values, not floating-point arithmetic for persisted money.
- Use ISO 4217 currency codes.
- Exchange rates must include base currency, quote currency, rate, effective date and provider. Label them reference rates, not live bank/card rates.
- For itinerary activities, use destination-local timezone. Handle daylight saving transitions and date rollovers. A trip crossing timezones needs each activity/leg to know its relevant timezone.

## 6. Demo mode

Provide seeded demo trips/places using static JSON fixtures. The `LocalTripRepository` and `SupabaseTripRepository` implement the asynchronous trip repository contract. Demo mode remains the default, uses local storage and is usable without credentials. Cloud mode keeps local structured trips intact during explicit imports. Seed fixtures must have `data_status: mock` and clearly synthetic costs.

## 7. Migrations and constraints

Create schema/migrations with the Supabase CLI migration workflow and commit them. Include unique indexes, foreign keys, check constraints and indexes for ownership, parent references and token hashes. Never edit a remote schema manually without a migration file.

## 8. Phase 6 persisted representation

The migration `supabase/migrations/20261129142512_wayfinder_phase6.sql` creates `profiles`, `trips`, `trip_destinations`, `trip_days`, `itinerary_items`, `transport_legs`, `budget_items`, `trip_revisions`, and `share_links`. Each row is owner-scoped directly or through its trip parent.

`trips.current_snapshot` and `trip_revisions.snapshot` store the complete Zod-validated `StructuredTripDraft`, so data not promoted to relational columns still survives cloud round trips. Relational child rows are synchronized atomically from the same snapshot through `save_trip_snapshot`. `legacy_local_id` plus a unique `(owner_id, legacy_local_id)` partial index makes browser imports retry-safe. The import UI validates and previews each complete structured trip, reports row-level outcomes and does not clear browser storage.

The migration was generated through Supabase CLI v3's `migration new` workflow. CLI v3 database commands target local resources by default; use the migration runbook in `docs/07_API_AND_RESOURCE_REGISTER.md` and require explicit approval before any `--remote` command.
