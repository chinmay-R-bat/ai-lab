import diagnosticsChannel from "node:diagnostics_channel";

// Temporary one-shot diagnostic. Prints allowlisted response metadata only.
// Never logs the query, request headers, or response body.
const defaultEndpoint = "https://overpass-api.de/api/interpreter";
const suppliedEndpoint = process.argv[2] ?? defaultEndpoint;
let endpointUrl;
try {
  endpointUrl = new URL(suppliedEndpoint);
} catch {
  throw new Error("Endpoint must be a valid HTTPS URL.");
}
if (endpointUrl.protocol !== "https:" || endpointUrl.username || endpointUrl.password || endpointUrl.search || endpointUrl.hash) {
  throw new Error("Endpoint must be HTTPS and must not contain credentials, query parameters, or a fragment.");
}
const endpoint = endpointUrl.toString();
const query = "[out:json][timeout:5];node(1);out ids;";
const timeoutMs = 8_000;
const allowedResponseHeaders = [
  "server",
  "via",
  "x-request-id",
  "x-correlation-id",
  "cf-ray",
  "x-cache",
  "x-served-by",
];
const sanitizeHeader = (value) => value
  .replace(/[\u0000-\u001f\u007f]/g, " ")
  .replace(/(authorization|api[_\s-]*key|access[_\s-]*token|password|cookie|secret)\s*[:=]\s*[^\s,;}]+/gi, "$1=[redacted]")
  .replace(/\s+/g, " ")
  .trim()
  .slice(0, 120);
const safeErrorCode = (value) => typeof value === "string" && /^[A-Z0-9_]{1,48}$/.test(value)
  ? value
  : null;
const classifyConnectCode = (code) => {
  if (["ENOTFOUND", "EAI_AGAIN", "EAI_FAIL", "ENODATA"].includes(code)) return "dns";
  if (["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH"].includes(code)) return "tcp_or_network";
  if (code?.startsWith("ERR_TLS_") || code?.startsWith("ERR_SSL_") || code?.startsWith("CERT_") || ["DEPTH_ZERO_SELF_SIGNED_CERT", "UNABLE_TO_VERIFY_LEAF_SIGNATURE"].includes(code)) return "tls";
  return "connect_error_unknown";
};

const controller = new AbortController();
const startedAt = performance.now();
let timedOut = false;
let headersAt = null;
let bodyAt = null;
const timer = setTimeout(() => {
  timedOut = true;
  controller.abort();
}, timeoutMs);
const result = {
  endpointHostname: new URL(endpoint).hostname,
  status: null,
  contentType: null,
  responseHeaders: {},
  requestDurationMs: null,
  headersReceivedDurationMs: null,
  bodyCompletionDurationMs: null,
  validJson: null,
  failure: null,
  connectionAttemptDurationMs: null,
  connectedAfterMs: null,
  connectFailureCategory: null,
  errorName: null,
  errorCode: null,
  causeCode: null,
};
let connectionStartedAt = null;
const channels = [];
const subscribe = (name, callback) => {
  const channel = diagnosticsChannel.channel(name);
  channel.subscribe(callback);
  channels.push([channel, callback]);
};
// These Undici lifecycle events observe the existing global fetch transport.
// No custom dispatcher or socket is created, preserving configured proxy use.
subscribe("undici:client:beforeConnect", () => {
  connectionStartedAt ??= performance.now();
});
subscribe("undici:client:connected", () => {
  const now = performance.now();
  connectionStartedAt ??= now;
  result.connectedAfterMs ??= Math.round(now - startedAt);
  result.connectionAttemptDurationMs ??= Math.round(now - connectionStartedAt);
});
subscribe("undici:client:connectError", ({ error }) => {
  const code = safeErrorCode(error?.code);
  const causeCode = safeErrorCode(error?.cause?.code);
  result.errorName ??= safeErrorCode(error?.name) ?? "Error";
  result.errorCode ??= code;
  result.causeCode ??= causeCode;
  result.connectFailureCategory ??= classifyConnectCode(code ?? causeCode);
  if (connectionStartedAt !== null) result.connectionAttemptDurationMs ??= Math.round(performance.now() - connectionStartedAt);
});
subscribe("undici:request:error", ({ error }) => {
  result.errorName ??= safeErrorCode(error?.name) ?? "Error";
  result.errorCode ??= safeErrorCode(error?.code);
  result.causeCode ??= safeErrorCode(error?.cause?.code);
});

try {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "Wayfinder/0.1.0 (local travel-planning prototype)",
    },
    body: new URLSearchParams({ data: query }).toString(),
    signal: controller.signal,
  });
  headersAt = performance.now();
  result.status = response.status;
  result.contentType = sanitizeHeader(response.headers.get("content-type") ?? "") || null;

  for (const name of allowedResponseHeaders) {
    const value = response.headers.get(name);
    if (value) result.responseHeaders[name] = sanitizeHeader(value);
  }

  const body = await response.text();
  bodyAt = performance.now();
  try {
    JSON.parse(body);
    result.validJson = true;
  } catch {
    result.validJson = false;
  }
} catch (error) {
  result.failure = timedOut ? "timeout" : error instanceof Error ? error.name : "unknown";
  result.errorName ??= error instanceof Error ? safeErrorCode(error.name) ?? "Error" : "UnknownError";
  result.errorCode ??= safeErrorCode(error?.code);
  result.causeCode ??= safeErrorCode(error?.cause?.code);
  if (result.connectFailureCategory === null && (result.errorCode || result.causeCode)) {
    result.connectFailureCategory = classifyConnectCode(result.errorCode ?? result.causeCode);
  }
} finally {
  clearTimeout(timer);
  const finishedAt = performance.now();
  result.requestDurationMs = Math.round(finishedAt - startedAt);
  result.headersReceivedDurationMs = headersAt === null ? null : Math.round(headersAt - startedAt);
  result.bodyCompletionDurationMs = bodyAt === null ? null : Math.round(bodyAt - startedAt);
  for (const [channel, callback] of channels) channel.unsubscribe(callback);
  console.log(JSON.stringify(result));
}
