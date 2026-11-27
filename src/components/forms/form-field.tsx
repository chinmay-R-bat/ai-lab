import type { ReactNode } from "react";

export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">
        {label}
        {required ? <span className="ml-1 text-danger" aria-hidden="true">*</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-5 text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const inputClassName =
  "min-h-12 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm placeholder:text-text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";
