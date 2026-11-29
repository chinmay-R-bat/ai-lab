"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Download,
  MessageCircle,
  Share2,
  Users,
} from "lucide-react";
import { WorkspaceLayout } from "@/components/layout/workspace-layout";
import { DemoNote } from "@/components/shared/demo-note";
import { EmptyState } from "@/components/shared/empty-state";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, getDestination, type Activity, type DemoTrip } from "@/data/demo";
import { readLocalDemoState } from "@/data/local-demo";
import { saveSharedTrip } from "@/data/local-shared-trip";
import { BudgetPanel } from "@/features/trip-workspace/budget-panel";
import { ItineraryEditor } from "@/features/trip-workspace/itinerary-editor";
import { MapFallback } from "@/features/trip-workspace/map-fallback";
import { TripOverview } from "@/features/trip-workspace/trip-overview";
import { useTripActivities } from "@/features/trip-workspace/use-trip-activities";
import { createTripRepositoryClient } from "@/repositories/trip-repository-client";
import type { AppMode } from "@/lib/config/app-mode";
import { CloudShareControls } from "@/features/trips/cloud-share-controls";
import type { StructuredTripDraft } from "@/services/planning-service";
import { revalidateStructuredTrip } from "@/services/planning-service";
import {
  MockAttractionLookupProvider,
  MockCostEstimateProvider,
  MockTravelTimeMatrixProvider,
} from "@/providers/mock/mock-providers";
import {
  demoActivitiesToStructured,
  structuredTripToDemoTrip,
} from "@/services/trip-presenter";

type TripRequestContext = {
  origin: string;
  destinationId: string;
  dateMode: "dates" | "flexible";
  startDate: string;
  endDate: string;
  resolvedDays: number;
  travellers: string;
  budget: string;
  currency: string;
  budgetScope: "whole_trip" | "per_person";
};

type TripView = "overview" | "itinerary" | "map" | "budget";

const views: { value: TripView; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "itinerary", label: "Itinerary" },
  { value: "map", label: "Map" },
  { value: "budget", label: "Budget" },
];

function isTripRequestContext(value: unknown): value is TripRequestContext {
  if (!value || typeof value !== "object") return false;
  const request = value as Partial<TripRequestContext>;
  return (
    typeof request.origin === "string" &&
    typeof request.destinationId === "string" &&
    (request.dateMode === "dates" || request.dateMode === "flexible") &&
    typeof request.startDate === "string" &&
    typeof request.endDate === "string" &&
    typeof request.resolvedDays === "number" &&
    typeof request.travellers === "string" &&
    typeof request.budget === "string" &&
    typeof request.currency === "string" &&
    (request.budgetScope === "whole_trip" || request.budgetScope === "per_person")
  );
}

function validView(view: string | undefined): TripView {
  return views.some((item) => item.value === view)
    ? (view as TripView)
    : "overview";
}

function TripContent({
  trip,
  initialStructuredTrip,
  mode,
  newTrip,
  initialView,
}: {
  trip: DemoTrip;
  initialStructuredTrip: StructuredTripDraft | null;
  mode: AppMode;
  newTrip: boolean;
  initialView: string | undefined;
}) {
  const [view, setView] = useState<TripView>(() => validView(initialView));
  const [request, setRequest] = useState<TripRequestContext | null>(null);
  const [requestMessage, setRequestMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [structuredTrip, setStructuredTrip] = useState<StructuredTripDraft | null>(initialStructuredTrip);
  const [savingTrip, setSavingTrip] = useState(false);
  const [cloudSaveMessage, setCloudSaveMessage] = useState("");
  const [aiProposalSummary, setAIProposalSummary] = useState<{
    provider: "mock" | "openrouter";
    model: string;
    downstreamProvider?: string;
    generationMode: "mock_ai" | "live_ai" | "deterministic_fallback";
    summary: string;
  } | null>(null);
  const [aiProposalSummaryMessage, setAIProposalSummaryMessage] = useState("");
  const [weatherMessage, setWeatherMessage] = useState("");
  const [currencyMessage, setCurrencyMessage] = useState("");
  const { activities, updateActivities, storageMessage } =
    useTripActivities(trip, mode === "demo");

  useEffect(() => {
    let cancelled = false;
    if (initialStructuredTrip) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Keep the server-loaded cloud snapshot as the initial editable state.
      setStructuredTrip(initialStructuredTrip);
    } else if (mode === "demo") {
      void createTripRepositoryClient("demo").get(trip.id).then((stored) => {
        if (!cancelled && stored) setStructuredTrip(stored);
      }).catch(() => undefined);
    }
    if (newTrip) try {
      const savedSummary = window.sessionStorage.getItem(
        `wayfinder:ai-itinerary-summary:${trip.id}`,
      );
      if (savedSummary) {
        const value: unknown = JSON.parse(savedSummary);
        if (
          value &&
          typeof value === "object" &&
          "provider" in value &&
          (value.provider === "mock" || value.provider === "openrouter") &&
          "model" in value &&
          typeof value.model === "string" &&
          "generationMode" in value &&
          (value.generationMode === "mock_ai" ||
            value.generationMode === "live_ai" ||
            value.generationMode === "deterministic_fallback") &&
          "summary" in value &&
          typeof value.summary === "string" &&
          value.summary.length <= 500
        ) {
          setAIProposalSummary({
            provider: value.provider,
            model: value.model,
            ...("downstreamProvider" in value &&
            typeof value.downstreamProvider === "string" &&
            value.downstreamProvider.length <= 100
              ? { downstreamProvider: value.downstreamProvider }
              : {}),
            generationMode: value.generationMode,
            summary: value.summary,
          });
        } else {
          setAIProposalSummaryMessage("The saved recommendation metadata could not be validated; your itinerary remains available.");
        }
      }
    } catch {
      setAIProposalSummaryMessage("The saved recommendation metadata could not be read; your itinerary remains available.");
    }
    return () => { cancelled = true; };
  }, [initialStructuredTrip, mode, newTrip, trip.id]);

  useEffect(() => {
    const tripContext = structuredTrip;
    if (!tripContext) return;
    const startDate = tripContext.request.startDate;
    const endDate = tripContext.request.endDate;
    const latitude = tripContext.destination.coordinates.latitude;
    const longitude = tripContext.destination.coordinates.longitude;
    const from = tripContext.request.budget.currency;
    let cancelled = false;
    async function loadExternalContext() {
      if (startDate && endDate) {
        try {
          const response = await fetch("/api/providers/weather", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              latitude,
              longitude,
              startDate,
              endDate,
            }),
          });
          const value: unknown = await response.json();
          if (
            !cancelled &&
            value &&
            typeof value === "object" &&
            "status" in value &&
            value.status === "success"
          ) {
            setWeatherMessage("Open-Meteo forecast available within the requested provider window.");
          } else if (!cancelled) {
            setWeatherMessage("Weather forecast unavailable; no long-range forecast is fabricated.");
          }
        } catch {
          if (!cancelled) setWeatherMessage("Weather provider unavailable.");
        }
      } else {
        setWeatherMessage("Weather unavailable for flexible dates.");
      }
      if (from !== "INR") {
        try {
          const response = await fetch("/api/providers/currency", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ from, to: "INR" }),
          });
          const value: unknown = await response.json();
          if (
            !cancelled &&
            value &&
            typeof value === "object" &&
            "status" in value &&
            value.status === "success"
          ) {
            setCurrencyMessage(`Frankfurter reference conversion available for ${from} to INR.`);
          } else if (!cancelled) {
            setCurrencyMessage("Reference currency conversion unavailable; totals remain separate.");
          }
        } catch {
          if (!cancelled) setCurrencyMessage("Currency provider unavailable.");
        }
      } else {
        setCurrencyMessage("Budget is already in INR.");
      }
    }
    void loadExternalContext();
    return () => {
      cancelled = true;
    };
  }, [structuredTrip]);

  function updateStructuredActivities(next: Activity[]) {
    updateActivities(next);
    if (!structuredTrip) return;
    const nextStructuredActivities = demoActivitiesToStructured(
      structuredTrip.activities,
      next,
    );
    const revalidated = revalidateStructuredTrip(
      structuredTrip,
      nextStructuredActivities,
      {
        attractions: new MockAttractionLookupProvider(),
        routing: new MockTravelTimeMatrixProvider(),
        costs: new MockCostEstimateProvider(),
      },
    );
    if (mode === "demo") {
      void createTripRepositoryClient("demo").save(revalidated).then(setStructuredTrip).catch(() => {
        setCloudSaveMessage("The itinerary is visible in this tab, but the local structured trip could not be saved.");
      });
      return;
    }
    setSavingTrip(true);
    setCloudSaveMessage("");
    void createTripRepositoryClient("supabase").save(revalidated, {
      expectedUpdatedAt: structuredTrip.updatedAt,
      changeMetadata: { action: "itinerary_edit" },
    }).then((saved) => {
      setStructuredTrip(saved);
      setCloudSaveMessage("Itinerary and calculated totals saved to your account.");
    }).catch((error: unknown) => {
      setCloudSaveMessage(error instanceof Error ? error.message : "The itinerary could not be saved. Your last cloud version remains available.");
    }).finally(() => setSavingTrip(false));
  }

  useEffect(() => {
    if (!newTrip) return;

    try {
      const stored = window.sessionStorage.getItem("wayfinder:latest-request");
      if (!stored) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Session-only request data is hydrated after server rendering.
        setRequestMessage(
          "The request is no longer in this browser session; the local sample trip is shown.",
        );
        return;
      }

      const value: unknown = JSON.parse(stored);
      if (!isTripRequestContext(value) || value.destinationId !== trip.destinationId) {
        setRequestMessage(
          "The saved request did not match this destination. The local sample trip is shown.",
        );
        return;
      }

      setRequest(value);
    } catch {
      setRequestMessage(
        "The saved request could not be read. The local sample trip is shown.",
      );
    }
  }, [newTrip, trip.destinationId]);

  const travellers = request ? Number(request.travellers) : trip.travellers;
  const budget =
    request && Number(request.budget) > 0
      ? Number(request.budget)
      : trip.budget;
  const currency = request?.currency ?? trip.currency;
  const budgetScope = request?.budgetScope ?? "whole_trip";
  const destination = getDestination(trip.destinationId);
  const dateLabel = request
    ? request.dateMode === "dates"
      ? `${request.startDate} – ${request.endDate}`
      : `${request.resolvedDays} days · flexible dates`
    : trip.dateLabel;
  const tripTitle =
    request && destination ? `A trip to ${destination.name}` : trip.title;

  async function copyShareLink() {
    const url = `${window.location.origin}/share/${trip.id}`;
    setShareMessage("");
    try {
      saveSharedTrip({
        trip,
        activities,
        title: tripTitle,
        dateLabel,
        budget,
        currency,
        budgetScope,
        travellers,
      });
    } catch {
      setShareMessage(
        "This browser could not save the local preview. Check storage permissions and try again.",
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setShareMessage("Local read-only preview saved and link copied.");
    } catch {
      setShareMessage(
        `Local read-only preview saved. Clipboard is unavailable; open this preview: ${url}`,
      );
    }
  }

  function printTrip() {
    setView("itinerary");
    window.setTimeout(() => window.print(), 0);
  }

  return (
    <WorkspaceLayout activePath="/trips">
      <main>
        <Link
          href="/trips"
          className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-text-muted hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          All trips
        </Link>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_250px]">
          <div className="min-w-0">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="relative hidden size-16 shrink-0 overflow-hidden rounded-2xl bg-surface-muted sm:block">
                  <Image
                    src={trip.image}
                    alt=""
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={mode === "supabase" ? "neutral" : "warning"}>{mode === "supabase" ? "Account itinerary" : "Demo itinerary"}</Badge>
                    <Badge tone="neutral">{trip.status}</Badge>
                  </div>
                  <h1 className="mt-2 text-balance font-serif text-3xl sm:text-4xl">
                    {tripTitle}
                  </h1>
                  <p className="mt-2 text-sm text-text-muted">
                    {destination?.region ?? trip.destinationId}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 print:hidden">
                {mode === "demo" ? <Button type="button" variant="outline" onClick={copyShareLink}>
                  <Share2 aria-hidden="true" className="size-4" />
                  Share preview
                </Button> : null}
                <Button type="button" variant="outline" onClick={printTrip}>
                  <Download aria-hidden="true" className="size-4" />
                  Print / PDF
                </Button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-b border-border pb-5 text-sm text-text-muted">
              <span className="inline-flex items-center gap-2">
                <CalendarDays aria-hidden="true" className="size-4" />
                <span className="tabular-nums">{dateLabel}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Users aria-hidden="true" className="size-4" />
                {travellers} travellers
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatCurrency(budget, currency)}
                <span className="ml-1 font-normal text-text-muted">
                  {budgetScope === "per_person" ? "per person" : "planning limit"}
                </span>
              </span>
            </div>

            {requestMessage ? (
              <p role="status" className="mt-4 rounded-xl bg-warning/10 p-3 text-sm text-warning">
                {requestMessage}
              </p>
            ) : null}
            {aiProposalSummary ? (
              <section className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
                <p className="text-xs font-semibold uppercase text-primary">
                  {aiProposalSummary.generationMode === "live_ai"
                    ? "OpenRouter AI recommendation"
                    : aiProposalSummary.generationMode === "mock_ai"
                      ? "Mock AI recommendation"
                      : "Deterministic fallback"}
                </p>
                <p className="mt-1 text-xs text-text-muted">
                  Model: {aiProposalSummary.model}
                  {aiProposalSummary.downstreamProvider
                    ? ` · Provider: ${aiProposalSummary.downstreamProvider}`
                    : ""}
                </p>
                <p className="mt-2 text-sm leading-6 text-text-muted">{aiProposalSummary.summary}</p>
              </section>
            ) : null}
            {aiProposalSummaryMessage ? (
              <p role="status" className="mt-3 rounded-xl bg-surface-muted p-3 text-sm text-text-muted">
                {aiProposalSummaryMessage}
              </p>
            ) : null}
            {shareMessage ? (
              <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary/10 p-3 text-sm text-primary">
                <span>{shareMessage}</span>
                <Link
                  href={`/share/${trip.id}`}
                  className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Preview shared view
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            ) : null}
            {cloudSaveMessage ? <p role="status" className="mt-4 rounded-xl bg-surface-muted p-3 text-sm text-text-muted">{savingTrip ? "Saving the validated itinerary…" : cloudSaveMessage}</p> : null}

            <div className="mt-6 print:hidden">
              <nav aria-label="Trip sections" className="flex gap-2 overflow-x-auto pb-2">
                {views.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={view === item.value}
                    onClick={() => setView(item.value)}
                    className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                      view === item.value
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-surface text-text-muted hover:border-primary hover:text-primary"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>

            <section className="mt-6">
              {view === "overview" ? (
                <TripOverview
                  trip={trip}
                  activities={activities}
                  budget={budget}
                  currency={currency}
                  budgetScope={budgetScope}
                  travellers={travellers}
                  structured={structuredTrip}
                  currencyMessage={currencyMessage}
                  weatherMessage={weatherMessage}
                />
              ) : null}
              {view === "itinerary" ? (
                <div>
                  <ItineraryEditor
                    activities={activities}
                    transportLegs={structuredTrip?.transportLegs}
                    destinationId={structuredTrip?.destination.id ?? trip.destinationId}
                    disabled={mode === "supabase" && savingTrip}
                    onChange={updateStructuredActivities}
                  />
                  {storageMessage ? (
                    <p role="status" className="mt-4 rounded-xl bg-surface-muted p-3 text-sm text-text-muted">
                      {storageMessage}
                    </p>
                  ) : null}
                  {mode === "supabase" && cloudSaveMessage ? <p role="status" className="mt-4 rounded-xl bg-surface-muted p-3 text-sm text-text-muted">{savingTrip ? "Saving the validated itinerary…" : cloudSaveMessage}</p> : null}
                </div>
              ) : null}
              {view === "map" ? (
                <MapFallback
                  trip={trip}
                  activities={activities}
                  structured={structuredTrip}
                />
              ) : null}
              {view === "budget" ? (
                <BudgetPanel
                  budget={budget}
                  currency={currency}
                  budgetScope={budgetScope}
                  exampleBudget={destination?.exampleBudget}
                  structured={structuredTrip}
                />
              ) : null}
            </section>
          </div>

          <aside className="h-fit space-y-4 rounded-2xl border border-border bg-surface p-5 xl:sticky xl:top-6 print:hidden">
            <div>
              <p className="text-xs font-semibold uppercase text-primary">Your next step</p>
              <h2 className="mt-2 font-serif text-2xl">Keep shaping it.</h2>
              <p className="mt-2 text-sm leading-6 text-text-muted">
                {mode === "supabase" ? "Ask the trip assistant for an idea, or move around your day." : "Ask the local demo assistant for an idea, or move around your day."}
              </p>
            </div>
            <ButtonLink href={`/trips/${trip.id}/assistant`} className="w-full">
              <MessageCircle aria-hidden="true" className="size-4" />
              Ask the trip assistant
            </ButtonLink>
            <ButtonLink
              href={`/plan/new?destination=${trip.destinationId}&days=${trip.duration}`}
              variant="outline"
              className="w-full"
            >
              Plan another trip
            </ButtonLink>
            {mode === "supabase" ? <CloudShareControls tripId={trip.id} /> : null}
            <div className="border-t border-border pt-4">
              {mode === "demo" ? <DemoNote>Sample details</DemoNote> : null}
              <p className="mt-3 text-xs leading-5 text-text-muted">
                {mode === "supabase" ? "Account edits preserve your latest confirmed cloud version." : "Changes in the itinerary are kept only for this browser tab."}
                Prices and visit information need independent checking.
              </p>
            </div>
          </aside>
        </div>

        <div className="sr-only" aria-live="polite">
          {activities.length} sample activities in this itinerary
        </div>
      </main>
    </WorkspaceLayout>
  );
}

export function TripWorkspace({
  initialTrip,
  initialStructuredTrip,
  tripId,
  newTrip,
  initialView,
  mode = "demo",
  cloudError = "",
}: {
  initialTrip: DemoTrip | null;
  initialStructuredTrip: StructuredTripDraft | null;
  tripId: string;
  newTrip: boolean;
  initialView?: string;
  mode?: AppMode;
  cloudError?: string;
}) {
  const [trip, setTrip] = useState<DemoTrip | null>(initialTrip);
  const [storageError, setStorageError] = useState(cloudError);
  const [loadingLocalTrip, setLoadingLocalTrip] = useState(!initialTrip && mode === "demo");

  useEffect(() => {
    if (initialTrip) return;
    if (mode === "supabase") return;

    let cancelled = false;
    async function hydrateLocalTrip() {
      try {
        const structured = await createTripRepositoryClient("demo").get(tripId);
        if (structured) {
          if (!cancelled) setTrip(structuredTripToDemoTrip(structured));
          return;
        }
        const local = readLocalDemoState();
        const localTrip = local.addedTrips.find((item) => item.id === tripId);
        if (localTrip && !cancelled) {
          setTrip(localTrip);
        } else if (!localTrip && !cancelled) {
          setStorageError("This trip is not available in the local demo collection.");
        }
      } catch {
        if (!cancelled) setStorageError("Local trip data could not be read. Check this browser's storage settings.");
      } finally {
        if (!cancelled) setLoadingLocalTrip(false);
      }
    }
    void hydrateLocalTrip();
    return () => { cancelled = true; };
  }, [cloudError, initialTrip, mode, tripId]);

  if (trip) {
    return (
      <TripContent
        key={`${trip.id}:${initialView ?? "overview"}`}
        trip={trip}
        initialStructuredTrip={initialStructuredTrip}
        mode={mode}
        newTrip={newTrip}
        initialView={initialView}
      />
    );
  }

  if (loadingLocalTrip) {
    return (
      <WorkspaceLayout activePath="/trips">
        <div aria-busy="true" className="space-y-4">
          <div className="h-10 w-2/3 animate-pulse rounded-lg bg-surface-muted" />
          <div className="h-40 rounded-2xl bg-surface-muted" />
        </div>
      </WorkspaceLayout>
    );
  }

  return (
    <WorkspaceLayout activePath="/trips">
      <EmptyState
      title={mode === "supabase" ? "This account trip is unavailable." : "This local trip is not available."}
      description={storageError || "Return to My Trips to choose an itinerary."}
        actionLabel="Go to My Trips"
        actionHref="/trips"
      />
    </WorkspaceLayout>
  );
}
