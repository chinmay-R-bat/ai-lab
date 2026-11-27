import {
  AI_DISCLOSURE_VERSION,
  canActivateOpenRouter,
} from "@/providers/ai/activation";
import type { AIProviderResult } from "@/providers/ai/contracts";
import { MockAIProvider } from "@/providers/ai/mock";
import { OpenRouterAIProvider } from "@/providers/ai/openrouter";

export function selectAIProvider(input: {
  useLiveAI: boolean;
  disclosureVersion?: string;
}):
  | { status: "success"; provider: MockAIProvider | OpenRouterAIProvider }
  | { status: "unavailable"; error: AIProviderResult<never> } {
  if (!input.useLiveAI) {
    return { status: "success", provider: new MockAIProvider() };
  }
  if (input.disclosureVersion !== AI_DISCLOSURE_VERSION) {
    return {
      status: "unavailable",
      error: {
        status: "unavailable",
        code: "consent_required",
        message: "Review and acknowledge the current AI disclosure before choosing live AI.",
      },
    };
  }

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  const model = process.env.OPENROUTER_MODEL?.trim();
  const configured = Boolean(apiKey && model);
  const featureEnabled =
    process.env.AI_PROVIDER?.trim().toLowerCase() === "openrouter" &&
    process.env.OPENROUTER_LIVE_ENABLED?.trim().toLowerCase() === "true";
  const policyReviewed =
    process.env.OPENROUTER_POLICY_REVIEWED?.trim().toLowerCase() === "true";

  if (!configured) {
    return {
      status: "unavailable",
      error: {
        status: "unavailable",
        code: "not_configured",
        message: "Live AI needs a server-side OpenRouter key and configured model.",
      },
    };
  }
  if (/^openrouter\/(free|auto)$/i.test(model)) {
    return {
      status: "unavailable",
      error: {
        status: "unavailable",
        code: "live_disabled",
        message: "Choose and review a specific model slug before live use; the router alias can select different downstream providers.",
      },
    };
  }
  if (!canActivateOpenRouter({
    explicitlyEnabled: input.useLiveAI,
    disclosureVersion: input.disclosureVersion,
    downstreamPolicyReviewed: policyReviewed,
    serverKeyAvailable: Boolean(apiKey),
    featureEnabled,
  })) {
    return {
      status: "unavailable",
      error: {
        status: "unavailable",
        code: "live_disabled",
        message: "Live AI is disabled by server configuration or the model policy has not been reviewed.",
      },
    };
  }

  return { status: "success", provider: new OpenRouterAIProvider() };
}
