"use client";

import { useEffect, useState } from "react";
import { Check, Settings2 } from "lucide-react";
import { WorkspaceLayout } from "@/components/layout/workspace-layout";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import {
  readLocalPreferences,
  saveLocalPreferences,
  type LocalPreferences,
} from "@/data/local-preferences";

const defaults: LocalPreferences = {
  currency: "INR",
  pace: "balanced",
  travellers: 2,
};

export function LocalSettings() {
  const [preferences, setPreferences] = useState(defaults);
  const [isReady, setIsReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Read browser storage only after hydration to avoid mismatching server markup.
      setPreferences(readLocalPreferences());
    } catch {
      setError(
        "Saved preferences could not be loaded. Defaults are shown until you save them.",
      );
    } finally {
      setIsReady(true);
    }
  }, []);

  function save() {
    setNotice("");
    if (
      !Number.isInteger(preferences.travellers) ||
      preferences.travellers < 1 ||
      preferences.travellers > 20
    ) {
      setError("Choose between 1 and 20 travellers.");
      return;
    }
    try {
      saveLocalPreferences(preferences);
      setError("");
      setNotice("Preferences saved in this browser.");
    } catch {
      setError("Browser storage could not save your preferences. Please try again.");
    }
  }

  return (
    <WorkspaceLayout activePath="/settings">
      <main>
        <SectionHeading
          headingLevel="h1"
          eyebrow="Small things, your way"
          title="Settings"
          description="Choose a few defaults for the local demo. They are saved on this device only."
        />

        <section className="mt-7 max-w-2xl rounded-2xl border border-border bg-surface p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <Settings2 aria-hidden="true" className="mt-1 size-5 text-primary" />
            <div>
              <h2 className="font-serif text-2xl">Planning preferences</h2>
              <p className="mt-2 text-sm leading-6 text-text-muted">
                These are local defaults only. They do not update previously
                created trips or change how illustrative estimates are calculated.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Preferred currency</span>
              <select
                value={preferences.currency}
                disabled={!isReady}
                onChange={(event) =>
                  setPreferences((current) => ({
                    ...current,
                    currency: event.target.value,
                  }))
                }
                className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <option value="INR">INR · Indian rupee</option>
                <option value="USD">USD · US dollar</option>
                <option value="EUR">EUR · Euro</option>
                <option value="GBP">GBP · Pound sterling</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Usual travel pace</span>
              <select
                value={preferences.pace}
                disabled={!isReady}
                onChange={(event) =>
                  setPreferences((current) => ({
                    ...current,
                    pace: event.target.value,
                  }))
                }
                className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <option value="relaxed">Relaxed</option>
                <option value="balanced">Balanced</option>
                <option value="packed">Packed</option>
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-2 block text-sm font-medium">Default travellers</span>
              <input
                type="number"
                min={1}
                max={20}
                value={preferences.travellers}
                disabled={!isReady}
                onChange={(event) =>
                  setPreferences((current) => ({
                    ...current,
                    travellers: Number(event.target.value),
                  }))
                }
                className="min-h-12 w-full max-w-48 rounded-xl border border-border bg-background px-3 text-sm tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              />
            </label>
          </div>

          {error ? (
            <p role="alert" className="mt-5 rounded-xl bg-danger/10 p-3 text-sm text-danger">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="mt-5 flex items-center gap-2 rounded-xl bg-primary/10 p-3 text-sm text-primary">
              <Check aria-hidden="true" className="size-4" />
              {notice}
            </p>
          ) : null}
          <Button type="button" disabled={!isReady} className="mt-6" onClick={save}>
            Save preferences
          </Button>
        </section>

        <section className="mt-5 max-w-2xl rounded-2xl bg-surface-muted p-5">
          <h2 className="font-semibold">Privacy in this demo</h2>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            There is no sign-in, cloud sync, analytics, AI provider, or external
            travel data connection. Browser-local content can be cleared with
            your browser&apos;s site data controls.
          </p>
        </section>
      </main>
    </WorkspaceLayout>
  );
}
