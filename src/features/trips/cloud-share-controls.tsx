"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";

const sharesSchema = z.object({
  shares: z.array(z.object({
    id: z.string().uuid(),
    include_budget: z.boolean(),
    expires_at: z.string().datetime({ offset: true }).nullable(),
    revoked_at: z.string().datetime({ offset: true }).nullable(),
    created_at: z.string().datetime({ offset: true }),
  })),
});
type Share = z.infer<typeof sharesSchema>["shares"][number] & { expired: boolean };

export function CloudShareControls({ tripId }: { tripId: string }) {
  const [shares, setShares] = useState<Share[]>([]);
  const [includeBudget, setIncludeBudget] = useState(false);
  const [expiresInDays, setExpiresInDays] = useState<"7" | "30" | "90" | "never">("30");
  const [shareUrl, setShareUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadShares = useCallback(async (isActive: () => boolean = () => true) => {
    const response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/shares`, { cache: "no-store" });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new Error("Sharing details could not be loaded.");
    const now = Date.now();
    if (isActive()) {
      setShares(sharesSchema.parse(body).shares.map((share) => ({
        ...share,
        expired: share.expires_at !== null && Date.parse(share.expires_at) <= now,
      })));
    }
  }, [tripId]);

  useEffect(() => {
    let cancelled = false;
    // Start the asynchronous owner-scoped fetch after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadShares(() => !cancelled).catch(() => {
      if (!cancelled) setError("Sharing details could not be loaded. Retry when the connection is available.");
    });
    return () => { cancelled = true; };
  }, [loadShares]);

  async function createShare() {
    setBusy(true);
    setError("");
    setNotice("");
    setShareUrl("");
    try {
      const response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          includeBudget,
          expiresInDays: expiresInDays === "never" ? null : Number(expiresInDays),
        }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || typeof body !== "object" || body === null || !("sharePath" in body) || typeof body.sharePath !== "string") {
        throw new Error("The share link could not be created.");
      }
      const url = `${window.location.origin}${body.sharePath}`;
      setShareUrl(url);
      try {
        await navigator.clipboard.writeText(url);
        setNotice("Read-only link created and copied. Keep this link only with people you choose.");
      } catch {
        setNotice("Read-only link created. Copy the link below; the raw token is shown only once.");
      }
      await loadShares();
    } catch {
      setError("The share link could not be created. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(shareId: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/trips/${encodeURIComponent(tripId)}/shares/${encodeURIComponent(shareId)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("The share link could not be revoked.");
      await loadShares();
      setNotice("Share link revoked.");
    } catch {
      setError("The share link could not be revoked. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-5" aria-labelledby="cloud-share-heading">
      <h2 id="cloud-share-heading" className="font-serif text-2xl">Read-only sharing</h2>
      <p className="mt-2 text-sm leading-6 text-text-muted">Anyone with an active link can view the allowed trip details. They cannot edit this trip.</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
        <label className="flex min-h-12 items-center gap-3 rounded-xl border border-border px-3 text-sm">
          <input type="checkbox" checked={includeBudget} onChange={(event) => setIncludeBudget(event.target.checked)} className="size-4 accent-primary" />
          Include budget details
        </label>
        <label className="block">
          <span className="sr-only">Share link expiry</span>
          <select value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value as typeof expiresInDays)} className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            <option value="7">Expires in 7 days</option>
            <option value="30">Expires in 30 days</option>
            <option value="90">Expires in 90 days</option>
            <option value="never">No expiry</option>
          </select>
        </label>
      </div>
      <Button type="button" disabled={busy} className="mt-4" onClick={createShare}>{busy ? "Working…" : "Create share link"}</Button>

      {shareUrl ? (
        <label className="mt-4 block">
          <span className="mb-2 block text-xs font-semibold text-text-muted">New link · raw token will not be shown again</span>
          <input readOnly value={shareUrl} onFocus={(event) => event.currentTarget.select()} className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-xs" />
        </label>
      ) : null}
      {error ? <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p role="status" className="mt-4 rounded-xl bg-primary/10 p-3 text-sm text-primary">{notice}</p> : null}

      <ul className="mt-5 divide-y divide-border">
        {shares.map((share) => {
          const inactive = share.revoked_at !== null || share.expired;
          return (
            <li key={share.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-medium">{share.include_budget ? "Budget included" : "Budget hidden"}</p>
                <p className="mt-1 text-xs text-text-muted">
                  {share.revoked_at ? "Revoked" : share.expired ? "Expired" : share.expires_at ? `Expires ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(share.expires_at))}` : "No expiry"}
                </p>
              </div>
              {!inactive ? <Button type="button" variant="outline" disabled={busy} onClick={() => void revoke(share.id)}>Revoke</Button> : <span className="text-xs text-text-muted">Inactive</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
