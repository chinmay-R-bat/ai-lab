"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Menu, X } from "lucide-react";
import { Suspense, useState } from "react";
import { cn } from "@/lib/cn";
import { ButtonLink } from "@/components/ui/button";
import { AccountMenu } from "@/features/auth/account-menu";
import type { AppMode } from "@/lib/config/app-mode";

const links = [
  { href: "/discover", label: "Discover" },
  { href: "/plan/new", label: "Plan a trip" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/trips", label: "My trips" },
];

export function SiteHeader({
  mode = "demo",
  userEmail = null,
  cloudConfigured = false,
}: {
  mode?: AppMode;
  userEmail?: string | null;
  cloudConfigured?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="relative z-10 border-b border-border bg-background">
      <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-label="Wayfinder home"
          onClick={() => setMenuOpen(false)}
        >
          <Compass aria-hidden="true" className="size-6" strokeWidth={1.8} />
          <span className="font-serif text-2xl font-semibold">wayfinder</span>
        </Link>

        <Suspense fallback={<DesktopNavigationFallback />}>
          <DesktopNavigation mode={mode} userEmail={userEmail} cloudConfigured={cloudConfigured} />
        </Suspense>

        <button
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          className="inline-flex size-11 items-center justify-center rounded-xl text-foreground hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:hidden"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      {menuOpen ? (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="absolute inset-x-0 top-full z-10 border-b border-border bg-background px-4 pb-5 shadow-sm md:hidden"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex min-h-12 items-center rounded-lg px-3 text-sm font-medium hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            {mode === "supabase" ? (
              userEmail ? (
                <>
                  <Link href="/settings" className="flex min-h-12 items-center rounded-lg px-3 text-sm font-medium hover:bg-surface-muted">
                    Account settings
                  </Link>
                  <AccountMenu email={userEmail} cloudConfigured={cloudConfigured} mobile />
                </>
              ) : (
                <Link href="/auth/sign-in" className="flex min-h-12 items-center rounded-lg px-3 text-sm font-semibold text-primary hover:bg-surface-muted">
                  Sign in to Wayfinder
                </Link>
              )
            ) : null}
            <ButtonLink
              href="/plan/new"
              className="mt-2"
              onClick={() => setMenuOpen(false)}
            >
              Start planning
            </ButtonLink>
          </div>
        </nav>
      ) : null}
    </header>
  );
}

function DesktopNavigation({
  mode,
  userEmail,
  cloudConfigured,
}: {
  mode: AppMode;
  userEmail: string | null;
  cloudConfigured: boolean;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main navigation" className="hidden items-center gap-2 md:flex">
      {links.map((link) => {
        const active =
          (link.href !== "/" &&
            !link.href.startsWith("/#") &&
            pathname.startsWith(link.href)) ||
          (link.href === "/" && pathname === "/");

        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "inline-flex min-h-11 items-center rounded-lg px-3 text-sm transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              active ? "font-semibold text-primary" : "text-text-muted",
            )}
          >
            {link.label}
          </Link>
        );
      })}
      {mode === "supabase" ? (
        userEmail ? (
          <AccountMenu email={userEmail} cloudConfigured={cloudConfigured} />
        ) : (
          <ButtonLink href="/auth/sign-in" variant="outline" className="ml-1">
            Sign in
          </ButtonLink>
        )
      ) : null}
      <ButtonLink href="/plan/new" className="ml-2">
        Start planning
      </ButtonLink>
    </nav>
  );
}

function DesktopNavigationFallback() {
  return (
    <nav
      aria-label="Main navigation"
      className="hidden items-center gap-2 md:flex"
    >
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-text-muted hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {link.label}
        </Link>
      ))}
      <ButtonLink href="/plan/new" className="ml-2">
        Start planning
      </ButtonLink>
    </nav>
  );
}
