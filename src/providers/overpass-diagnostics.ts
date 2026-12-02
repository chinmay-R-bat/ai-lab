export type OverpassDiagnostic = {
  endpointHostname: string;
  outcome: "http_response" | "network_error" | "timeout" | "json_parse_error";
  status?: number;
  contentType?: string;
  server?: string;
  via?: string;
  responseDate?: string;
  requestId?: string;
  responseBody?: string;
};

export function safeOverpassHostname(endpoint: string): string {
  try {
    return new URL(endpoint).hostname.slice(0, 120) || "unknown";
  } catch {
    return "invalid-endpoint";
  }
}

export function sanitizeOverpassBody(value: string, maxLength = 160): string | undefined {
  const sanitized = value
    .replace(/<[^>]*>/g, " ")
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[ip]")
    .replace(/-?\d+(?:\.\d+)?\s*[, ]\s*-?\d+(?:\.\d+)?/g, "[numbers]")
    .replace(/(authorization|api[_\s-]*key|access[_\s-]*token|password|cookie|session)\s*[:=]\s*[^\s,;}]+/gi, "$1=[redacted]")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, Math.max(0, Math.min(maxLength, 160)));
  return sanitized || undefined;
}

export function logOverpassDiagnostic(event: OverpassDiagnostic): void {
  console.warn("[wayfinder:overpass-diagnostic]", event);
}
