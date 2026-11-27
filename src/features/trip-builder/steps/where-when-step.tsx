import { CalendarDays, MapPin, Users } from "lucide-react";
import { FormField, inputClassName } from "@/components/forms/form-field";
import { demoDestinations } from "@/data/demo";
import type {
  TripRequestDraft,
  TripRequestErrors,
} from "@/features/trip-builder/types";
import { CitySearch, type CitySearchResult } from "@/components/forms/city-search";

export function WhereWhenStep({
  draft,
  errors,
  onChange,
  destinationSearch,
  onDestinationSearchChange,
  onDestinationResolved,
}: {
  draft: TripRequestDraft;
  errors: TripRequestErrors;
  onChange: <K extends keyof TripRequestDraft>(
    key: K,
    value: TripRequestDraft[K],
  ) => void;
  destinationSearch: string;
  onDestinationSearchChange: (value: string) => void;
  onDestinationResolved: (result: CitySearchResult) => void;
}) {
  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="text-sm font-semibold">What do you have in mind?</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            {
              value: "known" as const,
              title: "I know my destination",
              text: "Start with a place you already have in mind.",
            },
            {
              value: "discover" as const,
              title: "Help me choose",
              text: "Explore places from your time, budget and interests.",
            },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={draft.mode === option.value}
              onClick={() => onChange("mode", option.value)}
              className={`min-h-24 rounded-xl border p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                draft.mode === option.value
                  ? "border-primary bg-primary/5"
                  : "border-border bg-surface hover:border-primary"
              }`}
            >
              <span className="block font-semibold">{option.title}</span>
              <span className="mt-1 block text-sm leading-5 text-text-muted">
                {option.text}
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 md:grid-cols-2">
        <FormField
          id="origin"
          label="Starting point"
          hint="City or airport is enough. This demo does not resolve locations."
          error={errors.origin}
          required
        >
          <span className="relative block">
            <MapPin
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-text-muted"
            />
            <input
              id="origin"
              value={draft.origin}
              onChange={(event) => onChange("origin", event.target.value)}
              autoComplete="address-level2"
              placeholder="e.g. Mumbai"
              aria-invalid={Boolean(errors.origin)}
              aria-describedby={errors.origin ? "origin-error" : "origin-hint"}
              className={`${inputClassName} pl-10`}
            />
          </span>
        </FormField>

        {draft.mode === "known" ? (
          <div className="space-y-4">
            <CitySearch
              id="destination-search"
              label="Search a real destination"
              value={destinationSearch}
              onChange={onDestinationSearchChange}
              onSelect={(result) => {
                onChange("destinationId", result.id);
                onDestinationResolved(result);
              }}
            />
            <FormField
              id="destination"
              label="Or choose a demo destination"
              hint="Demo catalog remains available without external API configuration."
              error={errors.destinationId}
            >
              <select
                id="destination"
                value={draft.destinationId.startsWith("open-meteo:")
                  ? ""
                  : draft.destinationId}
                onChange={(event) => onChange("destinationId", event.target.value)}
                aria-invalid={Boolean(errors.destinationId)}
                aria-describedby={errors.destinationId ? "destination-error" : "destination-hint"}
                className={inputClassName}
              >
                <option value="">Choose a demo place</option>
                {demoDestinations.map((destination) => (
                  <option key={destination.id} value={destination.id}>
                    {destination.name}, {destination.country}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        ) : null}
      </div>

      <fieldset>
        <legend className="text-sm font-semibold">When would you like to go?</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { value: "flexible" as const, label: "I have a number of days" },
            { value: "dates" as const, label: "I know my dates" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={draft.dateMode === option.value}
              onClick={() => onChange("dateMode", option.value)}
              className={`min-h-11 rounded-full border px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                draft.dateMode === option.value
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-surface text-text-muted hover:border-primary"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      {draft.dateMode === "dates" ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id="start-date"
            label="Start date"
            error={errors.startDate}
            required
          >
            <span className="relative block">
              <CalendarDays
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-text-muted"
              />
              <input
                id="start-date"
                type="date"
                value={draft.startDate}
                onChange={(event) => onChange("startDate", event.target.value)}
                aria-invalid={Boolean(errors.startDate)}
                className={`${inputClassName} pl-10`}
              />
            </span>
          </FormField>
          <FormField
            id="end-date"
            label="End date"
            error={errors.dateRange}
            required
          >
            <span className="relative block">
              <CalendarDays
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-text-muted"
              />
              <input
                id="end-date"
                type="date"
                min={draft.startDate || undefined}
                value={draft.endDate}
                onChange={(event) => onChange("endDate", event.target.value)}
                aria-invalid={Boolean(errors.dateRange)}
                aria-describedby={errors.dateRange ? "end-date-error" : undefined}
                className={`${inputClassName} pl-10`}
              />
            </span>
          </FormField>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id="days"
            label="Number of days"
            hint="A starting point, not a fixed schedule."
            error={errors.days}
            required
          >
            <input
              id="days"
              type="number"
              min={1}
              max={30}
              value={draft.days}
              onChange={(event) => onChange("days", event.target.value)}
              placeholder="e.g. 5"
              aria-invalid={Boolean(errors.days)}
              aria-describedby={errors.days ? "days-error" : "days-hint"}
              className={inputClassName}
            />
          </FormField>
          <div className="rounded-xl bg-surface-muted p-4">
            <p className="text-sm font-semibold">Keeping dates flexible?</p>
            <p className="mt-1 text-sm leading-6 text-text-muted">
              That works. The itinerary will be a sample structure, not tied to
              current availability.
            </p>
          </div>
        </div>
      )}

      <FormField
        id="travellers"
        label="How many travellers?"
        hint="The estimate scope can be set on the next step."
        error={errors.travellers}
        required
      >
        <span className="relative block max-w-xs">
          <Users
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-text-muted"
          />
          <input
            id="travellers"
            type="number"
            min={1}
            max={20}
            value={draft.travellers}
            onChange={(event) => onChange("travellers", event.target.value)}
            aria-invalid={Boolean(errors.travellers)}
            aria-describedby={errors.travellers ? "travellers-error" : "travellers-hint"}
            className={`${inputClassName} pl-10`}
          />
        </span>
      </FormField>
    </div>
  );
}
