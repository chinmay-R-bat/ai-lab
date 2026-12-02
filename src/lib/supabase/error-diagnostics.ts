type SupabaseDiagnosticError = {
  name?: unknown;
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
};

function safeText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value
    .slice(0, 500)
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/(?:access|refresh|publishable|service[_ -]?role)?[_ -]?(?:api[_ -]?)?key\s*[:=]\s*\S+/gi, "credential=[redacted]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, "[redacted-id]")
    .replace(/'[^']*'|"[^"]*"/g, "[redacted-value]");
}

/** Logs only allow-listed error metadata; row details are omitted to prevent trip data leakage. */
export function logTripSnapshotRpcFailure(error: SupabaseDiagnosticError): void {
  console.error("Supabase save_trip_snapshot failed", {
    name: safeText(error.name),
    code: safeText(error.code),
    message: safeText(error.message),
    details: error.details == null ? null : "[redacted]",
    hint: safeText(error.hint),
  });
}
