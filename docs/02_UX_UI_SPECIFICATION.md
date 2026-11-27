# 02 — UX/UI specification

**Design direction:** premium editorial travel utility — calm, image-led, structured and highly usable. Avoid a generic “AI dashboard” appearance.  
**Working name:** Wayfinder (provisional).

## 1. Experience principles

1. **Inspire, then organize:** the landing and discovery pages can be expressive; planning screens become more structured and information-dense.
2. **One primary action per screen:** users should always know the next step.
3. **Progressive disclosure:** collect essential inputs first; hide advanced preferences in expandable sections.
4. **Explain decisions:** show why a place is suggested and what data is estimated.
5. **Human-in-control editing:** preview AI modifications and show their impact before applying.
6. **Readable at a glance:** daily schedules, costs and travel legs must be scannable.

## 2. Visual identity and design tokens

### Direction

- Mood: warm, confident, worldly, quietly premium.
- Base background: warm off-white / pale sand, not pure white everywhere.
- Primary text: deep ink/charcoal.
- Main accent: deep teal or forest green.
- Secondary accent: muted terracotta/coral for highlights, not error states.
- Cards: white or very pale neutral surfaces with thin neutral borders and restrained shadows.
- Typography: expressive serif or high-character display face for large editorial headings; highly legible sans-serif for UI, forms, labels and data. Use bundled/Google-font option only after confirming setup and licensing; system fallbacks must work.
- Photography: destination imagery as inspiration and context, not as evidence of live conditions. Use curated licensed assets or local placeholders; avoid hotlinking random images.

### Tokens (initial suggestion; tune in code)

- `--background`: warm ivory `#F7F6F1`
- `--surface`: `#FFFFFF`
- `--surface-muted`: `#F0F1EC`
- `--text`: `#1D2926`
- `--text-muted`: `#6F7973`
- `--primary`: `#176B5B`
- `--primary-strong`: `#105044`
- `--accent`: `#D98663`
- `--border`: `#E4E7E1`
- `--success`: `#287A56`
- `--warning`: `#A9681B`
- `--danger`: `#B74742`

Use CSS variables and accessible contrast; treat these as starting values, not immutable brand colors.

### Shape and density

- Main content max width around 1280–1360px.
- Desktop page gutter around 32–48px; tablet around 24px; mobile around 16px.
- Card radius 14–20px; buttons/input radius 10–12px.
- Use subtle 1px borders; avoid excessive glassmorphism, gradients, neon colors and deep drop shadows.
- Icons from Lucide, consistent stroke width. Icons must not replace text labels for primary actions.

## 3. Global navigation and responsive shell

### Public shell

- Desktop: top navigation with wordmark, Discover, Plan a Trip, How it works, Sign in / My trips.
- Mobile: compact header with brand and menu; prominent bottom or full-width CTA where useful.

### Signed-in app shell

- Desktop: left sidebar (Discover, Plan a Trip, My Trips, Saved Places, Settings) and a top bar with page title, help/profile menu.
- Tablet: collapsible sidebar.
- Mobile: compact top bar and bottom navigation for the four highest-frequency destinations; secondary links in menu.

Never make an interaction desktop-only. Drag/reorder also needs accessible move-up/move-down buttons on mobile and keyboard.

## 4. Route and screen inventory

| Route | Screen | Access | Main purpose |
|---|---|---|---|
| `/` | Landing | Public | Explain product and start planning |
| `/discover` | Destination discovery | Public/app | Find destinations from constraints |
| `/plan/new` | Trip builder | Public/app | Configure a trip |
| `/plan/review` | Request review | Session | Confirm trip inputs before generation |
| `/plan/generating` | Planning progress | Session | Show honest generation stages |
| `/trips` | My trips | Signed-in/demo | Browse saved trips |
| `/trips/[tripId]` | Trip workspace | Owner | Overview, itinerary, map, budget, assistant |
| `/share/[token]` | Shared trip | Link access | Read-only public view of allowed trip data |
| `/auth/sign-in` | Sign in | Public | Authentication |
| `/auth/sign-up` | Sign up | Public | Account creation |
| `/settings` | Preferences/settings | Signed-in | Currency, profile and privacy controls |

For the MVP, `plan/review` and `plan/generating` can be states within the trip builder rather than standalone routes if preserving the state across reloads is simpler. Do not create unnecessary routes solely to match this table.

## 5. Screen-by-screen specification

### Screen 1 — Landing page (`/`)

**Goal:** make the value clear in seconds and drive users to Plan or Discover.

Sections, in order:
1. Header with logo/wordmark, Discover, How it works, My Trips/Sign in.
2. Hero: editorial destination image composition, headline such as “A better trip starts with a smarter plan”, short explanation, primary `Plan a trip` and secondary `Discover destinations` CTAs.
3. Compact planning form teaser: destination/origin, budget, days; submitting continues to the full builder.
4. “How it works” three-step section: Tell us → We optimize → Make it yours.
5. Feature highlights: budget-aware, realistic routes, editable AI plan.
6. Destination inspiration cards from curated/demo data with demo marker where needed.
7. Footer with data/source note, privacy, terms placeholder and contact placeholder.

Interactions:
- `Plan a trip` navigates to `/plan/new`.
- `Discover destinations` navigates to `/discover`.
- Inspiration cards open destination detail/selection state, not a fake booking page.

States: normal, narrow mobile, image fallback, no remote imagery. Avoid fake testimonials, user counts and ratings.

### Screen 2 — Destination discovery (`/discover`)

**Goal:** find viable destinations when the user has not chosen one.

Desktop layout:
- Header title and concise helper text.
- Left filter panel (origin, budget, budget scope, days, interests, distance/domestic/international, optional dates).
- Main results panel with result count, sort controls and destination cards.
- Optional map/list toggle; map is not required to use results.

Destination card fields:
- Destination name and country/region.
- One licensed/local image or neutral placeholder.
- “Why it matches” reason tags.
- Estimated travel effort from origin (only when available).
- Estimated budget range or “cost estimate incomplete”.
- Data freshness/source indicator.
- `View trip idea` and `Plan this destination` actions.

Sorting: Best match (default), Lowest estimated cost, Shortest travel effort. Never use price sorting if prices are missing or incomparable.

Empty state: ask user to relax a filter; do not invent results. Provider error: show retry plus demo results only when clearly labelled as demo.

### Screen 3 — Trip builder (`/plan/new`)

Use a clear stepper with 3 steps; keep a persistent summary panel on wide desktop and a collapsible summary on mobile.

**Step 1: Where and when**
- Mode selector: “I know my destination” / “Help me choose”.
- Origin field with explicit search/resolve action.
- Destination field (known destination mode only); allow multiple cities as an advanced option but do not overcomplicate initial form.
- Date range OR duration. If a date range is selected, derive duration. If flexible, ask for number of days and an optional start window.
- Traveller count.

**Step 2: Budget and travel style**
- Amount, currency dropdown and budget scope: entire group or per person.
- Toggle: include travel from origin in budget.
- Travel pace: relaxed / balanced / packed, with short explanations.
- Transport preference: no preference / flight / train / bus / car / mixed.
- Accommodation level: budget / standard / comfort / luxury (planning preference only; not an availability claim).

**Step 3: Interests and constraints**
- Multi-select interests with icon/label chips: nature, adventure, beaches, food, history/culture, art, architecture, nightlife, shopping, family-friendly, wellness, photography, religious/heritage, theme parks.
- Custom interests text.
- Optional accessibility, dietary, must-see, avoid and notes fields.
- Review button.

Validation:
- Currency and amount required.
- Days >= 1; traveller count >= 1.
- Destination required in known destination mode.
- Dates must form a valid range; timezone must be handled at destination local time where known.
- Do not silently infer travel origin or include/exclude intercity transport.

### Screen 4 — Review request

Show normalized request as editable summary cards: route, dates/duration, travellers, budget scope/currency, included transport, interests, pace and optional constraints.

Show missing-data notices (for example, no flight fare provider configured) before generation. Primary CTA: `Generate itinerary`. Secondary: `Edit details`.

### Screen 5 — Planning progress

Display truthful stages driven by actual application work:
1. Understanding travel preferences.
2. Finding candidate places.
3. Building a draft schedule.
4. Estimating routes and expenses.
5. Checking feasibility.

Do not fake exact percentages or imply a provider request is running if it has not started. If one provider fails, show which information is unavailable and continue with a safe fallback when possible. Allow cancel/retry.

### Screen 6 — Trip workspace (`/trips/[tripId]`)

This is the core product screen. Desktop: trip title/header; a horizontal tab row (`Overview`, `Itinerary`, `Map`, `Budget`); AI assistant as a right-side expandable panel. Mobile: tabs become horizontally scrollable or a compact selector; assistant opens as a full-height sheet.

Header contents:
- Trip title and destination path.
- Date range, traveller count and status.
- Actions: Edit trip settings, Share, Export PDF, More.
- Data quality/estimate note close to the trip summary.

**Overview tab**
- Summary metrics: days, people, estimated total, budget remaining/overrun, total planned travel time.
- Daily preview cards with first few activities.
- Important warnings and assumptions at top.
- Map preview with selected itinerary points if configured.

**Itinerary tab**
- Day navigation list or day selector.
- Each day shows a vertical timeline.
- Activity card: local time, title, type, estimated visit duration, short reason, source/data status and estimated cost when available.
- Transport leg between cards: mode, estimated duration/distance, route confidence/source.
- Actions: edit, replace, remove, move up/down, add activity.
- Drag-and-drop may be added, but provide keyboard-accessible move controls.
- Show unscheduled/free-time blocks rather than overfilling every minute.

**Map tab**
- Map canvas with numbered markers that match itinerary order.
- Selected item highlight and details drawer/card.
- Route lines only where route data exists.
- Map provider attribution always visible.
- Fallback list when map style/provider unavailable.

**Budget tab**
- Total budget, estimated spend, buffer and remaining/overrun.
- Category breakdown (transport, stay, food, local transport, activities, other, buffer).
- Each row: amount, currency, group/per-person basis, status (user-provided/provider estimate/modelled/mock/unknown), source and last checked if available.
- Alternatives section for cost reduction.
- Never hide missing major cost categories; show `Not estimated`.

### Screen 7 — Edit activity / add place drawer

Fields: place, day, visit duration, preferred time/window, estimated cost if user chooses to supply it, notes. Display nearby alternatives using provider data or demo data. On save, run feasibility validation and show the impact: day travel time, budget change, warnings. Actions: `Apply change` and `Cancel`.

### Screen 8 — AI assistant panel

- Context header: “Ask about this trip”.
- Starter prompts: make this day more relaxed; lower the budget; add a food experience; suggest a rainy-day alternative.
- Messages with citations/source labels when a factual provider lookup was used.
- When proposing an edit, show a change summary card and impact preview (time/cost/route changes).
- Buttons: `Apply changes` and `Discard`.
- Clearly distinguish advice from modifications. The assistant cannot book anything.

### Screen 9 — My Trips (`/trips`)

- Page title, `Plan a trip` CTA.
- Search and filter by upcoming, past, drafts, destination.
- Trip cards: destinations, dates, travellers, last edited, estimated cost status, thumbnail/placeholder.
- Actions: open, duplicate, delete.
- Empty state: helpful CTA and demo sample only if visibly labelled.

### Screen 10 — Shared trip (`/share/[token]`)

- Read-only version of public-safe trip content.
- Display owner-provided title, dates, day schedule, routes and budget only if owner explicitly includes budget.
- No private notes, email, profile fields, internal messages or edit controls.
- Show “Shared itinerary — view only”, data limitations and generated date.
- Invalid/revoked/expired token: safe not-found/expired message without leaking trip existence.

### Screen 11 — Authentication

Sign-in/sign-up with accessible form labels, validation and error recovery. Do not block exploring the demo before account setup. When Supabase is configured, persist user-owned trips securely. Avoid implementing OAuth providers until chosen and configured.

### Screen 12 — Settings

- Preferred display currency and locale.
- Default traveller count/pace/interests (optional profile preferences).
- Account/session controls.
- Privacy/export/delete account actions as supported by backend.
- Clear demo-mode indication when unauthenticated local data is used.

## 6. Shared components

- AppHeader, AppSidebar, MobileNav.
- PageHeader, Breadcrumbs, Stepper.
- DestinationSearch, LocationPicker, CurrencyInput, DateRangePicker.
- InterestChipGroup, PreferenceSection, BudgetScopeSelector.
- DestinationCard, EstimateBadge, DataSourceNote.
- TripSummaryCard, DayTimeline, ActivityCard, TransportLegCard.
- BudgetBreakdown, BudgetLineItem, FeasibilityBanner, WarningList.
- MapCanvas, MapMarkerPopup, MapFallback.
- AssistantPanel, ProposedChangeCard, DiffSummary.
- EmptyState, ErrorState, LoadingSkeleton, ProviderStatus.
- ConfirmDialog, Toast, PrintTripDocument.

## 7. Interaction and state rules

- Use optimistic UI only when rollback is available; otherwise show pending state.
- Save draft form state across steps and accidental refresh where practical.
- All destructive actions require confirmation or undo.
- Any activity mutation triggers a recalculation and validation status.
- Show when data is stale or estimates depend on unavailable providers.
- Do not show false live badges or provider-derived ratings unless present in provider result.

## 8. Accessibility and responsive acceptance

- Full keyboard support for nav, modal, forms, tabs and itinerary editing.
- Visible focus ring; no color-only status encoding.
- Proper heading hierarchy, labels, landmarks and alt text.
- Minimum comfortable touch target around 44px where practical.
- At 375px mobile width, no horizontal page overflow; complex tables become cards/stacked rows.
- At tablet widths, map and details can stack; the app remains fully functional.
- Respect reduced-motion preference.
