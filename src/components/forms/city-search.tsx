"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import {
  searchCities,
  type CitySearchOutcome,
  type CitySearchResult,
} from "@/components/forms/city-search-request";

export type { CitySearchResult } from "@/components/forms/city-search-request";

type SearchStatus =
  | "idle"
  | "searching"
  | "success"
  | "empty"
  | "unavailable"
  | "timeout"
  | "error"
  | "selected";

export function CitySearch({
  id,
  label,
  value,
  onChange,
  onSelect,
  placeholder = "Search a real city",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (result: CitySearchResult) => void;
  placeholder?: string;
}) {
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const selectedQueryRef = useRef("");

  useEffect(() => {
    const query = value.trim();
    if (query.length < 2) return;
    if (selectedQueryRef.current === query) {
      selectedQueryRef.current = "";
      return;
    }

    let active = true;
    const controller = new AbortController();
    const debounce = window.setTimeout(() => {
      setResults([]);
      setStatus("searching");
      setStatusMessage("");

      let completed = false;
      void (async () => {
        try {
          const outcome: CitySearchOutcome = await searchCities(
            query,
            controller.signal,
          );
          if (!active || outcome.status === "aborted") return;
          applyOutcome(outcome);
          completed = true;
        } finally {
          if (active && !completed) {
            setResults([]);
            setStatus("error");
            setStatusMessage("City search could not be completed. Retry.");
          }
        }
      })();
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(debounce);
      controller.abort();
    };
  }, [retryCount, value]);

  function applyOutcome(outcome: CitySearchOutcome) {
    if (outcome.status === "success") {
      setResults(outcome.data);
      setStatus("success");
      setStatusMessage("");
      return;
    }
    if (outcome.status === "aborted") return;
    setResults([]);
    setStatus(outcome.status);
    setStatusMessage(
      outcome.status === "empty"
        ? "No matching cities found."
        : outcome.message,
    );
  }

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">
        {label}
      </label>
      <span className="relative block">
        <MapPin
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-text-muted"
        />
        <input
          id={id}
          value={value}
          onChange={(event) => {
            selectedQueryRef.current = "";
            onChange(event.target.value);
            setResults([]);
            setStatus("idle");
            setStatusMessage("");
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="min-h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        />
      </span>
      {status !== "idle" ? (
        <div className="mt-2 flex items-center gap-2 text-xs text-text-muted">
          <p role="status" aria-live="polite">
            {status === "searching"
              ? "Searching for cities…"
              : status === "success"
                ? "City results are ready."
                : status === "selected"
                  ? "Selected city is marked as live geocoding data."
                  : statusMessage}
          </p>
          {status === "unavailable" ||
          status === "timeout" ||
          status === "error" ? (
            <button
              type="button"
              onClick={() => {
                setResults([]);
                setStatus("searching");
                setStatusMessage("");
                setRetryCount((count) => count + 1);
              }}
              className="min-h-8 rounded px-2 font-semibold text-primary underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Retry
            </button>
          ) : null}
        </div>
      ) : null}
      {results.length > 0 ? (
        <ul className="mt-2 max-h-56 overflow-auto rounded-xl border border-border bg-surface p-2">
          {results.map((result) => (
            <li key={result.id}>
              <button
                type="button"
                onClick={() => {
                  const selectedValue = `${result.name}${result.country ? `, ${result.country}` : ""}`;
                  selectedQueryRef.current = selectedValue.trim();
                  onChange(selectedValue);
                  onSelect(result);
                  setResults([]);
                  setStatus("selected");
                  setStatusMessage("");
                }}
                className="flex min-h-11 w-full items-start rounded-lg px-3 py-2 text-left text-sm hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="font-semibold">{result.name}</span>
                <span className="ml-1 text-text-muted">
                  {[result.admin1, result.country].filter(Boolean).join(", ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
