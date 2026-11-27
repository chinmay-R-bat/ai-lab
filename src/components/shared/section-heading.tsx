import type { ReactNode } from "react";

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  className = "",
  headingLevel = "h2",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  headingLevel?: "h1" | "h2";
}) {
  const Heading = headingLevel;

  return (
    <div className={`flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between ${className}`}>
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-primary">
            {eyebrow}
          </p>
        ) : null}
        <Heading className="text-balance font-serif text-3xl leading-tight text-foreground md:text-4xl">
          {title}
        </Heading>
        {description ? (
          <p className="mt-3 text-pretty leading-7 text-text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
