import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 text-sm text-text-muted sm:px-6 md:grid-cols-[1fr_auto] md:items-center lg:px-10">
        <div>
          <p className="font-serif text-lg font-semibold text-foreground">
            Wayfinder
          </p>
          <p className="mt-2 max-w-xl leading-6">
            A local demo for thoughtful travel planning. Mock details are
            illustrative only; confirm schedules, prices and access with their
            official sources.
          </p>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-4">
          <Link className="min-h-11 content-center hover:text-primary" href="/discover">
            Discover
          </Link>
          <Link className="min-h-11 content-center hover:text-primary" href="/plan/new">
            Plan a trip
          </Link>
          <Link className="min-h-11 content-center hover:text-primary" href="/trips">
            My trips
          </Link>
        </nav>
      </div>
    </footer>
  );
}
