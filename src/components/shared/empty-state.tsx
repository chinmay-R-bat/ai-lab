import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  children,
}: {
  title: string;
  description: string;
  actionLabel: string;
  actionHref: string;
  children?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-dashed border-border bg-surface px-6 py-12 text-center">
      <div className="mx-auto max-w-md">
        <h2 className="text-balance font-serif text-2xl">{title}</h2>
        <p className="mt-3 text-pretty leading-6 text-text-muted">
          {description}
        </p>
        {children}
        <ButtonLink href={actionHref} className="mt-6">
          {actionLabel}
        </ButtonLink>
      </div>
    </section>
  );
}
