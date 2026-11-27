import { FormField, inputClassName } from "@/components/forms/form-field";
import { TripRequestDraft } from "@/features/trip-builder/types";

const interestOptions = [
  "Nature",
  "Adventure",
  "Beaches",
  "Food",
  "History & culture",
  "Art",
  "Architecture",
  "Nightlife",
  "Shopping",
  "Family-friendly",
  "Wellness",
  "Photography",
  "Religious & heritage",
  "Theme parks",
];

export function InterestsStep({
  draft,
  onChange,
}: {
  draft: TripRequestDraft;
  onChange: <K extends keyof TripRequestDraft>(
    key: K,
    value: TripRequestDraft[K],
  ) => void;
}) {
  function toggleInterest(value: string) {
    const interests = draft.interests.includes(value)
      ? draft.interests.filter((interest) => interest !== value)
      : [...draft.interests, value];
    onChange("interests", interests);
  }

  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="text-sm font-medium">What would you love to make time for?</legend>
        <p className="mt-1 text-sm text-text-muted">
          Choose a few, or leave this open. You can change them later.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {interestOptions.map((interest) => {
            const selected = draft.interests.includes(interest);

            return (
              <button
                key={interest}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleInterest(interest)}
                className={`min-h-11 rounded-full border px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  selected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-surface text-text-muted hover:border-primary"
                }`}
              >
                {interest}
              </button>
            );
          })}
        </div>
      </fieldset>

      <FormField
        id="custom-interests"
        label="Something else on your mind?"
        hint="Optional. Keep it short and specific."
      >
        <input
          id="custom-interests"
          maxLength={120}
          value={draft.customInterests}
          onChange={(event) => onChange("customInterests", event.target.value)}
          placeholder="e.g. ceramics workshops, small bookshops"
          className={inputClassName}
        />
      </FormField>

      <div className="grid gap-5 md:grid-cols-2">
        <FormField
          id="accessibility"
          label="Accessibility considerations"
          hint="Optional. This demo cannot verify routes or venue access."
        >
          <textarea
            id="accessibility"
            rows={3}
            maxLength={250}
            value={draft.accessibility}
            onChange={(event) => onChange("accessibility", event.target.value)}
            placeholder="Share anything you want to keep in mind"
            className={`${inputClassName} resize-y`}
          />
        </FormField>
        <FormField
          id="dietary"
          label="Dietary notes"
          hint="Optional. Not a substitute for checking with a venue."
        >
          <textarea
            id="dietary"
            rows={3}
            maxLength={250}
            value={draft.dietary}
            onChange={(event) => onChange("dietary", event.target.value)}
            placeholder="Preferences or allergies to remember"
            className={`${inputClassName} resize-y`}
          />
        </FormField>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <FormField id="must-see" label="A place or experience you hope to include">
          <textarea
            id="must-see"
            rows={2}
            maxLength={200}
            value={draft.mustSee}
            onChange={(event) => onChange("mustSee", event.target.value)}
            placeholder="Optional"
            className={`${inputClassName} resize-y`}
          />
        </FormField>
        <FormField id="avoid" label="Anything you would rather skip?">
          <textarea
            id="avoid"
            rows={2}
            maxLength={200}
            value={draft.avoid}
            onChange={(event) => onChange("avoid", event.target.value)}
            placeholder="Optional"
            className={`${inputClassName} resize-y`}
          />
        </FormField>
      </div>

      <FormField id="notes" label="A few more notes">
        <textarea
          id="notes"
          rows={3}
          maxLength={300}
          value={draft.notes}
          onChange={(event) => onChange("notes", event.target.value)}
          placeholder="Optional details that will help you shape this trip"
          className={`${inputClassName} resize-y`}
        />
      </FormField>
    </div>
  );
}
