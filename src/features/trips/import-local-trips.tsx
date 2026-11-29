"use client";

import { useEffect, useState } from "react";
import { Check, CloudUpload, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  readLocalTripImportCandidates,
  type LocalTripImportCandidate,
} from "@/repositories/trip-repository";
import { SupabaseTripRepositoryClient } from "@/repositories/trip-repository-client";
import type { StructuredTripDraft } from "@/services/planning-service";

type CandidateState = LocalTripImportCandidate & {
  status: "ready" | "imported" | "skipped" | "failed";
  resultMessage: string;
};

export function ImportLocalTrips({
  onImported,
}: {
  onImported: (trip: StructuredTripDraft) => void;
}) {
  const [candidates, setCandidates] = useState<CandidateState[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const loaded = readLocalTripImportCandidates().map((candidate) => ({
      ...candidate,
      status: "ready" as const,
      resultMessage: "",
    }));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- local import previews are read only after browser hydration.
    setCandidates(loaded);
    setSelected(new Set(loaded.filter((candidate) => candidate.trip).map((candidate) => candidate.key)));
    setLoading(false);
  }, []);

  const ready = candidates.filter((candidate) => candidate.trip && (candidate.status === "ready" || candidate.status === "failed"));

  function toggle(key: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  async function importSelected() {
    const chosen = candidates.filter((candidate) => selected.has(candidate.key) && candidate.trip && (candidate.status === "ready" || candidate.status === "failed"));
    if (!chosen.length) return;
    setBusy(true);
    setError("");
    setNotice("");
    let imported = 0;
    let skipped = 0;
    let failed = 0;
    const repository = new SupabaseTripRepositoryClient();

    for (const candidate of chosen) {
      try {
        const result = await repository.importLocalTrip(candidate.legacyLocalId, candidate.trip as StructuredTripDraft);
        const status = result.status;
        if (status === "imported") imported += 1;
        else skipped += 1;
        setSelected((current) => {
          const next = new Set(current);
          next.delete(candidate.key);
          return next;
        });
        onImported(result.trip);
        setCandidates((current) => current.map((item) => item.key === candidate.key
          ? { ...item, status, resultMessage: status === "imported" ? "Imported to this account." : "Already imported; cloud copy kept." }
          : item));
      } catch {
        failed += 1;
        setCandidates((current) => current.map((item) => item.key === candidate.key
          ? { ...item, status: "failed", resultMessage: "Import failed. The browser copy is unchanged; you can retry." }
          : item));
      }
    }

    setBusy(false);
    setNotice(`${imported} imported · ${skipped} already imported · ${failed} failed. Local browser copies were left unchanged.`);
    if (failed) setError("Some trips could not be imported. Retry those rows when the connection is available.");
  }

  if (loading || candidates.length === 0) {
    return loading ? (
      <section aria-busy="true" className="mt-7 rounded-2xl border border-border bg-surface p-5">
        <p className="text-sm text-text-muted">Checking this browser for saved trips…</p>
      </section>
    ) : null;
  }

  return (
    <section className="mt-7 rounded-2xl border border-border bg-surface p-5 sm:p-6" aria-labelledby="import-local-heading">
      <div className="flex items-start gap-3">
        <CloudUpload aria-hidden="true" className="mt-1 size-5 text-primary" />
        <div>
          <h2 id="import-local-heading" className="font-serif text-2xl">Import trips from this browser</h2>
          <p className="mt-2 text-sm leading-6 text-text-muted">Preview and select saved structured trips. Imports are idempotent, and the browser copies are never removed.</p>
        </div>
      </div>

      {ready.length ? (
        <fieldset className="mt-5 space-y-3" disabled={busy}>
          <legend className="sr-only">Select local trips to import</legend>
          {candidates.map((candidate) => (
            <label key={candidate.key} className={`block rounded-xl border p-4 ${candidate.trip ? "border-border" : "border-warning/40 bg-warning/5"}`}>
              <span className="flex items-start gap-3">
                <input type="checkbox" checked={selected.has(candidate.key)} disabled={!candidate.trip || candidate.status === "imported" || candidate.status === "skipped" || busy} onChange={(event) => toggle(candidate.key, event.target.checked)} className="mt-1 size-4 accent-primary" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {candidate.title}
                    {candidate.status === "imported" ? <span className="text-xs text-primary">Imported</span> : null}
                    {candidate.status === "skipped" ? <span className="text-xs text-text-muted">Already imported</span> : null}
                    {candidate.status === "failed" ? <span className="text-xs text-danger">Retry available</span> : null}
                  </span>
                  {candidate.trip ? (
                    <span className="mt-1 block text-xs leading-5 text-text-muted">
                      {candidate.trip.destination.name} · {candidate.trip.activities.length} activities · {candidate.trip.request.durationDays} days · {candidate.trip.request.budget.amount} {candidate.trip.request.budget.currency}
                    </span>
                  ) : (
                    <span className="mt-1 flex items-start gap-2 text-xs leading-5 text-warning"><TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />{candidate.issue}</span>
                  )}
                  {candidate.resultMessage ? <span className="mt-1 block text-xs text-text-muted">{candidate.resultMessage}</span> : null}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="mt-5 rounded-xl bg-surface-muted p-4 text-sm text-text-muted">No valid structured trips were found in this browser. Incomplete demo summaries are not imported.</p>
      )}

      {error ? <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p role="status" className="mt-4 flex items-start gap-2 rounded-xl bg-primary/10 p-3 text-sm text-primary"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{notice}</p> : null}
      {ready.length ? <Button type="button" disabled={busy || selected.size === 0} className="mt-4" onClick={() => void importSelected()}>{busy ? "Importing trips…" : `Import selected (${selected.size})`}</Button> : null}
    </section>
  );
}
