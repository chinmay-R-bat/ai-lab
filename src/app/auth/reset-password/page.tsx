import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/features/auth/auth-form";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  if (getAppMode() === "supabase" && getSupabasePublicConfig()) {
    const client = await createSupabaseServerClient();
    if (!(await getAuthenticatedUser(client))) redirect("/auth/sign-in");
  }
  return <AuthForm mode="reset-password" />;
}
