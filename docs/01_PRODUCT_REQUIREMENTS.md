# 01 — Product Requirements Document (PRD)

**Version:** 1.0 baseline  
**Status:** Ready for implementation planning  
**Working product name:** Wayfinder (provisional)

## 1. Problem statement

Travel planning is fragmented across maps, attraction lists, blogs, weather services and budget spreadsheets. Travellers often create schedules that are geographically inefficient, exceed their budget, ignore travel time or depend on uncertain information. Generic text generation can produce plausible prose without validating those constraints.

## 2. Product goal

Let a traveller create a practical, personalized, budget-aware itinerary for a destination anywhere in the world, or discover a suitable destination when they have not chosen one yet.

## 3. Success outcomes

A successful plan should:

- Match stated interests and travel style.
- Fit the available dates/days and daily time limits.
- Fit the budget or explicitly explain why it cannot.
- Minimize avoidable travel while respecting opening windows and user preferences.
- Distinguish verified facts, estimates, mock data and unavailable data.
- Be editable without losing unrelated approved content.

## 4. Target users and user needs

### Broad user groups

- Solo traveller: wants a safe, efficient and personal schedule.
- Couple/friends: wants shared interests and a balanced pace.
- Family: wants age-appropriate activities, breaks and manageable transfers.
- Budget traveller/student: needs transparent costs and alternatives.
- Experience-led traveller: wants activities matched to themes such as food, history, nature, art, nightlife or adventure.
- Destination-undecided traveller: needs suggestions based on origin, budget and available days.

The product should not assume that one traveller type is the default. Group planning beyond a single set of shared preferences is a later enhancement.

## 5. Primary use cases

**UC-01 Plan a known destination:** enter trip details → generate → inspect → edit → save/export.  
**UC-02 Discover a destination:** enter constraints/interests → receive ranked candidates → compare → select → continue to planning.  
**UC-03 Change a trip:** open a saved plan → ask or edit → preview change → validate → apply.  
**UC-04 Share a trip:** create a read-only link → share → revoke or expire.  
**UC-05 Export a plan:** print or download a clean itinerary document.

## 6. Functional requirements

### FR-01 Trip request configuration — P0

Required or conditionally required fields:
- Starting point (city/airport/place; coordinates may be resolved later).
- Mode: known destination or discover a destination.
- Destination(s) for known-destination mode.
- Travel dates OR duration plus a start date/flexible-date choice. The app must not infer missing dates silently.
- Number of travellers.
- Budget amount, currency and scope (`whole_trip` or `per_person`).
- Whether origin-to-destination transport is included in the budget.
- Interests (multi-select) and optional custom text.

Optional fields: traveller categories/ages if relevant, travel pace (relaxed/balanced/packed), preferred transport, accommodation level, dietary/accessibility notes, domestic/international preference, climate preference, must-see places, excluded activities and notes.

Acceptance:
- Inline field validation and accessible labels.
- User can skip optional fields.
- Date and duration combinations are validated.
- The user can review a normalized summary before generation.

### FR-02 Destination discovery — P0

- Collect origin, budget, available duration, interests and optional geographic preferences.
- Retrieve candidate locations from configured sources or demo catalog.
- Filter out candidates that fail hard constraints when sufficient cost/travel data exists.
- Rank remaining candidates by preference fit, travel effort, budget fit and duration suitability.
- Show reason for recommendation, estimated trip cost, estimated travel time and data confidence/source.
- Let the user compare and select a candidate.

Acceptance: no candidate may be represented as a guaranteed affordable trip when required transport/accommodation data is missing. Show “cost estimate incomplete” where appropriate.

### FR-03 AI itinerary generation — P0

Produce structured output with:
- Trip summary and assumptions.
- Day objects with date and local timezone where known.
- Ordered activities with start/end time, visit duration, place reference, rationale and data status.
- Transport legs between consecutive places, including mode, distance and travel-time estimate when available.
- Meal/rest/free-time blocks where appropriate.
- Budget estimate items with category, amount, currency, per-person/group scope and source/status.
- Warnings, missing information and alternative activities.

Acceptance: AI text alone is not a valid itinerary. The generated structure must validate against the domain schema and then pass the deterministic feasibility engine.

### FR-04 Budget engine — P0

- Support multiple currencies.
- Store every monetary amount with an ISO currency code.
- Support whole-trip and per-person budget scope.
- Include origin transport only when the user says it is included.
- Itemize transport, accommodation, food, local transport, attractions, fees and contingency.
- Calculate totals in code; convert using dated reference rates only when necessary.
- Distinguish user-provided, provider-retrieved, estimated and mock costs.
- Flag unknown categories and possible budget overrun.
- Offer cheaper alternatives without automatically changing user-approved items.

Acceptance: no summing raw amounts from different currencies. If conversion is unavailable, show separate totals or a clear error.

### FR-05 Route and schedule engine — P0

- Resolve each selected location to coordinates where possible.
- Retrieve route/duration estimates from a provider when configured.
- Use a deterministic fallback estimate only if clearly marked as approximate; never imply traffic-aware precision.
- Cluster nearby activities and sequence them to reduce unnecessary travel.
- Respect fixed opening/closing windows only when verified data exists.
- Include activity duration, transfer duration, meals/rest and user-selected daily start/end preferences.
- Identify overlaps, impossible travel, excessive daily travel and overfilled days.

Acceptance: any itinerary schedule conflict is surfaced before the trip is marked feasible.

### FR-06 Interactive itinerary editor — P0

- Add, remove, replace and reorder activities.
- Edit visit duration and time when permitted.
- Recalculate relevant route legs, day schedule and budget after every accepted change.
- Keep an undoable revision/snapshot.
- Do not silently remove unrelated activities.
- Explain when an edit makes the plan infeasible and propose options.

### FR-07 Context-aware AI assistant — P0

- Understand the currently open trip and the user's instruction.
- Answer trip-specific questions using the current structured itinerary and retrieved sources.
- Return proposed patches, not direct unvalidated database mutations.
- Validate proposal, show a preview/diff and ask user to apply or discard.
- Keep conversation history scoped to the trip and user.
- If unsupported data is requested, explain the gap rather than fabricate it.

### FR-08 Maps — P0

- Show origin/destination/attraction pins and itinerary route lines when available.
- Selecting a map marker highlights its activity in the itinerary and vice versa.
- Display map provider attribution.
- Do not promise live traffic unless provider supports it and it is enabled.
- If maps fail, retain a usable list/timeline and provide external directions links where possible.

### FR-09 Save and manage trips — P0/P1

- Signed-in users can save, reopen, duplicate and delete their trips.
- A demo mode can use local persistence but must clearly label it as device-local and not account-backed.
- Provide draft/generated/modified states.

### FR-10 PDF export and sharing — P1

- Provide a print-friendly export with trip summary, daily schedule, budget, route notes and data disclaimer.
- Create read-only share links with unguessable tokens, revocation and optional expiry.
- Never expose private user profile details in shared output.

### FR-11 Weather context — P1

- Show forecast only for the relevant date range and provider coverage.
- If the trip is outside the forecast horizon, label climate/history as seasonal context only if a reliable dataset exists; otherwise omit.
- Weather may suggest alternatives but must not silently edit the trip.

## 7. Non-functional requirements

- Responsive desktop/tablet/mobile layouts.
- Accessible keyboard navigation, focus states, semantic structure and labelled controls.
- TypeScript strict mode and runtime schema validation.
- Server-side secret handling and database row-level security.
- Graceful provider timeout, failure and rate-limit handling.
- Observability through safe structured logs; never log secrets or full sensitive prompts.
- Unit and integration tests for all money/time/route calculations.
- No deployment work in current development stage.

## 8. Explicit non-goals for MVP

- Booking flights, hotels, trains, restaurants or activities.
- Payment processing or collecting card data.
- Confirming live fare/room/ticket availability.
- Real-time group voting/collaboration.
- Full offline map tile packs.
- Guaranteed global completeness of attraction data.
- Automatic visa/legal/health advice. Travel document requirements may be linked to official sources later, but not inferred.

## 9. Priority definitions

- **P0:** Required for a credible end-to-end local MVP.
- **P1:** Important, but can follow the first working vertical slice.
- **P2:** Later enhancement.

The roadmap document contains the planned sequence and acceptance gates.
