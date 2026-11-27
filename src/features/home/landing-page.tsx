import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, Check, Compass, Sparkles } from "lucide-react";
import { DestinationCard } from "@/components/destinations/destination-card";
import { DemoNote } from "@/components/shared/demo-note";
import { SectionHeading } from "@/components/shared/section-heading";
import { ButtonLink } from "@/components/ui/button";
import { demoDestinations } from "@/data/demo";
import { HomePlanner } from "@/features/home/home-planner";

const steps = [
  {
    number: "01",
    title: "Bring your kind of trip",
    description:
      "A place in mind, or just a feeling. Start with your time, budget and what you love.",
  },
  {
    number: "02",
    title: "Make the details make sense",
    description:
      "Shape a day-by-day starting point with the assumptions and unknowns kept in view.",
  },
  {
    number: "03",
    title: "Keep it yours",
    description:
      "Move things around, leave breathing room, and make the itinerary feel like you.",
  },
];

export function LandingPage() {
  return (
    <>
      <main>
        <section className="mx-auto grid max-w-7xl gap-10 px-4 pb-14 pt-10 sm:px-6 sm:pt-14 md:grid-cols-[0.94fr_1.06fr] md:items-center md:gap-8 md:px-10 md:pb-20 md:pt-16">
          <div className="relative z-[1] md:py-8">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
              <Sparkles aria-hidden="true" className="size-3.5" />
              The thoughtful way to plan
            </p>
            <h1 className="max-w-2xl text-balance font-serif text-5xl leading-[1.08] text-foreground sm:text-6xl lg:text-7xl">
              Go somewhere.
              <br />
              Feel more there.
            </h1>
            <p className="mt-6 max-w-xl text-pretty text-lg leading-8 text-text-muted">
              A calmer way to turn your travel ideas into a day-by-day plan —
              with space for the unexpected and the details kept honest.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink href="/plan/new">
                Plan a trip
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
              <ButtonLink href="/discover" variant="outline">
                <Compass aria-hidden="true" className="size-4" />
                Find your somewhere
              </ButtonLink>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-text-muted">
              <span className="inline-flex items-center gap-2">
                <Check aria-hidden="true" className="size-4 text-primary" />
                Your pace, your plan
              </span>
              <span className="inline-flex items-center gap-2">
                <Check aria-hidden="true" className="size-4 text-primary" />
                Honest about estimates
              </span>
            </div>
          </div>

          <div className="relative min-h-[360px] overflow-hidden rounded-[1.5rem] bg-surface-muted sm:min-h-[480px]">
            <Image
              src="/images/cinque-terre.jpg"
              alt="Colourful Cinque Terre village above the Mediterranean coast"
              fill
              priority
              sizes="(max-width: 768px) 100vw, 55vw"
              className="object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-foreground/75 p-5 text-white sm:bottom-6 sm:left-6 sm:right-6 sm:rounded-2xl">
              <p className="text-xs font-semibold uppercase text-white/75">
                A little room to wander
              </p>
              <p className="mt-2 font-serif text-2xl sm:text-3xl">
                The Italian Riviera, at your pace
              </p>
              <Link
                href="/plan/new?destination=cinque-terre"
                className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white underline decoration-white/50 underline-offset-4 hover:decoration-white focus-visible:outline-white"
              >
                Start with Cinque Terre
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <div className="absolute right-4 top-4 hidden items-center gap-2 rounded-full bg-white/95 px-3 py-2 text-xs font-semibold text-foreground sm:flex">
              <span className="size-2 rounded-full bg-primary" />
              A Wayfinder demo
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:px-10 md:pb-24">
          <div className="rounded-2xl bg-surface-muted p-4 sm:p-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase text-primary">
                  A first step
                </p>
                <h2 className="mt-2 font-serif text-2xl text-foreground sm:text-3xl">
                  What are you dreaming of?
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-6 text-text-muted">
                Pick a destination from the local demo catalog. You can shape
                the rest as you go.
              </p>
            </div>
            <HomePlanner />
          </div>
        </section>

        <section
          id="how-it-works"
          className="scroll-mt-24 border-y border-border bg-surface"
        >
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:px-10 md:py-24">
            <SectionHeading
              eyebrow="A better kind of planning"
              title="Less tab-hopping. More looking forward."
              description="Wayfinder brings your inspiration and trip details together, without pretending uncertain details are facts."
            />
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {steps.map((step) => (
                <article
                  key={step.number}
                  className="rounded-2xl border border-border bg-background p-6 sm:p-7"
                >
                  <p className="font-serif text-3xl text-accent">{step.number}</p>
                  <h3 className="mt-5 text-balance text-lg font-semibold">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-pretty leading-7 text-text-muted">
                    {step.description}
                  </p>
                </article>
              ))}
            </div>
            <div className="mt-10 flex justify-center">
              <a
                href="#featured-places"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                Meet a few places
                <ArrowDown aria-hidden="true" className="size-4" />
              </a>
            </div>
          </div>
        </section>

        <section
          id="featured-places"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:px-10 md:py-24"
        >
          <SectionHeading
            eyebrow="A few places to begin"
            title="A world of ways to get away."
            description="A small, hand-picked demo collection — here to inspire, not make promises about current conditions."
            action={
              <ButtonLink href="/discover" variant="outline">
                Explore all places
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            }
          />
          <div className="mt-8">
            <DemoNote>Demo collection</DemoNote>
          </div>
          <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {demoDestinations.slice(0, 3).map((destination) => (
              <DestinationCard key={destination.id} destination={destination} />
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:px-10 md:pb-24">
          <div className="flex flex-col gap-6 rounded-2xl bg-primary px-6 py-10 text-white sm:px-10 md:flex-row md:items-center md:justify-between md:px-14 md:py-12">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-white/75">A trip that feels like yours</p>
              <h2 className="mt-3 text-balance font-serif text-3xl leading-tight sm:text-4xl">
                Start with the feeling. We&apos;ll make room for the details.
              </h2>
            </div>
            <ButtonLink
              href="/plan/new"
              variant="secondary"
              className="shrink-0 bg-white text-primary hover:bg-surface-muted"
            >
              Begin planning
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </div>
        </section>
      </main>
    </>
  );
}
