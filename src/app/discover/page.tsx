import { Suspense } from "react";
import type { Metadata } from "next";
import { DiscoveryExperience } from "@/features/discovery/discovery-experience";

export const metadata: Metadata = {
  title: "Discover places",
  description: "Explore a small, locally seeded collection of demo destinations.",
};

export default function DiscoverPage({
  searchParams,
}: PageProps<"/discover">) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
          <div aria-busy="true" className="h-[34rem] animate-pulse rounded-3xl bg-surface-muted" />
        </main>
      }
    >
      <DiscoveryContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DiscoveryContent({
  searchParams,
}: Pick<PageProps<"/discover">, "searchParams">) {
  const { destination, budget, days, currency, scope } = await searchParams;
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

  return (
    <main>
      <DiscoveryExperience
        initialDestination={first(destination)}
        initialBudget={first(budget)}
        initialDays={first(days)}
        initialCurrency={first(currency)}
        initialScope={first(scope) === "per_person" ? "per_person" : "whole_group"}
      />
    </main>
  );
}
