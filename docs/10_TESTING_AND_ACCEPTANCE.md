# 10 — Testing strategy and acceptance criteria

## 1. Test layers

- **Unit tests:** money, currency conversion, date/time utilities, ranking, schedule validation, route ordering and patch application.
- **Integration tests:** route handlers with mock providers/repositories; Supabase repository/RLS tests when configured.
- **Component tests:** forms, stepper, activity editing, proposed-change preview, error/empty states.
- **End-to-end tests:** main browser journeys with Playwright.
- **Manual UX checks:** keyboard navigation, mobile layouts, map failure and print preview.

## 2. Critical unit test cases

### Budget
- Whole-group total equals the sum of group-scoped items.
- Per-person item scales correctly by traveller count.
- Whole-group item is not multiplied by traveller count.
- Items in different currencies cannot be summed without a dated conversion rate.
- Unknown category causes `incomplete`/`at_risk`, not a false `within_budget` status.
- Contingency is visible and not double-counted.
- Decimal calculations avoid floating-point currency errors.

### Time and schedule
- Activity duration is positive.
- Overlap is detected.
- Travel leg duration is included between distinct locations.
- Arrival cannot occur after next activity start without a warning.
- Destination timezone and daylight-saving transitions are handled.
- Multi-timezone journey preserves local display times.
- Opening-hours conflict is flagged only when data status supports treating hours as verified.

### Routing
- Missing coordinates cause a route-unavailable status, not a fabricated route.
- Unsupported travel mode does not silently fall back to another mode.
- Heuristic never claims mathematical optimality.
- Reordering an activity rebuilds affected legs and checks downstream times.
- External provider results remain marked by provider and data status.
- Missing attraction fields remain unknown rather than becoming null costs or guaranteed opening hours.
- Weather requests outside the supported forecast window return unavailable.

### AI / patches
- Invalid JSON is rejected.
- Unknown place IDs are rejected.
- Mocked OpenRouter HTTP requests include `provider.data_collection: "deny"` and never expose the key in responses.
- Missing live gates, key or disclosure acknowledgement prevent OpenRouter calls.
- Provider failures retain a safe failure code when a clearly labelled local fallback is returned.
- Itinerary AI can only select supplied candidate keys; route, budget, schedule and feasibility are recalculated deterministically.
- Model-proposed price/duration not supported by provider facts remains unknown/estimated, not verified.
- Patch cannot remove protected activities without an explicit operation and user approval.
- Patch is previewed before persistence.

## 3. End-to-end acceptance scenarios

| ID | Scenario | Expected outcome |
|---|---|---|
| E2E-01 | Start app with no `.env.local` | Demo mode starts and is visibly labelled |
| E2E-02 | Plan a known destination | User reaches structured trip workspace |
| E2E-03 | Discover from budget/days/interests | Ranked candidates show rationale and estimate status |
| E2E-04 | Trip budget too small | App explains overrun or no feasible candidate; does not fake compliance |
| E2E-05 | Edit by adding a place | Route/time/budget revalidated |
| E2E-06 | Remove an activity | Unrelated activities remain; revised day is valid or warnings appear |
| E2E-07 | Ask assistant to relax Day 2 | Proposal preview appears; apply/discard works |
| E2E-08 | Routing API unavailable | Itinerary remains usable; route warning/fallback appears |
| E2E-09 | Place has unknown opening hours | UI shows unknown, not “open” |
| E2E-10 | Export trip | Print/PDF contains trip summary, itinerary, budget and disclaimers |
| E2E-11 | Share a trip | Recipient sees read-only allowed fields only |
| E2E-12 | Revoke share token | Shared view becomes unavailable |
| E2E-13 | User A requests User B trip ID | Server/RLS denies access |
| E2E-14 | Phone viewport | No critical overflow; all main tasks accessible |

## 4. Visual acceptance

- Clear typographic hierarchy and consistent spacing.
- Trip workspace prioritizes the day schedule and feasibility warnings.
- Map and charts are supportive, not dominant.
- Estimate status is visible at point of use.
- Forms preserve values between steps.
- Empty states tell the user what to do next.
- All actions have loading and error feedback.
- No fake ratings, reviews, availability or testimonials.

## 5. Accessibility acceptance

- Every input has a programmatic label.
- Keyboard can operate menus, tabs, dialogs and itinerary controls.
- Focus is visible and logical.
- Text contrast meets WCAG AA targets where practicable.
- Status is communicated with text/icon as well as color.
- Images have meaningful alt text or empty alt for purely decorative imagery.
- Reduced-motion preference is respected.

## 6. Commands

Define scripts in `package.json` during scaffold, for example:

- `npm run lint`
- `npm run typecheck`
- `npm run test`
- `npm run test:e2e`
- `npm run build`

The exact script names may vary, but the project must document and run equivalent checks before calling a phase complete.
