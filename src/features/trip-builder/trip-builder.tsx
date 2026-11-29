"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { WorkspaceLayout } from "@/components/layout/workspace-layout";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { AIProviderDisclosure } from "@/features/ai/ai-provider-disclosure";
import {
  ItineraryProposalResponseSchema,
  postAIRequest,
} from "@/features/ai/api";
import { aiActivationRequest } from "@/features/ai/consent";
import { RequestSummary } from "@/features/trip-builder/request-summary";
import { RequestReview } from "@/features/trip-builder/request-review";
import { BudgetStyleStep } from "@/features/trip-builder/steps/budget-style-step";
import { InterestsStep } from "@/features/trip-builder/steps/interests-step";
import { WhereWhenStep } from "@/features/trip-builder/steps/where-when-step";
import { mockDestinations } from "@/data/catalog";
import { readLocalDemoState, saveLocalDemoState } from "@/data/local-demo";
import { normalizeTripRequest } from "@/services/planning-service";
import { createTripRepositoryClient } from "@/repositories/trip-repository-client";
import { structuredTripToDemoTrip } from "@/services/trip-presenter";
import type { CatalogDestination } from "@/data/catalog";
import type { CitySearchResult } from "@/components/forms/city-search";
import {
  initialTripRequest,
  type TripRequestDraft,
  type TripRequestErrors,
} from "@/features/trip-builder/types";

const steps = [
  { title: "Where & when", subtitle: "The shape of your trip" },
  { title: "Budget & style", subtitle: "What feels comfortable" },
  { title: "Your interests", subtitle: "Make the idea yours" },
  { title: "Review", subtitle: "One last look" },
];

function createInitialDraft(
  destinationId?: string,
  days?: string,
): TripRequestDraft {
  return {
    ...initialTripRequest,
    destinationId: destinationId ?? "",
    days: days ?? "",
  };
}

function validDateRange(startDate: string, endDate: string) {
  if (!startDate || !endDate) return false;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  return Number.isFinite(start) && Number.isFinite(end) && end > start;
}

export function TripBuilder({
  initialDestination,
  initialDays,
  initialDestinationName,
  initialLatitude,
  initialLongitude,
  initialTimezone,
}: {
  initialDestination?: string;
  initialDays?: string;
  initialDestinationName?: string;
  initialLatitude?: string;
  initialLongitude?: string;
  initialTimezone?: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(() =>
    createInitialDraft(initialDestination, initialDays),
  );
  const [activeStep, setActiveStep] = useState(0);
  const [errors, setErrors] = useState<TripRequestErrors>({});
  const [submissionError, setSubmissionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [liveAIRequested, setLiveAIRequested] = useState(false);
  const [destinationOverride, setDestinationOverride] =
    useState<CatalogDestination | null>(() => {
      const latitude = Number(initialLatitude);
      const longitude = Number(initialLongitude);
      if (
        !initialDestinationName ||
        !initialTimezone ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
      ) {
        return null;
      }
      return {
        id: initialDestination ?? `real:${initialDestinationName}`,
        name: initialDestinationName,
        country: "Unknown",
        region: "Live geocoding result",
        timezone: initialTimezone,
        coordinates: { latitude, longitude },
        interests: [],
        image: "/images/cinque-terre.jpg",
        imageAlt: "Destination search result",
        durationRange: { minimum: 1, maximum: 30 },
        exampleBudget: { amount: "0", currency: "INR" },
      };
    });
  const [destinationSearch, setDestinationSearch] = useState(
    initialDestinationName ?? "",
  );

  function update<K extends keyof TripRequestDraft>(
    key: K,
    value: TripRequestDraft[K],
  ) {
    if (key === "destinationId" && typeof value === "string") {
      setDestinationOverride((current) => current?.id === value ? current : null);
    }
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function validateStep(step: number) {
    const nextErrors: TripRequestErrors = {};

    if (step === 0) {
      if (!draft.origin.trim()) nextErrors.origin = "Add a starting city or airport.";
      if (draft.mode === "known" && !draft.destinationId) {
        nextErrors.destinationId = "Choose a destination from the demo catalog.";
      }
      if (draft.dateMode === "flexible") {
        const days = Number(draft.days);
        if (!Number.isInteger(days) || days < 1 || days > 30) {
          nextErrors.days = "Choose a duration from 1 to 30 days.";
        }
      } else {
        if (!draft.startDate) nextErrors.startDate = "Choose a start date.";
        if (!draft.endDate) nextErrors.dateRange = "Choose an end date.";
        else if (draft.startDate && !validDateRange(draft.startDate, draft.endDate)) {
          nextErrors.dateRange = "End date must be after the start date.";
        }
      }
      const travellers = Number(draft.travellers);
      if (!Number.isInteger(travellers) || travellers < 1 || travellers > 20) {
        nextErrors.travellers = "Choose between 1 and 20 travellers.";
      }
    }

    if (step === 1) {
      const budget = Number(draft.budget);
      if (!Number.isFinite(budget) || budget <= 0) {
        nextErrors.budget = "Enter a budget greater than zero.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function advance() {
    if (validateStep(activeStep)) {
      setActiveStep((current) => Math.min(current + 1, steps.length - 1));
    }
  }

  function resolvedDays() {
    if (draft.dateMode === "flexible") return Number(draft.days);
    if (!validDateRange(draft.startDate, draft.endDate)) return 0;
    return (
      (Date.parse(`${draft.endDate}T00:00:00Z`) -
        Date.parse(`${draft.startDate}T00:00:00Z`)) /
      86_400_000
    );
  }

  function handleDestinationResolved(result: CitySearchResult) {
    setDestinationOverride({
      id: result.id,
      name: result.name,
      country: result.country ?? "Country unavailable",
      region: result.admin1 ?? "Region unavailable",
      timezone: result.timezone ?? "UTC",
      coordinates: {
        latitude: result.latitude,
        longitude: result.longitude,
      },
      interests: [],
      image: "/images/cinque-terre.jpg",
      imageAlt: `${result.name} destination search result`,
      durationRange: { minimum: 1, maximum: 30 },
      exampleBudget: { amount: "0", currency: "INR" },
    });
  }

  async function submitRequest() {
    for (const step of [0, 1]) {
      if (!validateStep(step)) {
        setActiveStep(step);
        return;
      }
    }

    setSubmissionError("");
    setIsSubmitting(true);

    try {
      const sessionRequest = {
        ...draft,
        origin: draft.origin.trim(),
        resolvedDays: resolvedDays(),
        savedAt: new Date().toISOString(),
      };
      const key =
        draft.mode === "discover"
          ? "wayfinder:discovery-request"
          : "wayfinder:latest-request";
      window.sessionStorage.setItem(key, JSON.stringify(sessionRequest));

      if (draft.mode === "discover") {
        const query = new URLSearchParams({
          budget: draft.budget,
          currency: draft.currency,
          days: String(resolvedDays()),
          scope: draft.budgetScope,
        });
        window.setTimeout(() => router.push(`/discover?${query.toString()}`), 250);
        return;
      }

      const destination = destinationOverride ??
        mockDestinations.find((item) => item.id === draft.destinationId);
      if (!destination) throw new Error("Destination is not in the demo catalog.");
      const normalizedRequest = normalizeTripRequest({
        originName: draft.origin,
        destinationId: draft.destinationId,
        mode: "known",
        startDate: draft.dateMode === "dates" ? draft.startDate : null,
        endDate: draft.dateMode === "dates" ? draft.endDate : null,
        durationDays: resolvedDays(),
        travellerCount: Number(draft.travellers),
        budgetAmount: draft.budget,
        budgetCurrency: draft.currency as "INR" | "USD" | "EUR" | "GBP",
        budgetScope: draft.budgetScope === "per_person" ? "per_person" : "whole_group",
        pace: draft.pace,
        interests: [...draft.interests, draft.customInterests].filter(Boolean),
        mustSee: draft.mustSee ? [draft.mustSee] : [],
        avoid: draft.avoid ? [draft.avoid] : [],
        destinationTimeZone: destination.timezone,
      });
      const proposal = await postAIRequest(
        "/api/ai/itinerary",
        {
          request: normalizedRequest,
          ...(destinationOverride ? { destinationOverride } : {}),
          ...aiActivationRequest(liveAIRequested, window.localStorage),
        },
        ItineraryProposalResponseSchema,
      );
      const structured = proposal.data.trip;
      const saved = await createTripRepositoryClient().save(structured, {
        changeMetadata: { action: "generated" },
      });
      window.sessionStorage.setItem(
        `wayfinder:ai-itinerary-summary:${saved.id}`,
        JSON.stringify({
          provider: proposal.provider,
          model: proposal.model,
          ...(proposal.downstreamProvider
            ? { downstreamProvider: proposal.downstreamProvider }
            : {}),
          generationMode: proposal.data.generationMode,
          summary: proposal.data.summary,
          ...(proposal.fallbackFrom ? { fallbackFrom: proposal.fallbackFrom } : {}),
        }),
      );
      if (document.documentElement.dataset.appMode !== "supabase") {
        const localTrip = structuredTripToDemoTrip(saved);
        const localState = readLocalDemoState();
        saveLocalDemoState({
          ...localState,
          addedTrips: [
            localTrip,
            ...localState.addedTrips.filter((trip) => trip.id !== localTrip.id),
          ],
        });
      }

      window.setTimeout(
        () => router.push(`/trips/${saved.id}?newTrip=1`),
        250,
      );
    } catch (error) {
      setIsSubmitting(false);
      setSubmissionError(error instanceof Error
        ? error.message
        : "The mock itinerary could not be generated or saved. Retry the request.");
    }
  }

  const currentStep = steps[activeStep];

  return (
    <WorkspaceLayout activePath="/plan/new">
      <main>
        <SectionHeading
          headingLevel="h1"
          eyebrow="Make a little room for what matters"
          title="Let’s shape your next trip."
          description="Start with the essentials. The optional details can wait until you need them."
        />

        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="min-w-0 rounded-2xl border border-border bg-surface p-5 sm:p-7">
            <ol
              aria-label="Trip planning steps"
              className="mb-7 grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {steps.map((step, index) => {
                const complete = index < activeStep;
                const current = index === activeStep;

                return (
                  <li
                    key={step.title}
                    aria-current={current ? "step" : undefined}
                    className={`rounded-xl px-2 py-3 text-center sm:px-3 ${
                      current
                        ? "bg-primary/10 text-primary"
                        : complete
                          ? "bg-surface-muted text-foreground"
                          : "text-text-muted"
                    }`}
                  >
                    <span className="mx-auto flex size-7 items-center justify-center rounded-full border border-current text-xs font-semibold">
                      {complete ? <Check aria-hidden="true" className="size-3.5" /> : index + 1}
                    </span>
                    <span className="mt-2 block text-xs font-semibold sm:text-sm">
                      {step.title}
                    </span>
                  </li>
                );
              })}
            </ol>

            <div className="border-b border-border pb-5">
              <p className="text-xs font-semibold uppercase text-primary">
                Step {activeStep + 1} of {steps.length}
              </p>
              <h2 className="mt-2 text-balance font-serif text-2xl">
                {currentStep.title}
              </h2>
              <p className="mt-1 text-sm text-text-muted">{currentStep.subtitle}</p>
            </div>

            <div className="pt-6">
              {activeStep === 0 ? (
                <WhereWhenStep
                  draft={draft}
                  errors={errors}
                  onChange={update}
                  destinationSearch={destinationSearch}
                  onDestinationSearchChange={setDestinationSearch}
                  onDestinationResolved={handleDestinationResolved}
                />
              ) : null}
              {activeStep === 1 ? (
                <BudgetStyleStep draft={draft} errors={errors} onChange={update} />
              ) : null}
              {activeStep === 2 ? (
                <InterestsStep draft={draft} onChange={update} />
              ) : null}
              {activeStep === 3 ? (
                <>
                  <RequestReview
                    draft={draft}
                    isSubmitting={isSubmitting}
                    error={submissionError}
                    liveAIRequested={liveAIRequested}
                    onBack={() => setActiveStep(2)}
                    onSubmit={submitRequest}
                  />
                  <div className="mt-5">
                    <AIProviderDisclosure
                      liveAIRequested={liveAIRequested}
                      onLiveAIChange={setLiveAIRequested}
                    />
                  </div>
                </>
              ) : null}
            </div>

            {activeStep < 3 ? (
              <div className="mt-8 flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  disabled={activeStep === 0}
                  onClick={() => setActiveStep((current) => Math.max(current - 1, 0))}
                >
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  Back
                </Button>
                <Button type="button" onClick={advance}>
                  {activeStep === 2 ? "Review my request" : "Continue"}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            ) : null}
          </section>

          <div className="hidden lg:block">
            <RequestSummary draft={draft} />
            <div className="mt-4 rounded-2xl bg-surface-muted p-5">
              <p className="text-sm font-semibold">
                {liveAIRequested ? "OpenRouter · explicit request only" : "Mock AI · no external inference"}
              </p>
              <p className="mt-2 text-sm leading-6 text-text-muted">
                {liveAIRequested
                  ? "OpenRouter will be selected only after you submit, and only if all server-side gates pass."
                  : "Your request is sent to Wayfinder’s local server route to build a labelled demo proposal. No OpenRouter request is made."}
              </p>
            </div>
          </div>

          <details className="rounded-2xl border border-border bg-surface p-4 lg:hidden">
            <summary className="min-h-11 cursor-pointer content-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
              Trip summary
            </summary>
            <div className="mt-3">
              <RequestSummary draft={draft} />
            </div>
          </details>
        </div>
      </main>
    </WorkspaceLayout>
  );
}
