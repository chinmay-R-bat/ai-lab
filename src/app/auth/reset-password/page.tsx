import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/features/auth/auth-form";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordLoading />}>
      <ResetPasswordContent />
    </Suspense>
  );
}

async function ResetPasswordContent() {
  if (getAppMode() === "supabase" && getSupabasePublicConfig()) {
    const client = await createSupabaseServerClient();
    if (!(await getAuthenticatedUser(client))) redirect("/auth/sign-in");
  }
  return <AuthForm mode="reset-password" />;
}

function ResetPasswordLoading() {
  return (
    <main className="mx-auto grid min-h-[calc(100dvh-10rem)] max-w-6xl place-items-center px-4 py-10 sm:px-6 lg:px-10">
      <section
        aria-busy="true"
        className="w-full max-w-xl rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-9"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Account access
        </p>
        <h1 className="mt-3 font-serif text-3xl text-foreground sm:text-4xl">
          Checking your recovery session.
        </h1>
        <p role="status" className="mt-3 text-sm leading-6 text-text-muted">
          Please wait while we verify your password recovery link.
        </p>
      </section>
    </main>
  );
}
