"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { getSupabasePublicConfig } from "@/lib/config/app-mode";
import { safeRedirectPath } from "@/lib/supabase/redirect";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export type AuthFormMode = "sign-in" | "sign-up" | "forgot-password" | "reset-password";

const titles: Record<AuthFormMode, { eyebrow: string; title: string; description: string }> = {
  "sign-in": {
    eyebrow: "Welcome back",
    title: "Sign in to your travels.",
    description: "Your saved trips stay private to your account.",
  },
  "sign-up": {
    eyebrow: "A little more room to plan",
    title: "Create your Wayfinder account.",
    description: "Save itineraries and continue planning from any browser.",
  },
  "forgot-password": {
    eyebrow: "Account access",
    title: "Reset your password.",
    description: "We’ll send a recovery link if the account can receive email.",
  },
  "reset-password": {
    eyebrow: "Account access",
    title: "Choose a new password.",
    description: "Use at least 8 characters for your new password.",
  },
};

export function AuthForm({ mode }: { mode: AuthFormMode }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const config = getSupabasePublicConfig();
  const copy = titles[mode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!config) {
      setError("Cloud accounts are unavailable until Supabase URL and publishable key are configured.");
      return;
    }

    setPending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const next = safeRedirectPath(
        new URLSearchParams(window.location.search).get("next"),
        "/trips",
      );
      if (mode === "sign-up") {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
            data: { display_name: displayName.trim() },
          },
        });
        if (authError) throw authError;
        if (!data.session) {
          setNotice("Check your email for a verification link. Your local trips remain on this device until you import them.");
          return;
        }
        router.replace(next);
        router.refresh();
      } else if (mode === "sign-in") {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        router.replace(next);
        router.refresh();
      } else if (mode === "forgot-password") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/auth/reset-password")}`,
        });
        if (authError) throw authError;
        setNotice("If that account exists, recovery instructions have been sent.");
      } else {
        if (password.length < 8) {
          setError("Use at least 8 characters for your password.");
          return;
        }
        if (password !== confirmation) {
          setError("The passwords do not match.");
          return;
        }
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) throw authError;
        setNotice("Your password has been updated.");
        window.setTimeout(() => {
          router.replace("/trips");
          router.refresh();
        }, 600);
      }
    } catch {
      setError(
        mode === "sign-in"
          ? "Email or password could not be verified. Check your details or reset the password."
          : mode === "sign-up"
            ? "Account creation could not be completed. Check your email and try again."
            : mode === "reset-password"
              ? "The password could not be updated. Request a new recovery link and retry."
              : "Recovery could not be started. Please retry shortly.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto grid min-h-[calc(100dvh-10rem)] max-w-6xl place-items-center px-4 py-10 sm:px-6 lg:px-10">
      <section className="w-full max-w-xl rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{copy.eyebrow}</p>
        <h1 className="mt-3 font-serif text-3xl text-foreground sm:text-4xl">{copy.title}</h1>
        <p className="mt-3 text-sm leading-6 text-text-muted">{copy.description}</p>

        {!config ? (
          <p role="status" className="mt-6 rounded-xl bg-warning/10 p-4 text-sm leading-6 text-warning">
            Supabase cloud mode is not configured in this local environment. Demo planning remains available.
          </p>
        ) : null}

        <form className="mt-7 space-y-5" onSubmit={submit}>
          {mode === "sign-up" ? (
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Display name <span className="text-text-muted">(optional)</span></span>
              <input autoComplete="name" maxLength={120} value={displayName} onChange={(event) => setDisplayName(event.target.value)} disabled={!config || pending} className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" />
            </label>
          ) : null}

          {mode !== "reset-password" ? (
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Email address</span>
              <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={!config || pending} className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" />
            </label>
          ) : null}

          {mode === "sign-in" || mode === "sign-up" ? (
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Password</span>
              <input type="password" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} disabled={!config || pending} className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" />
            </label>
          ) : null}

          {mode === "reset-password" ? (
            <>
              <label className="block">
                <span className="mb-2 block text-sm font-medium">New password</span>
                <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} disabled={!config || pending} className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium">Confirm new password</span>
                <input type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={!config || pending} className="min-h-12 w-full rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" />
              </label>
            </>
          ) : null}

          {error ? <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm leading-6 text-danger">{error}</p> : null}
          {notice ? <p role="status" className="rounded-xl bg-primary/10 p-3 text-sm leading-6 text-primary">{notice}</p> : null}
          <Button type="submit" disabled={!config || pending} className="w-full">
            {pending ? "Working…" : mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : mode === "forgot-password" ? "Send recovery link" : "Update password"}
          </Button>
        </form>

        <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-5 text-sm">
          {mode === "sign-in" ? <><Link className="font-medium text-primary hover:underline" href="/auth/forgot-password">Forgot password?</Link><Link className="font-medium text-primary hover:underline" href="/auth/sign-up">Create account</Link></> : null}
          {mode === "sign-up" ? <Link className="font-medium text-primary hover:underline" href="/auth/sign-in">Already have an account? Sign in</Link> : null}
          {mode === "forgot-password" ? <Link className="font-medium text-primary hover:underline" href="/auth/sign-in">Return to sign in</Link> : null}
          {mode === "reset-password" ? <Link className="font-medium text-primary hover:underline" href="/auth/sign-in">Return to sign in</Link> : null}
        </div>
      </section>
    </main>
  );
}
