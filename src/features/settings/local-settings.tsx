"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { Check, Settings2 } from "lucide-react";
import { WorkspaceLayout } from "@/components/layout/workspace-layout";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import {
  readLocalPreferences,
  saveLocalPreferences,
  type LocalPreferences,
} from "@/data/local-preferences";
import type { AppMode } from "@/lib/config/app-mode";

const defaults: LocalPreferences = {
  currency: "INR",
  pace: "balanced",
  travellers: 2,
};

const cloudProfileSchema = z.object({
  profile: z.object({
    preferred_currency: z.enum(["INR", "USD", "EUR", "GBP"]).nullable(),
    default_travel_pace: z.enum(["relaxed", "balanced", "packed"]).nullable(),
    default_traveller_count: z.number().int().min(1).max(20).nullable(),
  }),
});

export function LocalSettings({ mode = "demo" }: { mode?: AppMode }) {
  const [preferences, setPreferences] = useState(defaults);
  const [isReady, setIsReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (mode === "supabase") {
        try {
          const response = await fetch("/api/profile", { cache: "no-store" });
          const body: unknown = await response.json().catch(() => null);
          if (!response.ok) throw new Error("Account preferences could not be loaded.");
          const profile = cloudProfileSchema.parse(body).profile;
          let local = defaults;
          let localPreferencesSaved = false;
          try {
            localPreferencesSaved = window.localStorage.getItem("wayfinder:preferences") !== null;
            if (localPreferencesSaved) local = readLocalPreferences();
          } catch {
            setError("Saved browser preferences could not be read. Your account values remain available.");
          }
          const hasLocalPreferences =
            profile.preferred_currency === null ||
            profile.default_travel_pace === null ||
            profile.default_traveller_count === null;
          if (hasLocalPreferences && localPreferencesSaved) {
            const merged = await fetch("/api/profile", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ preferences: local, onlyIfEmpty: true }),
            });
            if (!merged.ok) throw new Error("Local preferences could not be merged.");
          }
          if (cancelled) return;
          setPreferences({
            currency: profile.preferred_currency ?? local.currency,
            pace: profile.default_travel_pace ?? local.pace,
            travellers: profile.default_traveller_count ?? local.travellers,
          });
        } catch {
          if (!cancelled) setError("Account preferences could not be loaded. Check the cloud connection and retry.");
        } finally {
          if (!cancelled) setIsReady(true);
        }
        return;
      }
      try {
      setPreferences(readLocalPreferences());
      } catch {
        setError("Saved preferences could not be loaded. Defaults are shown until you save them.");
      } finally {
        setIsReady(true);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [mode]);

  async function save() {
    setNotice("");
    if (
      !Number.isInteger(preferences.travellers) ||
      preferences.travellers < 1 ||
      preferences.travellers > 20
    ) {
      setError("Choose between 1 and 20 travellers.");
      return;
    }
    if (mode === "supabase") {
      try {
        const response = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferences }),
        });
        if (!response.ok) throw new Error("Account preferences could not be saved.");
        setError("");
        setNotice("Preferences saved to your Wayfinder account.");
      } catch {
        setError("Account preferences could not be saved. Your last saved settings remain unchanged.");
      }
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
          description={mode === "supabase" ? "Choose your account defaults for future trip planning." : "Choose a few defaults for the local demo. They are saved on this device only."}
        />

        <section className="mt-7 max-w-2xl rounded-2xl border border-border bg-surface p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <Settings2 aria-hidden="true" className="mt-1 size-5 text-primary" />
            <div>
              <h2 className="font-serif text-2xl">Planning preferences</h2>
              <p className="mt-2 text-sm leading-6 text-text-muted">
                {mode === "supabase" ? "These account defaults apply to future planning requests. They do not change existing trips or turn illustrative estimates into verified prices." : "These are local defaults only. They do not update previously created trips or change how illustrative estimates are calculated."}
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

        {mode === "demo" ? <section className="mt-5 max-w-2xl rounded-2xl bg-surface-muted p-5">
          <h2 className="font-semibold">Privacy in this demo</h2>
          <p className="mt-2 text-sm leading-6 text-text-muted">There is no sign-in, cloud sync, analytics, AI provider, or external travel data connection. Browser-local content can be cleared with your browser&apos;s site data controls.</p>
        </section> : null}
      </main>
    </WorkspaceLayout>
  );
}
