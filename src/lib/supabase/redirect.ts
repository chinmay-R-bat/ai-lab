export function safeRedirectPath(value: string | null | undefined, fallback = "/trips") {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  try {
    const target = new URL(value, "https://wayfinder.invalid");
    if (target.origin !== "https://wayfinder.invalid") return fallback;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return fallback;
  }
}
