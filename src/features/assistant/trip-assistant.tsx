"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleHelp,
  MessageCircle,
  Sparkles,
  Trash2,
} from "lucide-react";
import { WorkspaceLayout } from "@/components/layout/workspace-layout";
import { DemoNote } from "@/components/shared/demo-note";
import { EmptyState } from "@/components/shared/empty-state";
import { AIProviderDisclosure } from "@/features/ai/ai-provider-disclosure";
import {
  AssistantAnswerResponseSchema,
  AssistantApplyResponseSchema,
  AssistantProposalResponseSchema,
  postAIRequest,
} from "@/features/ai/api";
import { aiActivationRequest } from "@/features/ai/consent";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DemoTrip } from "@/data/demo";
import { getDestination } from "@/data/demo";
import { readLocalDemoState, saveLocalDemoState } from "@/data/local-demo";
import { useTripActivities } from "@/features/trip-workspace/use-trip-activities";
import type { ItineraryPatchOperation } from "@/domain/planning/patches";
import type { StructuredTripDraft } from "@/services/planning-service";
import { createTripRepositoryClient } from "@/repositories/trip-repository-client";
import type { AppMode } from "@/lib/config/app-mode";
import { structuredTripToDemoTrip } from "@/services/trip-presenter";

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  provider?: "mock" | "openrouter";
  model?: string;
  downstreamProvider?: string;
  fallbackFrom?: { code: string; message: string };
};

type Proposal = {
  summary: string;
  provider: "mock" | "openrouter";
  model: string;
  downstreamProvider?: string;
  fallbackFrom?: { code: string; message: string };
  operations: ItineraryPatchOperation[];
  preview: {
    activitiesBefore: number;
    activitiesAfter: number;
    budgetStatus: "within_budget" | "at_risk" | "over_budget" | "incomplete";
    feasibilityStatus: "feasible" | "partially_feasible" | "infeasible" | "not_enough_data";
    canApply: boolean;
    blockingIssues: string[];
  };
};

const starterPrompts = [
  "Make the day feel more relaxed",
  "Can this be less expensive?",
  "What if the weather turns?",
  "Suggest a food experience",
];

function contextFromDemoTrip(trip: DemoTrip, activities: DemoTrip["activities"]) {
  const destination = getDestination(trip.destinationId);
  return {
    destination: {
      city: (destination?.name ?? trip.destinationId).slice(0, 100),
      country: (destination?.country ?? "Unknown").slice(0, 100),
    },
    durationDays: trip.duration,
    activities: activities.slice(0, 200).map((activity, index) => ({
      key: `activity-${index}`,
      dayNumber: activity.dayNumber ?? 1,
      sequence: index,
      title: activity.title.slice(0, 120),
      durationMinutes: activity.duration,
    })),
  };
}

function tripForRevalidation(trip: StructuredTripDraft) {
  return {
    id: trip.id,
    title: trip.title,
    request: trip.request,
    destination: trip.destination,
    places: trip.places,
    activities: trip.activities,
    budgetItems: trip.budgetItems,
    status: trip.status,
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
    providerStatus: trip.providerStatus,
    ...(trip.providerErrors ? { providerErrors: trip.providerErrors } : {}),
  };
}

function isDemoTrip(value: unknown): value is DemoTrip {
  if (!value || typeof value !== "object") return false;
  const trip = value as Partial<DemoTrip>;
  return (
    typeof trip.id === "string" &&
    typeof trip.destinationId === "string" &&
    typeof trip.title === "string" &&
    typeof trip.dateLabel === "string" &&
    typeof trip.updatedLabel === "string" &&
    typeof trip.travellers === "number" &&
    typeof trip.budget === "number" &&
    typeof trip.currency === "string" &&
    typeof trip.duration === "number" &&
    (trip.status === "Draft" || trip.status === "Ready to explore") &&
    typeof trip.image === "string" &&
    typeof trip.imageAlt === "string" &&
    Array.isArray(trip.activities)
  );
}

function AssistantConversation({
  trip,
  liveAIRequested,
  mode,
}: {
  trip: DemoTrip;
  liveAIRequested: boolean;
  mode: AppMode;
}) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `I’m looking at your ${mode === "supabase" ? "account" : "local demo"} trip, ${trip.title}. Ask for an idea — I won’t change anything unless you approve a proposal.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [retryPrompt, setRetryPrompt] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [notice, setNotice] = useState("");
  const { activities, updateActivities, storageMessage } =
    useTripActivities(trip, mode === "demo");

  async function submitPrompt(value: string) {
    const text = value.trim();
    if (!text) {
      setError("Write a question or choose one of the prompts.");
      return;
    }

    setInput("");
    setError("");
    setRetryPrompt("");
    setProposal(null);
    setNotice("");
    setMessages((current) => [
      ...current,
      { id: `user-${Date.now()}`, role: "user", text },
    ]);
    setIsThinking(true);
    try {
      const answer = await postAIRequest(
        "/api/ai/assistant",
        {
          context: contextFromDemoTrip(trip, activities),
          question: text,
          ...aiActivationRequest(liveAIRequested, window.localStorage),
        },
        AssistantAnswerResponseSchema,
      );
      let responseText = answer.data.message;
      const currentTrip = answer.data.proposalAvailable
        ? await createTripRepositoryClient(mode).get(trip.id)
        : null;
      if (answer.data.proposalAvailable) {
        if (!currentTrip) {
          responseText += " A change proposal is unavailable for this sample because it has no structured trip data to revalidate; nothing changed.";
        }
      }
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          text: responseText,
          provider: answer.provider,
          model: answer.model,
          ...(answer.downstreamProvider
            ? { downstreamProvider: answer.downstreamProvider }
            : {}),
          ...(answer.fallbackFrom ? { fallbackFrom: answer.fallbackFrom } : {}),
        },
      ]);
      if (currentTrip) {
        const proposed = await postAIRequest(
          "/api/ai/assistant/proposals",
          {
            trip: tripForRevalidation(currentTrip),
            question: text,
            ...aiActivationRequest(liveAIRequested, window.localStorage),
          },
          AssistantProposalResponseSchema,
        );
        setProposal({
          ...proposed.data,
          provider: proposed.provider,
          model: proposed.model,
          ...(proposed.downstreamProvider
            ? { downstreamProvider: proposed.downstreamProvider }
            : {}),
          ...(proposed.fallbackFrom ? { fallbackFrom: proposed.fallbackFrom } : {}),
        });
      }
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : "The assistant request failed. Retry it.");
      setRetryPrompt(text);
    } finally {
      setIsThinking(false);
    }
  }

  async function applyProposal() {
    if (!proposal || proposal.operations.length === 0) return;
    setError("");
    setIsApplying(true);
    try {
      const repository = createTripRepositoryClient(mode);
      const currentTrip = await repository.get(trip.id);
      if (!currentTrip) {
        throw new Error("This trip no longer has structured data. The proposal was not applied.");
      }
      const result = await postAIRequest(
        "/api/ai/assistant/apply",
        {
          trip: tripForRevalidation(currentTrip),
          operations: proposal.operations,
        },
        AssistantApplyResponseSchema,
      );
      await repository.save(result.data.trip, {
        expectedUpdatedAt: currentTrip.updatedAt,
        changeMetadata: { action: "assistant_apply" },
      });
      const updatedDemoTrip = structuredTripToDemoTrip(result.data.trip);
      updateActivities(updatedDemoTrip.activities);
      try {
        if (mode === "supabase") {
          setNotice("The proposal passed schedule, routing, budget and feasibility checks and was saved to your account.");
          setProposal(null);
          return;
        }
        const localState = readLocalDemoState();
        saveLocalDemoState({
          ...localState,
          addedTrips: [
            updatedDemoTrip,
            ...localState.addedTrips.filter((item) => item.id !== updatedDemoTrip.id),
          ],
        });
      } catch {
        setNotice("The validated proposal was saved to the structured itinerary, but the demo trip list could not be refreshed.");
        setProposal(null);
        return;
      }
      setNotice("The proposal passed schedule, routing, budget and feasibility checks and was saved in this browser.");
      setProposal(null);
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : "The proposal could not be applied. Your itinerary is unchanged.");
    } finally {
      setIsApplying(false);
    }
  }

  function discardProposal() {
    setProposal(null);
    setNotice("The suggestion was discarded. Your itinerary was not changed.");
  }

  return (
    <div className="rounded-2xl border border-border bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-5 sm:p-6">
        <div>
          <div className="flex items-center gap-2">
            <MessageCircle aria-hidden="true" className="size-5 text-primary" />
            <h2 className="font-serif text-2xl">Ask about this trip</h2>
          </div>
          <p className="mt-2 text-sm text-text-muted">
            {liveAIRequested
              ? "OpenRouter selected · requests occur only after you submit"
              : "Mock AI · no external AI or web search"}
          </p>
        </div>
        <Badge tone="warning">{liveAIRequested ? "OpenRouter requested" : "Mock AI"}</Badge>
      </header>

      <div
        aria-live="polite"
        aria-busy={isThinking}
        className="max-h-[460px] space-y-4 overflow-y-auto p-4 sm:p-6"
      >
        {messages.map((message) => (
          <article
            key={message.id}
            className={`max-w-[90%] rounded-2xl p-4 sm:max-w-[82%] ${
              message.role === "user"
                ? "ml-auto bg-primary text-white"
                : "bg-surface-muted text-foreground"
            }`}
          >
            <p className="mb-1 text-xs font-semibold">
              {message.role === "user"
                ? "You"
                : message.provider
                  ? `${message.provider === "openrouter" ? "OpenRouter" : "Wayfinder mock AI"} · ${message.model}${message.downstreamProvider ? ` via ${message.downstreamProvider}` : ""}`
                  : "Wayfinder demo"}
            </p>
            <p className="text-sm leading-6">{message.text}</p>
            {message.fallbackFrom ? (
              <p className="mt-2 text-xs text-warning">
                Local fallback used after {message.fallbackFrom.code}: {message.fallbackFrom.message}
              </p>
            ) : message.role === "assistant" ? (
              <p className="mt-2 text-xs text-text-muted">No external travel search was used.</p>
            ) : null}
          </article>
        ))}
        {isThinking ? (
          <p role="status" className="rounded-xl bg-surface-muted p-4 text-sm text-text-muted">
            {liveAIRequested ? "Waiting for the selected AI provider…" : "Preparing a mock response…"}
          </p>
        ) : null}
      </div>

      {proposal ? (
        <section
          aria-labelledby="proposal-heading"
          className="mx-4 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:mx-6 sm:p-5"
        >
          <p className="flex items-center gap-2 text-xs font-semibold uppercase text-primary">
            <Sparkles aria-hidden="true" className="size-4" />
            {proposal.provider === "openrouter"
              ? "Proposed OpenRouter AI change · not yet applied"
              : "Proposed local/mock change · not yet applied"}
          </p>
          <h3 id="proposal-heading" className="mt-2 text-lg font-semibold">
            {proposal.summary}
          </h3>
          <p className="mt-1 text-xs text-text-muted">
            Model: {proposal.model}
            {proposal.downstreamProvider
              ? ` · Provider: ${proposal.downstreamProvider}`
              : ""}
          </p>
          {proposal.fallbackFrom ? (
            <p className="mt-2 text-sm text-warning">
              Local mock proposal used after {proposal.fallbackFrom.code}: {proposal.fallbackFrom.message}
            </p>
          ) : null}
          <dl className="mt-3 grid gap-2 text-sm text-text-muted sm:grid-cols-2">
            <div>
              <dt className="font-semibold">Activities</dt>
              <dd>{proposal.preview.activitiesBefore} → {proposal.preview.activitiesAfter}</dd>
            </div>
            <div>
              <dt className="font-semibold">Recalculated budget</dt>
              <dd>{proposal.preview.budgetStatus.replaceAll("_", " ")}</dd>
            </div>
            <div>
              <dt className="font-semibold">Feasibility</dt>
              <dd>{proposal.preview.feasibilityStatus.replaceAll("_", " ")}</dd>
            </div>
          </dl>
          {proposal.preview.blockingIssues.length > 0 ? (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-danger">
              {proposal.preview.blockingIssues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={isApplying || !proposal.preview.canApply || proposal.operations.length === 0}
              onClick={applyProposal}
            >
              <Check aria-hidden="true" className="size-4" />
              {isApplying ? "Validating and saving…" : "Apply proposal"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isApplying}
              onClick={discardProposal}
            >
              <Trash2 aria-hidden="true" className="size-4" />
              Reject proposal
            </Button>
          </div>
        </section>
      ) : null}

      {notice || storageMessage ? (
        <p role="status" className="mx-4 mt-4 rounded-xl bg-surface-muted p-3 text-sm text-text-muted sm:mx-6">
          {notice || storageMessage}
        </p>
      ) : null}

      <div className="border-t border-border p-4 sm:p-6">
        <p className="mb-3 text-xs font-semibold text-text-muted">
          Try asking
        </p>
        <div className="flex flex-wrap gap-2">
          {starterPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isThinking || isApplying}
              onClick={() => submitPrompt(prompt)}
              className="min-h-10 rounded-full border border-border px-3 text-xs font-medium text-text-muted hover:border-primary hover:text-primary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            submitPrompt(input);
          }}
        >
          <label htmlFor="assistant-message" className="sr-only">
            Ask a question about this trip
          </label>
          <div className="flex flex-col gap-2 rounded-2xl border border-border bg-background p-2 sm:flex-row">
            <textarea
              id="assistant-message"
              rows={2}
              maxLength={1000}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about this sample itinerary…"
              className="min-h-12 flex-1 resize-y rounded-xl bg-transparent px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            />
            <Button type="submit" disabled={isThinking || isApplying} className="shrink-0 sm:self-end">
              <ArrowUpRight aria-hidden="true" className="size-4" />
              Send
            </Button>
          </div>
          {error ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p role="alert" className="text-sm text-danger">{error}</p>
              {retryPrompt ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isThinking}
                  onClick={() => void submitPrompt(retryPrompt)}
                >
                  Retry request
                </Button>
              ) : null}
            </div>
          ) : null}
        </form>
      </div>
    </div>
  );
}

export function TripAssistant({
  initialTrip,
  tripId,
  mode,
  unavailableMessage = "",
}: {
  initialTrip: DemoTrip | null;
  initialStructuredTrip: StructuredTripDraft | null;
  tripId: string;
  mode: AppMode;
  unavailableMessage?: string;
}) {
  const [trip, setTrip] = useState<DemoTrip | null>(initialTrip);
  const [isLoading, setIsLoading] = useState(!initialTrip && !unavailableMessage && mode === "demo");
  const [error, setError] = useState(unavailableMessage);
  const [liveAIRequested, setLiveAIRequested] = useState(false);

  useEffect(() => {
    if (initialTrip) return;
    if (mode === "supabase") return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const local = readLocalDemoState();
      const candidate = local.addedTrips.find((item) => item.id === tripId);
      if (candidate && isDemoTrip(candidate)) setTrip(candidate);
      else setError("This trip is not available in the local demo collection.");
    }).catch(() => {
      if (!cancelled) setError("Local trip data could not be read from this browser.");
    }).finally(() => {
      if (!cancelled) setIsLoading(false);
    });
    return () => { cancelled = true; };
  }, [initialTrip, mode, tripId, unavailableMessage]);

  if (trip) {
    const destination = getDestination(trip.destinationId);

    return (
      <WorkspaceLayout activePath="/trips">
        <main className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_260px]">
          <div>
            <Link
              href={`/trips/${trip.id}`}
              className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-text-muted hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back to the trip
            </Link>
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase text-primary">
                {destination?.name ?? "Local demo trip"}
              </p>
              <h1 className="mt-2 text-balance font-serif text-3xl sm:text-4xl">
                A thought partner, not autopilot.
              </h1>
              <p className="mt-3 max-w-2xl text-pretty leading-7 text-text-muted">
                Ask for an idea in context. The demo never books, checks live
                details, or changes your itinerary without approval.
              </p>
            </div>
            <TripAssistantContent
              trip={trip}
              liveAIRequested={liveAIRequested}
              onLiveAIChange={setLiveAIRequested}
              mode={mode}
            />
          </div>

          <aside className="h-fit space-y-4 rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-serif text-xl">The context</h2>
            <p className="text-sm font-semibold">{trip.title}</p>
            <p className="text-sm text-text-muted">{trip.dateLabel}</p>
            {mode === "demo" ? <DemoNote>Sample details</DemoNote> : null}
            <Link
              href={`/trips/${trip.id}?view=itinerary`}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Review itinerary
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </aside>
        </main>
      </WorkspaceLayout>
    );
  }

  if (isLoading) {
    return (
      <WorkspaceLayout activePath="/trips">
        <div aria-busy="true" className="h-72 rounded-2xl bg-surface-muted" />
      </WorkspaceLayout>
    );
  }

  return (
    <WorkspaceLayout activePath="/trips">
      <EmptyState
        title="This trip is not available."
        description={error || "Go back to My Trips to open a local demo itinerary."}
        actionLabel="Go to My Trips"
        actionHref="/trips"
      />
    </WorkspaceLayout>
  );
}

function TripAssistantContent({
  trip,
  liveAIRequested,
  onLiveAIChange,
  mode,
}: {
  trip: DemoTrip;
  liveAIRequested: boolean;
  onLiveAIChange: (requested: boolean) => void;
  mode: AppMode;
}) {
  return (
    <>
      <div className="mb-4 flex items-start gap-3 rounded-xl bg-surface-muted p-4">
        <CircleHelp aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="text-sm leading-6 text-text-muted">
          {liveAIRequested
            ? "OpenRouter is selected for requests you submit. Server-side gates, consent, key, model and policy settings are checked before any inference. Change proposals remain previews until validated and applied."
            : `The server returns clearly labelled mock AI responses. No OpenRouter inference or current travel data is used. Change proposals are validated against structured ${mode === "supabase" ? "account" : "local"} trips before saving.`}
        </p>
      </div>
      <div className="mb-4">
        <AIProviderDisclosure
          liveAIRequested={liveAIRequested}
          onLiveAIChange={onLiveAIChange}
        />
      </div>
      <AssistantConversation
        key={`${trip.id}:${trip.title}`}
        trip={trip}
        liveAIRequested={liveAIRequested}
          mode={mode}
      />
    </>
  );
}
