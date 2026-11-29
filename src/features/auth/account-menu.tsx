"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";

export function AccountMenu({
  email,
  cloudConfigured,
  mobile = false,
}: {
  email: string;
  cloudConfigured: boolean;
  mobile?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function signOut() {
    if (!cloudConfigured) return;
    setPending(true);
    setError("");
    try {
      const { error: signOutError } = await createSupabaseBrowserClient().auth.signOut();
      if (signOutError) throw signOutError;
      router.replace("/");
      router.refresh();
    } catch {
      setError("Sign out could not be completed. Please retry.");
    } finally {
      setPending(false);
    }
  }

  if (mobile) {
    return (
      <div className="border-t border-border px-3 pt-3">
        <p className="truncate text-xs text-text-muted">Signed in as {email}</p>
        {error ? <p role="alert" className="mt-2 text-xs text-danger">{error}</p> : null}
        <Button type="button" variant="quiet" disabled={!cloudConfigured || pending} className="mt-2 w-full justify-start px-0" onClick={signOut}>
          {pending ? "Signing out…" : "Sign out"}
        </Button>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 max-w-56 items-center rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text-muted hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="truncate">{email}</span>
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-20 mt-2 w-64 rounded-xl border border-border bg-surface p-3 shadow-lg">
          <p className="truncate px-2 py-1 text-xs text-text-muted">Wayfinder account</p>
          <Link href="/settings" className="flex min-h-10 items-center rounded-lg px-2 text-sm hover:bg-surface-muted">Account settings</Link>
          {error ? <p role="alert" className="px-2 py-1 text-xs text-danger">{error}</p> : null}
          <Button type="button" variant="quiet" disabled={!cloudConfigured || pending} className="mt-1 w-full justify-start px-2" onClick={signOut}>
            {pending ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
