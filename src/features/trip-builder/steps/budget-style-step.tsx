import { FormField, inputClassName } from "@/components/forms/form-field";
import { TripRequestDraft, TripRequestErrors } from "@/features/trip-builder/types";

const paceOptions = [
  { value: "relaxed", title: "Relaxed", description: "A few plans, plenty of room." },
  { value: "balanced", title: "Balanced", description: "A little structure, a little drift." },
  { value: "packed", title: "Packed", description: "Make the most of each day." },
] as const;

export function BudgetStyleStep({
  draft,
  errors,
  onChange,
}: {
  draft: TripRequestDraft;
  errors: TripRequestErrors;
  onChange: <K extends keyof TripRequestDraft>(
    key: K,
    value: TripRequestDraft[K],
  ) => void;
}) {
  return (
    <div className="space-y-7">
      <div className="grid gap-5 sm:grid-cols-[1fr_0.7fr]">
        <FormField
          id="budget"
          label="Budget amount"
          hint="A planning limit you set, not a quote."
          error={errors.budget}
          required
        >
          <input
            id="budget"
            type="number"
            min={1}
            step="any"
            value={draft.budget}
            onChange={(event) => onChange("budget", event.target.value)}
            placeholder="e.g. 80000"
            aria-invalid={Boolean(errors.budget)}
            aria-describedby={errors.budget ? "budget-error" : "budget-hint"}
            className={inputClassName}
          />
        </FormField>
        <FormField id="currency" label="Currency">
          <select
            id="currency"
            value={draft.currency}
            onChange={(event) => onChange("currency", event.target.value)}
            className={inputClassName}
          >
            <option value="INR">INR · Indian rupee</option>
            <option value="USD">USD · US dollar</option>
            <option value="EUR">EUR · Euro</option>
            <option value="GBP">GBP · Pound sterling</option>
          </select>
        </FormField>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">How should we think about it?</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            { value: "whole_trip" as const, title: "For everyone", text: "One total for the trip." },
            { value: "per_person" as const, title: "Per person", text: "A guide for each traveller." },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={draft.budgetScope === option.value}
              onClick={() => onChange("budgetScope", option.value)}
              className={`min-h-20 rounded-xl border p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                draft.budgetScope === option.value
                  ? "border-primary bg-primary/5"
                  : "border-border bg-surface hover:border-primary"
              }`}
            >
              <span className="block font-semibold">{option.title}</span>
              <span className="mt-1 block text-sm text-text-muted">{option.text}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-4">
        <input
          type="checkbox"
          checked={draft.includeOriginTransport}
          onChange={(event) => onChange("includeOriginTransport", event.target.checked)}
          className="mt-1 size-4 accent-primary"
        />
        <span>
          <span className="block text-sm font-medium">
            Include travel from my starting point
          </span>
          <span className="mt-1 block text-xs leading-5 text-text-muted">
            No fare provider is connected. This cost remains unknown in the demo.
          </span>
        </span>
      </label>

      <fieldset>
        <legend className="text-sm font-medium">What pace feels right?</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {paceOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={draft.pace === option.value}
              onClick={() => onChange("pace", option.value)}
              className={`min-h-24 rounded-xl border p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                draft.pace === option.value
                  ? "border-primary bg-primary/5"
                  : "border-border bg-surface hover:border-primary"
              }`}
            >
              <span className="block font-semibold">{option.title}</span>
              <span className="mt-1 block text-sm leading-5 text-text-muted">
                {option.description}
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="transport" label="Preferred transport">
          <select
            id="transport"
            value={draft.transport}
            onChange={(event) => onChange("transport", event.target.value)}
            className={inputClassName}
          >
            {["No preference", "Train", "Bus", "Car", "Mixed"].map((choice) => (
              <option key={choice}>{choice}</option>
            ))}
          </select>
        </FormField>
        <FormField id="accommodation" label="Stay style">
          <select
            id="accommodation"
            value={draft.accommodation}
            onChange={(event) => onChange("accommodation", event.target.value)}
            className={inputClassName}
          >
            {["Budget", "Standard", "Comfort", "Luxury"].map((choice) => (
              <option key={choice}>{choice}</option>
            ))}
          </select>
        </FormField>
      </div>

      <p className="rounded-xl bg-surface-muted p-4 text-sm leading-6 text-text-muted">
        This demo does not connect to transport or accommodation providers.
        Preferences describe your style and do not indicate availability.
      </p>
    </div>
  );
}
