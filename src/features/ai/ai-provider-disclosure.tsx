"use client";

import { useEffect, useState } from "react";
import {
  AI_DISCLOSURE_VERSION,
  clearAILocalConsent,
  readAILocalConsent,
  saveAILocalConsent,
} from "@/features/ai/consent";

export function AIProviderDisclosure({
  liveAIRequested,
  onLiveAIChange,
}: {
  liveAIRequested: boolean;
  onLiveAIChange: (requested: boolean) => void;
}) {
  const [accepted, setAccepted] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const consent = readAILocalConsent(window.localStorage);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Local browser consent hydrates after server rendering.
      setAccepted(consent.status === "accepted");
      if (consent.status === "outdated") {
        setMessage("The disclosure changed; review and acknowledge this version if you choose.");
      } else if (consent.status === "invalid") {
        setMessage("A saved acknowledgement could not be read. You can review it again below.");
      }
    } catch {
      setMessage("This browser could not access local storage; no acknowledgement was saved.");
    } finally {
      setStorageReady(true);
    }
  }, []);

  function updateConsent(nextAccepted: boolean) {
    setMessage("");
    try {
      if (nextAccepted) saveAILocalConsent(window.localStorage);
      else clearAILocalConsent(window.localStorage);
      setAccepted(nextAccepted);
      if (!nextAccepted) onLiveAIChange(false);
      setMessage(nextAccepted
        ? "Acknowledgement saved in this browser only. It does not enable live AI."
        : "Local acknowledgement removed.");
    } catch {
      setMessage("This browser could not save the acknowledgement. Live AI remains disabled.");
    }
  }

  return (
    <details className="rounded-2xl border border-border bg-surface p-4">
      <summary className="min-h-11 cursor-pointer content-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        Future live AI disclosure and local acknowledgement
      </summary>
      <div className="mt-3 space-y-3 text-sm leading-6 text-text-muted">
        <p>
          Mock AI is the default and no request is sent merely by acknowledging this
          disclosure or selecting OpenRouter. Live inference remains disabled unless
          the server is explicitly configured, and is used only for a request you submit.
        </p>
        <p>
          When OpenRouter is selected and all server gates pass, the minimized request
          may include the destination city and country, trip duration, interests,
          selected place and activity names/categories, and your current question.
          The current application does not send your origin or budget to the AI provider.
        </p>
        <p>
          Live requests would pass through OpenRouter and may be routed to downstream
          model providers; their data practices can differ. The
          {" "}<code>data_collection: &quot;deny&quot;</code> routing option is not a Zero Data Retention guarantee.
          Review the specific downstream provider and model policy before live use.
        </p>
        <p>
          Do not enter names, email addresses, home addresses, payment details, health
          details or other sensitive information into an AI request.
        </p>
        <p>
          Acknowledgement version {AI_DISCLOSURE_VERSION} is stored only in this
          browser. It is not permanent, server-audited consent and can be removed below.
        </p>
        <label className="flex items-start gap-3 text-foreground">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            checked={accepted}
            disabled={!storageReady}
            onChange={(event) => updateConsent(event.target.checked)}
          />
          <span>I have reviewed this disclosure. This only records a local acknowledgement.</span>
        </label>
        <label className="flex items-start gap-3 text-foreground">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            checked={liveAIRequested}
            disabled={!storageReady || !accepted}
            onChange={(event) => onLiveAIChange(event.target.checked)}
          />
          <span>
            Choose OpenRouter for requests I submit on this page. This setting does
            not send a request by itself; each request still requires my action and
            the server-side activation gates.
          </span>
        </label>
        <p className="text-xs">
          The configured model is shown with each response. A router model such as
          <code> openrouter/free</code> may select different downstream models over time.
        </p>
        {message ? (
          <p role="status" className="text-xs text-text-muted">{message}</p>
        ) : null}
      </div>
    </details>
  );
}
